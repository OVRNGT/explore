#!/usr/bin/env python3
"""Grid-search every ORB variant and answer two questions honestly:

  1. Which configurations reach a >= 75% win rate?
  2. Do any of them ALSO make money — and does that survive a train/test split?

Win rate alone is a geometry dial: a tiny take-profit against a wide stop wins
constantly and still loses money, because the rare loss is many times the
average win. Expectancy (average R per trade) is the number that pays.

Writes results/optimization_grid.csv (every config) and
results/optimization.md (analysis).
"""

import csv
import os
from datetime import time as dtime

from backtest import backtest_day, compute_stats, group_by_day, load_bars

HERE = os.path.dirname(os.path.abspath(__file__))
SLIPPAGE = 0.025
COMMISSION = 0.006
MIN_TRADES = 40          # configs with fewer trades are too thin to rank
WIN_RATE_GOAL = 0.75

GRID = {
    "direction": [("both", True, True), ("long", True, False), ("short", False, True)],
    "or_minutes": [30, 60, 90],
    "target_r": [0, 0.25, 0.5, 0.75, 1.0, 1.5, 2.0, 3.0],
    "stop_mult": [0.5, 0.75, 1.0, 1.5, 2.0, 3.0],
    "last_entry": [None, dtime(12, 0)],
}


def run_config(days, or_minutes, target_r, stop_mult, allow_long, allow_short,
               last_entry):
    trades = []
    for day_bars in days.values():
        t = backtest_day(day_bars, or_minutes, SLIPPAGE, COMMISSION, target_r,
                         allow_long, allow_short, stop_mult, last_entry)
        if t:
            trades.append(t)
    return trades


def row_for(name, days, cfg):
    dir_name, al, ash = cfg["direction"]
    trades = run_config(days, cfg["or_minutes"], cfg["target_r"],
                        cfg["stop_mult"], al, ash, cfg["last_entry"])
    if not trades:
        return None
    s = compute_stats(trades, len(days))
    return {
        "set": name,
        "direction": dir_name,
        "or_minutes": cfg["or_minutes"],
        "target_r": cfg["target_r"],
        "stop_mult": cfg["stop_mult"],
        "last_entry": cfg["last_entry"].strftime("%H:%M") if cfg["last_entry"] else "-",
        "trades": s["trades"],
        "win_rate": round(s["win_rate"], 4),
        "avg_r": round(s["avg_r"], 4),
        "profit_factor": round(s["profit_factor"], 3) if s["profit_factor"] != float("inf") else "",
        "total_r": round(s["total_r"], 2),
        "max_dd_r": round(s["max_dd_r"], 2),
    }


def fmt(cfg_row):
    return (f"{cfg_row['direction']}, OR {cfg_row['or_minutes']}m, "
            f"target {cfg_row['target_r'] or 'EOD'}R, stop {cfg_row['stop_mult']}×, "
            f"cutoff {cfg_row['last_entry']}")


def table(rows, cols, headers):
    out = ["| " + " | ".join(headers) + " |",
           "|" + "|".join("---" for _ in headers) + "|"]
    for r in rows:
        out.append("| " + " | ".join(str(r[c]) for c in cols) + " |")
    return out


def main():
    bars = load_bars(os.path.join(HERE, "data", "spy_30m.csv"))
    all_days = group_by_day(bars)
    dates = sorted(all_days)
    half = len(dates) // 2
    train = {d: all_days[d] for d in dates[:half]}
    test = {d: all_days[d] for d in dates[half:]}

    configs = [
        {"direction": d, "or_minutes": om, "target_r": t, "stop_mult": sm,
         "last_entry": le}
        for d in GRID["direction"] for om in GRID["or_minutes"]
        for t in GRID["target_r"] for sm in GRID["stop_mult"]
        for le in GRID["last_entry"]
    ]

    rows = []
    for cfg in configs:
        r = row_for("full", all_days, cfg)
        if r:
            r["_cfg"] = cfg
            rows.append(r)

    os.makedirs(os.path.join(HERE, "results"), exist_ok=True)
    grid_csv = os.path.join(HERE, "results", "optimization_grid.csv")
    cols = ["direction", "or_minutes", "target_r", "stop_mult", "last_entry",
            "trades", "win_rate", "avg_r", "profit_factor", "total_r", "max_dd_r"]
    with open(grid_csv, "w", newline="") as f:
        w = csv.writer(f)
        w.writerow(cols)
        for r in sorted(rows, key=lambda x: -x["win_rate"]):
            w.writerow([r[c] for c in cols])

    valid = [r for r in rows if r["trades"] >= MIN_TRADES]
    high_wr = sorted([r for r in valid if r["win_rate"] >= WIN_RATE_GOAL],
                     key=lambda r: -r["avg_r"])
    high_wr_profitable = [r for r in high_wr if r["avg_r"] > 0]
    best_exp = sorted(valid, key=lambda r: -r["avg_r"])[:5]

    lines = [
        "# Win-rate hunt: the full grid search",
        "",
        f"Searched **{len(configs)} configurations** (direction × opening-range "
        f"length × target × stop width × entry cutoff) over {len(all_days)} "
        f"sessions; {len(valid)} configs produced ≥{MIN_TRADES} trades. Costs "
        f"included ({SLIPPAGE} pts slippage/side, {COMMISSION} pts commission/RT).",
        "",
        f"## Configs with ≥{WIN_RATE_GOAL:.0%} win rate (top 10 by expectancy)",
        "",
    ]
    hdrs = ["dir", "OR", "target R", "stop ×", "cutoff", "trades", "win rate",
            "avg R/trade", "PF", "total R", "maxDD R"]
    lines += table(high_wr[:10], cols[:11], hdrs) if high_wr else ["_None reached the bar._"]
    lines += [
        "",
        "## Best expectancy overall, any win rate (top 5)",
        "",
    ]
    lines += table(best_exp, cols[:11], hdrs)

    lines += ["", "## Train/test split (first half of sessions vs second half)", ""]
    focus = (high_wr_profitable or high_wr)[:3] + best_exp[:2]
    seen = set()
    split_rows = []
    for r in focus:
        key = fmt(r)
        if key in seen:
            continue
        seen.add(key)
        tr = row_for("train", train, r["_cfg"])
        te = row_for("test", test, r["_cfg"])
        split_rows.append((key, r, tr, te))
    lines += ["| config | full: WR / avg R | train: WR / avg R | test: WR / avg R |",
              "|---|---|---|---|"]
    for key, r, tr, te in split_rows:
        def cell(x):
            return f"{x['win_rate']:.0%} / {x['avg_r']:+.3f}R" if x else "—"
        lines.append(f"| {key} | {cell(r)} | {cell(tr)} | {cell(te)} |")

    n75 = len(high_wr)
    npos = len(high_wr_profitable)
    lines += [
        "",
        "## Read this before trading any row above",
        "",
        f"- {n75} of {len(valid)} viable configs cleared a 75% win rate; "
        f"**{npos} of those had positive expectancy** on the full sample.",
        "- High win rates here come from small targets against wide stops. Losing",
        "  trades are rare but cost ~4× the average win — one loss erases a week.",
        "- Every number on this page was *selected* by searching hundreds of",
        "  variants on ~116 sessions of one instrument. The best rows are the",
        "  luckiest rows, not the best strategies. The train/test columns show",
        "  how much of each edge evaporates out of sample.",
        "- A config only deserves live (paper) testing if it is positive in BOTH",
        "  halves with a mechanism you can explain, not just a good full-sample row.",
        "",
    ]
    with open(os.path.join(HERE, "results", "optimization.md"), "w") as f:
        f.write("\n".join(lines))

    print(f"configs run: {len(rows)}  (≥{MIN_TRADES} trades: {len(valid)})")
    print(f">=75% win rate: {n75}   ...and profitable: {npos}")
    if high_wr:
        b = high_wr[0]
        print(f"best 75%+ config: {fmt(b)} -> WR {b['win_rate']:.1%}, "
              f"avg {b['avg_r']:+.3f}R, total {b['total_r']:+.1f}R")
    b = best_exp[0]
    print(f"best expectancy:  {fmt(b)} -> WR {b['win_rate']:.1%}, "
          f"avg {b['avg_r']:+.3f}R, total {b['total_r']:+.1f}R")
    print("report: results/optimization.md")


if __name__ == "__main__":
    main()
