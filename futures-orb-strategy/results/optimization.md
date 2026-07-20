# Win-rate hunt: the full grid search

Searched **864 configurations** (direction × opening-range length × target × stop width × entry cutoff) over 116 sessions; 816 configs produced ≥40 trades. Costs included (0.025 pts slippage/side, 0.006 pts commission/RT).

## Configs with ≥75% win rate (top 10 by expectancy)

| dir | OR | target R | stop × | cutoff | trades | win rate | avg R/trade | PF | total R | maxDD R |
|---|---|---|---|---|---|---|---|---|---|---|
| short | 60 | 0.25 | 1.0 | 12:00 | 46 | 0.7609 | 0.0608 | 1.371 | 2.8 | 2.8 |
| short | 60 | 0.25 | 0.75 | 12:00 | 46 | 0.7609 | 0.0281 | 1.138 | 1.29 | 2.87 |
| short | 60 | 0.25 | 0.75 | - | 63 | 0.7619 | 0.0212 | 1.111 | 1.34 | 3.06 |
| short | 30 | 0.25 | 1.5 | 12:00 | 57 | 0.7544 | -0.0078 | 0.961 | -0.44 | 4.49 |
| short | 30 | 0.25 | 1.0 | - | 71 | 0.7606 | -0.0417 | 0.824 | -2.96 | 6.54 |
| short | 30 | 0.25 | 1.0 | 12:00 | 57 | 0.7544 | -0.0457 | 0.817 | -2.61 | 6.47 |

## Best expectancy overall, any win rate (top 5)

| dir | OR | target R | stop × | cutoff | trades | win rate | avg R/trade | PF | total R | maxDD R |
|---|---|---|---|---|---|---|---|---|---|---|
| short | 90 | 1.5 | 0.5 | - | 55 | 0.5455 | 0.2561 | 1.62 | 14.08 | 4.51 |
| short | 90 | 2.0 | 0.5 | - | 55 | 0.5455 | 0.2309 | 1.559 | 12.7 | 4.51 |
| short | 30 | 3.0 | 0.5 | - | 71 | 0.4085 | 0.2235 | 1.351 | 15.87 | 13.09 |
| long | 30 | 0 | 0.5 | 12:00 | 77 | 0.4675 | 0.2056 | 1.337 | 15.83 | 10.14 |
| long | 60 | 1.5 | 0.5 | 12:00 | 59 | 0.5085 | 0.2049 | 1.468 | 12.09 | 4.05 |

## Train/test split (first half of sessions vs second half)

| config | full: WR / avg R | train: WR / avg R | test: WR / avg R |
|---|---|---|---|
| short, OR 60m, target 0.25R, stop 1.0×, cutoff 12:00 | 76% / +0.061R | 83% / +0.147R | 70% / -0.026R |
| short, OR 60m, target 0.25R, stop 0.75×, cutoff 12:00 | 76% / +0.028R | 78% / +0.068R | 74% / -0.012R |
| short, OR 60m, target 0.25R, stop 0.75×, cutoff - | 76% / +0.021R | 77% / +0.035R | 75% / +0.008R |
| short, OR 90m, target 1.5R, stop 0.5×, cutoff - | 55% / +0.256R | 56% / +0.315R | 54% / +0.200R |
| short, OR 90m, target 2.0R, stop 0.5×, cutoff - | 55% / +0.231R | 56% / +0.319R | 54% / +0.146R |

## Read this before trading any row above

- 6 of 816 viable configs cleared a 75% win rate; **3 of those had positive expectancy** on the full sample.
- High win rates here come from small targets against wide stops. Losing
  trades are rare but cost ~4× the average win — one loss erases a week.
- Every number on this page was *selected* by searching hundreds of
  variants on ~116 sessions of one instrument. The best rows are the
  luckiest rows, not the best strategies. The train/test columns show
  how much of each edge evaporates out of sample.
- A config only deserves live (paper) testing if it is positive in BOTH
  halves with a mechanism you can explain, not just a good full-sample row.
