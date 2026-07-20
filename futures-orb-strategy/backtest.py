#!/usr/bin/env python3
"""Backtest the 30-minute Opening Range Breakout (ORB) setup on intraday bars.

Reads a CSV of intraday OHLCV bars (UTC timestamps, regular session only),
replays the ORB rules from STRATEGY.md day by day, and writes:

  results/trades.csv          one row per trade
  results/backtest_report.md  summary statistics
  results/equity_curve.png    cumulative R-multiple equity curve + drawdown

Usage:
  python3 backtest.py                          # defaults: data/spy_30m.csv
  python3 backtest.py --csv data/spy_30m.csv --or-minutes 30
  python3 backtest.py --target-r 2             # add a 2R take-profit
  python3 backtest.py --long-only              # longs only
  python3 backtest.py --slippage 0 --commission 0   # frictionless (gross)

Fill assumptions (deliberately on the conservative side):
  * Entries are stop orders at the OR level; if a bar opens beyond the level
    (gap through), the fill is the bar's open, not the level.
  * On the entry bar itself we cannot know whether the stop was touched before
    or after the breakout, so the stop/target only counts if the bar CLOSES
    beyond it. From the next bar on, any touch counts.
  * If one bar touches both stop and target, the stop is assumed to hit first.
  * If one bar breaks both sides of the OR before any entry, the side closer
    to the bar's open is assumed to have triggered first, and the trade is
    assumed stopped out on that same bar.
  * Slippage is charged per side; commission is charged per round trip. Both
    are expressed in instrument points.
"""

import argparse
import csv
import math
import os
from dataclasses import dataclass
from datetime import datetime, timedelta
from datetime import time as dtime
from zoneinfo import ZoneInfo

ET = ZoneInfo("America/New_York")
HERE = os.path.dirname(os.path.abspath(__file__))


@dataclass
class Bar:
    ts: datetime  # bar start, ET
    open: float
    high: float
    low: float
    close: float


@dataclass
class Trade:
    date: str
    direction: str        # "long" | "short"
    or_high: float
    or_low: float
    entry_time: str
    entry: float          # fill price incl. slippage
    stop: float
    exit_time: str
    exit: float           # fill price incl. slippage
    exit_reason: str      # "stop" | "target" | "eod"
    pnl_pts: float        # net of commission
    risk_pts: float
    r_multiple: float


def load_bars(path):
    """CSV columns: timestamp_utc, open, high, low, close, volume."""
    bars = []
    with open(path, newline="") as f:
        for row in csv.DictReader(f):
            ts = datetime.fromisoformat(row["timestamp_utc"].replace("Z", "+00:00"))
            bars.append(Bar(
                ts=ts.astimezone(ET),
                open=float(row["open"]),
                high=float(row["high"]),
                low=float(row["low"]),
                close=float(row["close"]),
            ))
    bars.sort(key=lambda b: b.ts)
    return bars


def group_by_day(bars):
    days = {}
    for b in bars:
        days.setdefault(b.ts.date(), []).append(b)
    return dict(sorted(days.items()))


def backtest_day(day_bars, or_minutes, slippage, commission, target_r,
                 allow_long, allow_short, stop_mult=1.0, last_entry=None):
    """Replay one session. Returns a Trade or None (no trade / skipped day).

    stop_mult: stop distance as a multiple of the OR width, measured from the
    entry level (1.0 = the classic stop at the opposite side of the range).
    last_entry: datetime.time after which no NEW trade may start.
    """
    session_open = day_bars[0].ts
    if (session_open.hour, session_open.minute) != (9, 30):
        return None  # data gap at the open: cannot build the range, skip day

    or_end = session_open + timedelta(minutes=or_minutes)
    or_bars = [b for b in day_bars if b.ts < or_end]
    post_bars = [b for b in day_bars if b.ts >= or_end]
    if not or_bars or len(post_bars) < 2:
        return None  # half session or gap: nothing tradable after the range

    or_high = max(b.high for b in or_bars)
    or_low = min(b.low for b in or_bars)
    or_width = or_high - or_low
    date_str = str(session_open.date())

    direction = None
    entry = stop = target = None
    entry_bar_i = None

    for i, b in enumerate(post_bars):
        if last_entry and b.ts.time() >= last_entry:
            return None  # past the entry cutoff with no trade started
        broke_up = b.high >= or_high
        broke_dn = b.low <= or_low
        if broke_up and not allow_long:
            broke_up = False
        if broke_dn and not allow_short:
            broke_dn = False
        if not (broke_up or broke_dn):
            continue

        if broke_up and broke_dn:
            # Rare giant bar through both sides: assume the side nearer the
            # open triggered first, then price traversed to the stop.
            direction = "long" if abs(b.open - or_high) <= abs(b.open - or_low) else "short"
        else:
            direction = "long" if broke_up else "short"

        if direction == "long":
            level = or_high
            stop = level - stop_mult * or_width
            entry = max(level, b.open) + slippage
            risk = entry - stop
            target = entry + target_r * risk if target_r else None
        else:
            level = or_low
            stop = level + stop_mult * or_width
            entry = min(level, b.open) - slippage
            risk = stop - entry
            target = entry - target_r * risk if target_r else None

        if risk <= 0:
            return None  # degenerate (slippage wider than range)

        entry_bar_i = i
        entry_time = b.ts

        if broke_up and broke_dn:
            # Bar swept both sides of the range: price traversed to the far
            # side after the assumed entry, so any stop at or inside that
            # traversal is taken as hit.
            adverse_hit = (b.low <= stop) if direction == "long" else (b.high >= stop)
            if adverse_hit:
                exit_px = stop - slippage if direction == "long" else stop + slippage
                return _make_trade(date_str, direction, or_high, or_low, entry_time,
                                   entry, stop, b.ts, exit_px, "stop", commission)

        # Entry bar: only a close beyond stop/target counts (sequence unknown).
        if direction == "long":
            if b.close <= stop:
                return _make_trade(date_str, direction, or_high, or_low, entry_time,
                                   entry, stop, b.ts, stop - slippage, "stop", commission)
            if target and b.close >= target:
                return _make_trade(date_str, direction, or_high, or_low, entry_time,
                                   entry, stop, b.ts, target - slippage, "target", commission)
        else:
            if b.close >= stop:
                return _make_trade(date_str, direction, or_high, or_low, entry_time,
                                   entry, stop, b.ts, stop + slippage, "stop", commission)
            if target and b.close <= target:
                return _make_trade(date_str, direction, or_high, or_low, entry_time,
                                   entry, stop, b.ts, target + slippage, "target", commission)
        break

    if direction is None:
        return None  # no breakout today

    # Manage the open trade bar by bar; stop checked before target.
    for b in post_bars[entry_bar_i + 1:]:
        if direction == "long":
            if b.open <= stop:
                return _make_trade(date_str, direction, or_high, or_low, entry_time,
                                   entry, stop, b.ts, b.open - slippage, "stop", commission)
            if b.low <= stop:
                return _make_trade(date_str, direction, or_high, or_low, entry_time,
                                   entry, stop, b.ts, stop - slippage, "stop", commission)
            if target and b.open >= target:
                return _make_trade(date_str, direction, or_high, or_low, entry_time,
                                   entry, stop, b.ts, b.open - slippage, "target", commission)
            if target and b.high >= target:
                return _make_trade(date_str, direction, or_high, or_low, entry_time,
                                   entry, stop, b.ts, target - slippage, "target", commission)
        else:
            if b.open >= stop:
                return _make_trade(date_str, direction, or_high, or_low, entry_time,
                                   entry, stop, b.ts, b.open + slippage, "stop", commission)
            if b.high >= stop:
                return _make_trade(date_str, direction, or_high, or_low, entry_time,
                                   entry, stop, b.ts, stop + slippage, "stop", commission)
            if target and b.open <= target:
                return _make_trade(date_str, direction, or_high, or_low, entry_time,
                                   entry, stop, b.ts, b.open + slippage, "target", commission)
            if target and b.low <= target:
                return _make_trade(date_str, direction, or_high, or_low, entry_time,
                                   entry, stop, b.ts, target + slippage, "target", commission)

    last = post_bars[-1]
    exit_px = last.close - slippage if direction == "long" else last.close + slippage
    return _make_trade(date_str, direction, or_high, or_low, entry_time,
                       entry, stop, last.ts, exit_px, "eod", commission)


def _make_trade(date_str, direction, or_high, or_low, entry_time, entry, stop,
                exit_time, exit_px, reason, commission):
    risk = (entry - stop) if direction == "long" else (stop - entry)
    pnl = (exit_px - entry) if direction == "long" else (entry - exit_px)
    pnl -= commission
    return Trade(
        date=date_str, direction=direction, or_high=round(or_high, 4),
        or_low=round(or_low, 4), entry_time=entry_time.strftime("%H:%M"),
        entry=round(entry, 4), stop=round(stop, 4),
        exit_time=exit_time.strftime("%H:%M"), exit=round(exit_px, 4),
        exit_reason=reason, pnl_pts=round(pnl, 4), risk_pts=round(risk, 4),
        r_multiple=round(pnl / risk, 3),
    )


def compute_stats(trades, n_days):
    rs = [t.r_multiple for t in trades]
    wins = [r for r in rs if r > 0]
    losses = [r for r in rs if r <= 0]
    equity, peak, max_dd = [], 0.0, 0.0
    run = 0.0
    for r in rs:
        run += r
        equity.append(run)
        peak = max(peak, run)
        max_dd = max(max_dd, peak - run)
    streak = worst_streak = 0
    for r in rs:
        streak = streak + 1 if r <= 0 else 0
        worst_streak = max(worst_streak, streak)
    gross_win = sum(wins)
    gross_loss = -sum(losses)
    return {
        "days": n_days,
        "trades": len(rs),
        "longs": sum(1 for t in trades if t.direction == "long"),
        "shorts": sum(1 for t in trades if t.direction == "short"),
        "win_rate": len(wins) / len(rs) if rs else 0.0,
        "avg_r": sum(rs) / len(rs) if rs else 0.0,
        "avg_win_r": sum(wins) / len(wins) if wins else 0.0,
        "avg_loss_r": sum(losses) / len(losses) if losses else 0.0,
        "best_r": max(rs) if rs else 0.0,
        "worst_r": min(rs) if rs else 0.0,
        "total_r": sum(rs),
        "profit_factor": gross_win / gross_loss if gross_loss else math.inf,
        "max_dd_r": max_dd,
        "worst_streak": worst_streak,
        "equity": equity,
    }


def monthly_table(trades):
    months = {}
    for t in trades:
        m = t.date[:7]
        months.setdefault(m, []).append(t.r_multiple)
    rows = []
    for m, rs in sorted(months.items()):
        wr = sum(1 for r in rs if r > 0) / len(rs)
        rows.append((m, len(rs), wr, sum(rs)))
    return rows


def plot_equity(stats, trades, out_png):
    import matplotlib
    matplotlib.use("Agg")
    import matplotlib.pyplot as plt

    SERIES = "#2a78d6"
    INK = "#1a1a19"
    MUTED = "#6b6a63"
    GRID = "#e8e7e0"

    eq = [0.0] + stats["equity"]
    dates = [trades[0].date] + [t.date for t in trades]
    x = range(len(eq))
    peaks, dd = [], []
    p = 0.0
    for v in eq:
        p = max(p, v)
        peaks.append(p)
        dd.append(v - p)

    fig, (ax1, ax2) = plt.subplots(
        2, 1, figsize=(9, 6), dpi=150, sharex=True,
        gridspec_kw={"height_ratios": [3, 1], "hspace": 0.08})
    fig.patch.set_facecolor("white")

    ax1.plot(x, eq, color=SERIES, linewidth=2, solid_capstyle="round")
    ax1.fill_between(x, eq, 0, color=SERIES, alpha=0.08, linewidth=0)
    ax1.axhline(0, color=GRID, linewidth=1)
    ax1.annotate(f" {eq[-1]:+.1f}R", (x[-1], eq[-1]), color=SERIES,
                 fontsize=10, fontweight="bold", va="center")
    ax1.set_title("ORB backtest — cumulative R-multiples per trade",
                  color=INK, fontsize=12, loc="left", pad=12)

    ax2.fill_between(x, dd, 0, color=MUTED, alpha=0.35, linewidth=0)
    ax2.set_ylabel("drawdown (R)", color=MUTED, fontsize=8)

    ticks = list(range(0, len(eq), max(1, len(eq) // 6)))
    ax2.set_xticks(ticks)
    ax2.set_xticklabels([dates[i] for i in ticks], fontsize=8, color=MUTED)
    ax2.set_xlabel("trade # (labeled by date)", color=MUTED, fontsize=8)

    for ax in (ax1, ax2):
        ax.set_facecolor("white")
        ax.grid(axis="y", color=GRID, linewidth=0.8)
        ax.tick_params(colors=MUTED, labelsize=8)
        for s in ax.spines.values():
            s.set_visible(False)
        ax.margins(x=0.01)
    ax1.set_ylabel("cumulative R", color=MUTED, fontsize=9)

    fig.savefig(out_png, bbox_inches="tight", facecolor="white")
    plt.close(fig)


def write_report(path, args, stats, trades, es_example):
    m = monthly_table(trades)
    lines = [
        "# ORB Backtest Report",
        "",
        f"- Data: `{os.path.basename(args.csv)}` "
        f"({trades[0].date} → {trades[-1].date}, {stats['days']} sessions)",
        f"- Opening range: first {args.or_minutes} min (9:30–{(datetime(2000,1,1,9,30)+timedelta(minutes=args.or_minutes)).strftime('%H:%M')} ET)",
        f"- Exit: {'take-profit at ' + str(args.target_r) + 'R, else ' if args.target_r else ''}stop or market-on-close",
        f"- Stop distance: {args.stop_mult}× the opening-range width"
        + ("" if args.stop_mult == 1.0 else " (1.0 = classic opposite-side stop)"),
        f"- Costs: slippage {args.slippage} pts/side, commission {args.commission} pts/round-trip",
        "",
        "## Results (R-multiples, 1R = risk from entry to stop)",
        "",
        f"| Metric | Value |",
        f"|---|---|",
        f"| Sessions in data | {stats['days']} |",
        f"| Trades taken | {stats['trades']} ({stats['longs']} long / {stats['shorts']} short) |",
        f"| Win rate | {stats['win_rate']:.1%} |",
        f"| Average trade | {stats['avg_r']:+.3f}R |",
        f"| Average winner | {stats['avg_win_r']:+.2f}R |",
        f"| Average loser | {stats['avg_loss_r']:+.2f}R |",
        f"| Best / worst trade | {stats['best_r']:+.2f}R / {stats['worst_r']:+.2f}R |",
        f"| Profit factor | {stats['profit_factor']:.2f} |",
        f"| Total | {stats['total_r']:+.1f}R |",
        f"| Max drawdown | {stats['max_dd_r']:.1f}R |",
        f"| Longest losing streak | {stats['worst_streak']} trades |",
        "",
        "## By month",
        "",
        "| Month | Trades | Win rate | Net R |",
        "|---|---|---|---|",
    ]
    lines += [f"| {mo} | {n} | {wr:.0%} | {r:+.1f} |" for mo, n, wr, r in m]
    lines += ["", "## What this means in dollars (example)", "", es_example, "",
              "![equity curve](equity_curve.png)", ""]
    with open(path, "w") as f:
        f.write("\n".join(lines))


def main():
    ap = argparse.ArgumentParser(description="ORB backtester")
    ap.add_argument("--csv", default=os.path.join(HERE, "data", "spy_30m.csv"))
    ap.add_argument("--or-minutes", type=int, default=30)
    ap.add_argument("--target-r", type=float, default=0.0,
                    help="take-profit in R (0 = hold to close)")
    ap.add_argument("--slippage", type=float, default=0.025,
                    help="points per side (default ≈ one ES tick in SPY terms)")
    ap.add_argument("--commission", type=float, default=0.006,
                    help="points per round trip (default ≈ ES commission)")
    ap.add_argument("--long-only", action="store_true")
    ap.add_argument("--short-only", action="store_true")
    ap.add_argument("--stop-mult", type=float, default=1.0,
                    help="stop distance as multiple of OR width (1.0 = opposite side)")
    ap.add_argument("--last-entry", default=None, metavar="HH:MM",
                    help="no new entries at/after this ET time")
    ap.add_argument("--out-dir", default=os.path.join(HERE, "results"))
    args = ap.parse_args()

    last_entry = None
    if args.last_entry:
        h, m = args.last_entry.split(":")
        last_entry = dtime(int(h), int(m))

    bars = load_bars(args.csv)
    days = group_by_day(bars)
    trades = []
    for _, day_bars in days.items():
        t = backtest_day(day_bars, args.or_minutes, args.slippage,
                         args.commission, args.target_r,
                         allow_long=not args.short_only,
                         allow_short=not args.long_only,
                         stop_mult=args.stop_mult, last_entry=last_entry)
        if t:
            trades.append(t)

    if not trades:
        print("No trades generated — check the data file.")
        return

    stats = compute_stats(trades, len(days))
    os.makedirs(args.out_dir, exist_ok=True)

    with open(os.path.join(args.out_dir, "trades.csv"), "w", newline="") as f:
        w = csv.writer(f)
        w.writerow(Trade.__dataclass_fields__.keys())
        for t in trades:
            w.writerow(vars(t).values())

    avg_or = sum(t.risk_pts for t in trades) / len(trades)
    es_example = (
        f"Average risk per trade in this sample was **{avg_or:.2f} SPY points ≈ "
        f"{avg_or*10:.0f} ES points** (SPX ≈ 10× SPY). Risking that on **1 MES** "
        f"(${5:.0f}/pt) ≈ ${avg_or*10*5:.0f} per trade, so the sample's "
        f"{stats['total_r']:+.1f}R ≈ **${stats['total_r']*avg_or*10*5:,.0f}** on a "
        f"single MES contract (1 ES contract = 10× that). Size so that 1R is a "
        f"dollar amount you can lose several times in a row without flinching."
    )

    plot_equity(stats, trades, os.path.join(args.out_dir, "equity_curve.png"))
    write_report(os.path.join(args.out_dir, "backtest_report.md"),
                 args, stats, trades, es_example)

    print(f"Sessions: {stats['days']}  Trades: {stats['trades']}  "
          f"Win rate: {stats['win_rate']:.1%}")
    print(f"Avg trade: {stats['avg_r']:+.3f}R  Profit factor: "
          f"{stats['profit_factor']:.2f}  Total: {stats['total_r']:+.1f}R  "
          f"MaxDD: {stats['max_dd_r']:.1f}R")
    print(f"Report: {os.path.join(args.out_dir, 'backtest_report.md')}")


if __name__ == "__main__":
    main()
