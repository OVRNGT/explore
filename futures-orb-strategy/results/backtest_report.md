# ORB Backtest Report

- Data: `spy_30m.csv` (2026-01-30 → 2026-07-17, 116 sessions)
- Opening range: first 30 min (9:30–10:00 ET)
- Exit: stop or market-on-close
- Stop distance: 1.0× the opening-range width
- Costs: slippage 0.025 pts/side, commission 0.006 pts/round-trip

## Results (R-multiples, 1R = risk from entry to stop)

| Metric | Value |
|---|---|
| Sessions in data | 116 |
| Trades taken | 115 (69 long / 46 short) |
| Win rate | 48.7% |
| Average trade | -0.026R |
| Average winner | +0.90R |
| Average loser | -0.91R |
| Best / worst trade | +3.59R / -1.52R |
| Profit factor | 0.94 |
| Total | -3.0R |
| Max drawdown | 13.8R |
| Longest losing streak | 8 trades |

## By month

| Month | Trades | Win rate | Net R |
|---|---|---|---|
| 2026-01 | 1 | 0% | -1.0 |
| 2026-02 | 19 | 74% | +7.4 |
| 2026-03 | 22 | 55% | +3.5 |
| 2026-04 | 21 | 43% | -4.4 |
| 2026-05 | 20 | 35% | -5.4 |
| 2026-06 | 20 | 55% | +4.4 |
| 2026-07 | 12 | 25% | -7.4 |

## What this means in dollars (example)

Average risk per trade in this sample was **3.37 SPY points ≈ 34 ES points** (SPX ≈ 10× SPY). Risking that on **1 MES** ($5/pt) ≈ $169 per trade, so the sample's -3.0R ≈ **$-508** on a single MES contract (1 ES contract = 10× that). Size so that 1R is a dollar amount you can lose several times in a row without flinching.

![equity curve](equity_curve.png)
