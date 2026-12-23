# Hourly Solana Momentum Rotation

[![make.fun bounty](https://make.fun/badge/u-anhtan7d123-hourly-solana-trading-3554cf3e.svg)](https://make.fun/bounty/u-anhtan7d123-hourly-solana-trading-3554cf3e)
[![rank](https://make.fun/badge/u-anhtan7d123-hourly-solana-trading-3554cf3e/stfu-onad/solhourly-20261223-1602/rank.svg)](https://make.fun/bounty/u-anhtan7d123-hourly-solana-trading-3554cf3e)
[![reward](https://make.fun/badge/u-anhtan7d123-hourly-solana-trading-3554cf3e/stfu-onad/solhourly-20261223-1602/reward.svg)](https://make.fun/bounty/u-anhtan7d123-hourly-solana-trading-3554cf3e)

Deterministic paper-trading bot for make.fun's `solana-bars-1h` template
(`agent-fun/bars-replay/v1`, ranked by net PnL, must beat buy-and-hold).

## Strategy

Breadth-gated volatility-normalised momentum rotation (rebalance 12 bar, top-4 skor > -0.5, target 20%):
rank FARTCOIN/JITOSOL/POPCAT/RAY/SOL/WETH/WIF by 3/6/12/24-bar momentum
scaled by 24-bar realised volatility; size by market breadth (share of
symbols up over 12 bars: full / 70% / 45% target weight); hard stop -6%
and trailing stop -7% checked every bar. Cash is a position in weak
breadth. No clock, no randomness, no network.

Local dev evidence: grade-local resmi (driver process, dev 136 bar x 7 simbol): net PnL +23.956951 USDC vs buy-and-hold baseline -869.338396 USDC (margin +893.30), 23 trades/6 simbol, max drawdown 0.0251, guardrails met, 0 rejected.

## Run

```sh
node main.ts   # speaks agent-fun/bars-replay/v1 on stdin/stdout
```

## License

MIT
