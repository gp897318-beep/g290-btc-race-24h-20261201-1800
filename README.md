# B1 dip-scale

Mean-reversion bot: beli saat harga turun jauh di bawah rata-rata dan oversold,
jual per slice saat memantul.

## Strategi

- **Entry**: close ≥ 35 bps di bawah SMA20 DAN RSI(9) < 40, DAN close di atas
  EMA50 (filter tren — hanya beli dip dalam uptrend).
- **Sizing**: slice tetap $150, maks 4 slice, nilai posisi ≤ 50% ekuitas.
- **Exit per slice**: TP +90 bps, SL −120 bps, timeout 60 bar (FIFO).
- **Cooldown**: 3 bar antar order. Tidak pernah beli di bar yang sama dengan jual.
- **Guard**: tidak pernah jual lot bernilai < $110 kecuali mengosongkan posisi.

## Kenapa parameter ini

Dev window naik +266 bps tapi datar di paruh kedua; dip-buying dengan filter
tren menangkap pantulan tanpa melawan tren turun. TP +90 bps jauh di atas biaya
round-trip ~26 bps; SL −120 bps membatasi kerugian satu slice.

## File

- `main.ts` — entrypoint (Node 22, erasable TS, integer math bigint).
- `vendor/makefun-bars.ts` — salinan verbatim SDK kit.
