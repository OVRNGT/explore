# The Setup: 30-Minute Opening Range Breakout (ORB)

One setup. Same rules every day. No discretion.

## The rules

**Instrument:** ES / MES (S&P 500 E-mini / Micro E-mini futures). The backtest in
this repo uses SPY intraday data as the price proxy (see README for why).

**Timeframe:** Regular trading hours only, 9:30 AM – 4:00 PM ET. No overnight
positions, ever.

### 1. Mark the opening range
- Let the market trade from **9:30 to 10:00 ET**. Do nothing.
- The high of that first 30 minutes = **OR High**.
- The low of that first 30 minutes = **OR Low**.

### 2. Entry (stop order, first side to trigger wins)
- Price trades **above OR High** → enter **long** at OR High.
- Price trades **below OR Low** → enter **short** at OR Low.
- **One trade per day, maximum.** The first breakout is your trade. If it
  stops out, you are done for the day. No re-entries, no revenge trades.
- No breakout by the close → no trade that day.

### 3. Initial stop
- Long: stop at **OR Low**.
- Short: stop at **OR High**.
- Your risk (1R) = the opening range width. Never move the stop further away.

### 4. Exit
- If the stop is hit → out. That is a −1R day.
- Otherwise **exit at the close (~3:55–4:00 PM ET)**, win or lose.
- Optional variant (off by default in the backtest): a fixed take-profit at
  N × R above entry. The base setup just holds to the close.

### 5. Position size
- Decide your per-trade risk in dollars first (e.g. 1% of account).
- Contracts = risk dollars ÷ (OR width in points × point value).
  - ES: $50/point. MES: $5/point.
  - Example: $300 risk, OR width 8 points → 8 × $50 = $400/contract on ES
    (too big → trade 0 ES) or 8 × $5 = $40/contract on MES → 7 MES.
- Wide-range days automatically mean fewer contracts. That is the point.

## Why this setup
- It is fully mechanical — every rule above is testable, which is exactly what
  you asked for: trade the same thing every time and measure it.
- It trades once per day at a known time of day, with a known worst case (−1R
  plus slippage) before you ever enter.
- It is a classic momentum/trend-day capture: the days that pay are the days
  the market breaks the morning range and never comes back.

## What to expect (from the backtest, read the full report)
- Win rate is **below 50%** — most days chop and stop you out. The math works
  (or fails) on the few big trend days. You must be able to sit through losing
  streaks without changing the rules.
- Costs matter. On MES, commissions+slippage are a much larger fraction of the
  edge than on ES. The report shows results gross and net.

## Non-negotiables
- Flat by the close. Futures move overnight; this setup has no opinion overnight.
- Never average down. Never widen a stop. Never take a second trade.
- Track every live trade in a journal with its R-multiple so you can compare
  your real fills against the backtest assumptions.
