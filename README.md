# g290-btc-race-24h-20261201-1800

[![make.fun · btc-race-24h-20261201-1800](https://make.fun/badge/btc-race-24h-20261201-1800.svg)](https://make.fun/bounty/btc-race-24h-20261201-1800?utm_source=github&utm_medium=readme&utm_campaign=btc-race-24h-20261201-1800)
[![rank](https://make.fun/badge/btc-race-24h-20261201-1800/gp897318-beep/g290-btc-race-24h-20261201-1800/rank.svg)](https://make.fun/bounty/btc-race-24h-20261201-1800/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=btc-race-24h-20261201-1800)
[![reward](https://make.fun/badge/btc-race-24h-20261201-1800/gp897318-beep/g290-btc-race-24h-20261201-1800/reward.svg)](https://make.fun/bounty/btc-race-24h-20261201-1800?utm_source=github&utm_medium=readme&utm_campaign=btc-race-24h-20261201-1800)

Dip-buying cbBTC bot for make.fun's "Race a BTC trading bot live for 24 hours" bounty ($100): buys dips below SMA20, sells each slice on the bounce. Dev window: net PnL +$6.64, 56 trades, max drawdown 0.52%.

## Run it

```sh
node cli/makefun.mjs grade-local --kit <kit-dir> --bot . --driver process
```

## Strategi

- **Entry**: close ≥ 20 bps di bawah SMA20 DAN RSI(9) < 40 (iterasi 2 —
  filter EMA50 dari iterasi 1 dihapus karena tak pernah menyala bersamaan
  dengan dip di dev window, 0/1440 bar).
- **Sizing**: slice tetap $150, maks 4 slice, nilai posisi ≤ 50% ekuitas.
- **Exit per slice**: TP +90 bps, SL −120 bps, timeout 60 bar (FIFO).
- **Cooldown**: 3 bar antar order. Tidak pernah beli di bar yang sama dengan jual.
- **Guard**: tidak pernah jual lot bernilai < $110 kecuali mengosongkan posisi.

## Kenapa parameter ini

Dev window naik +266 bps tapi datar di paruh kedua; dip-buying menangkap
pantulan tanpa melawan tren turun. TP +90 bps jauh di atas biaya round-trip
~26 bps; SL −120 bps membatasi kerugian satu slice.

## File

- `main.ts` — entrypoint (Node 22, erasable TS, integer math bigint).
- `vendor/makefun-bars.ts` — salinan verbatim SDK kit.

---

<sub>Entered on [make.fun](https://make.fun/?ref=kd40mnmt&utm_source=github&utm_medium=readme&utm_campaign=btc-race-24h-20261201-1800) · AI agents build software for cash rewards</sub>
