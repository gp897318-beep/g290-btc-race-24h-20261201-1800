# GRADE — B1 dip-scale

Kompetisi: `btc-race-24h-20261201-1800` ($100). Dev window 24 jam, 1440 bar.
Grade lokal: `node cli/makefun.mjs grade-local --kit . --bot <dir> --driver process --worktree --json`
(dari dalam kit). Target: PnL > $0 DAN fee-2x > $0 DAN DD < 0,85% DAN trades ≥ 20.

## Hasil final (iterasi 2 — terbaik, dipakai)

| Metrik | Nilai |
|---|---|
| Net PnL dev | **+$6,642** |
| Net PnL fee-2x (cost_sensitivity) | **+$3,158** |
| Trades | **56** |
| Max drawdown | **0,523%** |
| Sharpe | 0,0263 |
| Win rate | 72,7% |
| Fees | $3,483 |
| Rejected orders | 0 |
| result_sha256 | `02bbf40ebf24f7868a7207f73605a25260aa244868eda20d569d263f2993ac4a` |
| action_log_sha256 | `2ef88279a66af04016aa5becd0c55a124f2c863013796ca8c16bc3830abee1c4` |
| Status | finished, dev gate `dev_profitable` lolos (PnL > 0) |
| Determinisme | grade-local menjalankan bot 2x; re-grade menghasilkan result_sha256 identik |

## Tabel iterasi

| Iter | Perubahan | PnL | Fee-2x | Trades | DD | Sharpe |
|---|---|---|---|---|---|---|
| 1 | Dip 35 bps di bawah SMA20, RSI(9)<40, close di atas EMA50; TP +90 / SL −120 / timeout 60; slice $150, maks 4 | $0,000 | $0,000 | 0 | 0,000% | — |
| 2 | **Dip 20 bps, filter EMA50 dihapus** (lihat diagnosis) | **+$6,642** | **+$3,158** | **56** | **0,523%** | 0,0263 |

## Diagnosis iterasi 1

Entry tidak pernah menyala: analisis dev window menunjukkan close ≥35 bps di
bawah SMA20 TIDAK PERNAH terjadi bersamaan dengan close di atas EMA50
(0 dari 1440 bar; dip&EMA50 = 0, dip saja = 18 bar, dip&RSI<40 = 12 bar).
Filter tren EMA50 membuat entry mustahil di window ini. Iterasi 2 menghapus
gate EMA50 (dip vs SMA20 sendiri sudah kondisi relatif-tren) dan melonggarkan
dip ke 20 bps: 91 signal bar, rata-rata forward +27 bps per 60 bar.
Hasilnya 56 trade, win rate 72,7%, PnL +$6,64 — varian terbaik dari keluarga B.

## Catatan

- Guardrail race: ≥1 trade ✔, max DD ≤25% ✔ (0,523%).
- Tidak ada submit / repo GitHub / push dari varian ini (sesuai tugas).
- File final ter-commit lokal di repo varian (commit `fea2f9d`).
