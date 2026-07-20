# Futures ORB — one setup, backtested

A complete, self-contained kit for trading **one mechanical setup** — the
30-minute Opening Range Breakout (ORB) on S&P 500 futures (ES/MES) — and
measuring whether it actually works instead of guessing.

| File | What it is |
|---|---|
| [`STRATEGY.md`](STRATEGY.md) | The exact trading rules. One page. No discretion. |
| [`backtest.py`](backtest.py) | Python backtester that replays the rules bar by bar |
| [`data/spy_30m.csv`](data/spy_30m.csv) | 116 sessions of SPY 30-min bars (2026-01-30 → 2026-07-17) |
| [`results/`](results/) | The backtest output: report, trade list, equity curve |
| [`orb.pine`](orb.pine) | The same rules as a TradingView Pine Script strategy |

## Quick start

```bash
pip install matplotlib          # the only non-stdlib dependency
python3 backtest.py             # base setup: both directions, hold to close
python3 backtest.py --long-only # variants:
python3 backtest.py --target-r 2
python3 backtest.py --or-minutes 30 --slippage 0 --commission 0
```

Output lands in `results/`: `backtest_report.md` (stats), `trades.csv` (every
trade), `equity_curve.png`.

## What the backtest found (read this honestly)

Base setup, last 116 sessions, net of ~1-tick slippage per side + commissions:

| Variant | Trades | Win rate | Avg trade | Profit factor | Total |
|---|---|---|---|---|---|
| Base (long + short, hold to close) | 115 | 48.7% | −0.03R | 0.94 | **−3.0R** |
| Long only | 88 | 53.4% | +0.02R | 1.04 | +1.4R |
| Short only | 71 | 50.7% | +0.10R | 1.24 | +7.3R |
| Base + 2R take-profit | 115 | 48.7% | −0.02R | 0.95 | −2.7R |
| Base + 1R take-profit | 115 | 50.4% | −0.07R | 0.85 | −7.7R |
| Base, zero costs (gross) | 115 | 48.7% | −0.01R | 0.99 | −0.7R |

The truthful takeaways:

1. **Over this sample the raw setup has no edge.** Gross profit factor ≈ 1.0
   means the naked breakout roughly breaks even before costs, and costs then
   eat ~2.3R over 115 trades. The equity curve ran up ~+10R into April, then
   gave it all back — regime matters enormously for ORB.
2. **Fixed profit targets made it worse.** The few big trend days held to the
   close are the entire engine of this setup; capping them at 1R–2R removes
   exactly the trades that pay for all the stop-outs.
3. **Max drawdown ~14R with a 7-trade losing streak.** If 1R = 1% of your
   account, you must be prepared to sit through −14% doing everything right.
4. **115 trades in one 5.5-month regime is a small sample.** None of these
   numbers — including the short-side outperformance — is statistically
   distinguishable from luck. Don't cherry-pick the +7.3R row and trade that;
   that's how backtests fool people.

**This is the real value of what you asked for:** you now have a machine for
answering "does this rule help?" — add a filter (only trade with the daily
trend, skip tiny/huge opening ranges, skip FOMC days), rerun, compare. Demand
an edge that survives costs across the whole sample before risking a dollar.

## The 75% win-rate hunt (`optimize.py`)

`python3 optimize.py` grid-searches **864 configurations** (direction ×
opening-range length × target × stop width × entry cutoff) and writes the full
ranked grid plus a train/test analysis to
[`results/optimization.md`](results/optimization.md). Headline findings:

- **A ≥75% win rate exists.** Six configs cleared it; the best — *shorts only,
  60-min opening range, 0.25R target, opposite-side stop, entries before noon*
  — hit **76.1% win rate** and even made +0.061R/trade on the full sample.
- **It does not survive out of sample.** Split the data in half: that config
  earns +0.147R/trade at 83% in the first half, then **−0.026R/trade at 70%**
  in the second. The "edge" was the search finding luck.
- **Win rate was never the right target.** The best-expectancy config found
  (shorts, 90-min range, 1.5R target, half-range stop) wins only 54.5% of the
  time but made +0.256R/trade *and stayed positive in both halves*
  (+0.315R → +0.200R). Even that is search-selected and needs fresh data
  before belief.
- Mechanically, every high-win-rate row is the same trick: tiny target, big
  stop. You win 0.25R four times, then one −1R loss takes it all back. Win
  rate is a comfort metric; expectancy × trades is the account balance.

## About the data (and how to get more)

This environment can't reach Yahoo/Stooq (network policy), so the dataset was
exported from **Robinhood's market-data API: SPY 30-minute bars, regular
session, split-adjusted** — SPY is the standard liquid proxy for ES during
regular hours (ES ≈ 10× SPY in price; R-multiples translate directly).
Robinhood's 30-minute history reaches back about 5.5 months; interpolated
gap-fill bars were dropped, and their 30-min aggregates can differ from the
5-min feed by a few cents — small noise, disclosed for honesty.

On your own machine you can feed the backtester more/finer history: any CSV
with the header `timestamp_utc,open,high,low,close,volume` works, e.g. from
`yfinance` (`ES=F` 15-min bars go back ~60 days; SPY daily data goes back
decades but ORB needs intraday) or a paid feed. Longer samples across multiple
regimes are strictly better.

## The Pine Script and Robinhood — how they actually fit together

**Robinhood cannot run Pine Script.** Pine is TradingView's language;
Robinhood (including Robinhood Legend) only offers its built-in indicators.
The workflow that works:

1. **TradingView** (free tier is fine): open an **MES1!**, **ES1!**, or SPY
   chart on the **5-minute** timeframe → Pine Editor → paste `orb.pine` →
   *Add to chart*.
2. The **Strategy Tester** tab now shows TradingView's own independent
   backtest of the same rules — a good cross-check of `backtest.py`.
3. Create **alerts** on the strategy (or on the built-in "ORB long/short
   break" alert conditions) so your phone pings at a breakout.
4. **Execute in Robinhood**: place the futures order manually in the Robinhood
   app when the alert fires. (TradingView's Robinhood broker connection
   covers equities as of this writing, not futures — so for MES/ES the
   alert→manual-order loop is the practical path.)

## Disclaimers

Educational project, not financial advice. Futures are leveraged; you can lose
more than your margin. Past performance — especially a 5.5-month backtest on
proxy data — does not predict future results. Paper trade the setup and
compare your fills to the backtest's assumptions before using real money.
