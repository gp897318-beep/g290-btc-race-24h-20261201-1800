// B1 dip-scale — mean-reversion bot for the btc-race-24h competition.
//
// Strategy (written from the competition brief, no prior bot code read):
//   * Buy the dip: when the close is at least 20 bps below the 20-bar SMA and
//     RSI(9) is below 40, the market has over-extended to the downside.
//     (Iter 1 also required close above EMA50; that gate never fired once in
//     the dev window, so iter 2 dropped it — the dip vs SMA20 is itself the
//     trend-relative condition — and loosened the dip from 35 to 20 bps.)
//   * Scale in with fixed $150 slices, at most 4 slices, position value never
//     above 50% of equity, so a losing dip cannot sink the account.
//   * Each slice is managed on its own: take profit at +90 bps, stop loss at
//     -120 bps, time exit after 60 bars. Cooldown 3 bars between orders.
//
// Costs: a full-size round trip pays ~26 bps (4 bps fee + 2 bps slippage +
// impact), so the +90 bps take-profit target clears costs with room to spare
// while the -120 bps stop keeps any single slice's loss small.
//
// Deterministic: no clock, no Math.random, no environment reads. All state
// comes from the bars the harness sends. Integer math only (bigint).

import { runBars } from './vendor/makefun-bars.ts';
import type { BarsState, Batch, OrderInput } from './vendor/makefun-bars.ts';

const SYM = 'CBBTC';
const MICROS = 1_000_000n; // quote units per USDC

// --- tuned parameters (iteration 2) ---
// Iter 1: 0 trades. Diagnosis on the dev window: a close >=35 bps below SMA20
// NEVER occurs while the close is above EMA50 (0 of 1440 bars), so the EMA50
// trend filter made entry impossible. Iter 2 drops the EMA50 gate (the dip
// vs SMA20 is itself the trend-relative condition) and loosens the dip to
// 20 bps: 91 signal bars in the window, avg +27 bps over the next 60 bars.
const SLICE_USD = 150n * MICROS; // notional per buy slice
const MAX_SLICES = 4;
const MAX_WEIGHT_BPS = 5000n; // position value <= 50% of equity
const DIP_BPS = 20n; // close this far below SMA20 to trigger
const RSI_MAX = 4000n; // RSI(9) < 40, scaled x100
const TAKE_PROFIT_BPS = 90n;
const STOP_LOSS_BPS = 120n;
const TIMEOUT_BARS = 60;
const COOLDOWN_BARS = 3;
const MAX_SLIPPAGE_BPS = 150;
const MIN_SELL_USD = 110n * MICROS; // never sell a lot worth less, unless emptying

interface Lot {
  qty: bigint;
  price: bigint; // fill price, raw price units
  bar: number; // batch seq when the fill was seen
}

const closes: bigint[] = [];
let ema50Scaled: bigint | null = null; // price * 1_000_000
const lots: Lot[] = [];
let lastOrderSeq = -10000;

function isqrt(n: bigint): bigint {
  if (n < 2n) return n;
  let x = n;
  let y = (x + 1n) / 2n;
  while (y < x) {
    x = y;
    y = (x + n / x) / 2n;
  }
  return x;
}

function sma(n: number): bigint | null {
  if (closes.length < n) return null;
  let s = 0n;
  for (let i = closes.length - n; i < closes.length; i++) s += closes[i]!;
  return s / BigInt(n);
}

// RSI(9) scaled x100 (4000 = 40.0), simple average of gains/losses.
function rsi9(): bigint | null {
  if (closes.length < 10) return null;
  let gains = 0n;
  let losses = 0n;
  for (let i = closes.length - 9; i < closes.length; i++) {
    const d = closes[i]! - closes[i - 1]!;
    if (d > 0n) gains += d;
    else losses += -d;
  }
  const g = gains / 9n;
  const l = losses / 9n;
  if (g + l === 0n) return 5000n;
  return (10000n * g) / (g + l);
}

// Quantity of the symbol worth `valueQuote` at `price` (raw price units).
function qtyForValue(state: BarsState, valueQuote: bigint, price: bigint): bigint {
  const s = state.symbols.get(SYM)!;
  const num = valueQuote * 10n ** BigInt(s.qty_scale + s.price_scale);
  const den = price * 10n ** BigInt(state.hello.capital.quote_scale);
  return num / den;
}

function heldQty(state: BarsState): bigint {
  return state.positions.get(SYM)?.qty ?? 0n;
}

function positionValue(state: BarsState): bigint {
  const q = heldQty(state);
  if (q === 0n) return 0n;
  return state.value(SYM, q);
}

async function main(): Promise<void> {
  await runBars({
    onBatch(state: BarsState, batch: Batch): OrderInput[] {
      const orders: OrderInput[] = [];
      if (state.warmingUp) return orders;
      const bar = batch.bars.find((b) => b.symbol === SYM);
      if (!bar) return orders;
      const close = BigInt(bar.c);
      closes.push(close);

      // EMA50, integer math, scaled x1_000_000.
      const closeScaled = close * 1_000_000n;
      ema50Scaled =
        ema50Scaled === null ? closeScaled : (ema50Scaled * 49n + closeScaled * 2n) / 51n;

      // Fold this batch's fills into the lot book.
      for (const f of batch.fills) {
        if (f.symbol !== SYM || f.status !== 'filled') continue;
        if (f.side === 'buy') {
          lots.push({ qty: BigInt(f.qty), price: BigInt(f.price), bar: state.seq });
        } else {
          let remaining = BigInt(f.qty);
          while (remaining > 0n && lots.length > 0) {
            const first = lots[0]!;
            if (first.qty <= remaining) {
              remaining -= first.qty;
              lots.shift();
            } else {
              first.qty -= remaining;
              remaining = 0n;
            }
          }
        }
      }

      const price = close;
      const qty = heldQty(state);

      // --- exits: manage each lot on its own (FIFO) ---
      const soldLots: Lot[] = [];
      if (qty > 0n) {
        for (const lot of [...lots]) {
          const gainBps = ((price - lot.price) * 10000n) / lot.price;
          const age = state.seq - lot.bar;
          const hitTp = gainBps >= TAKE_PROFIT_BPS;
          const hitSl = gainBps <= -STOP_LOSS_BPS;
          const timedOut = age >= TIMEOUT_BARS;
          if (!hitTp && !hitSl && !timedOut) continue;
          const lotValue = state.value(SYM, lot.qty, price);
          const isWholePosition = lot.qty >= qty;
          if (!isWholePosition && lotValue < MIN_SELL_USD) continue;
          orders.push({ side: 'sell', symbol: SYM, qty: lot.qty, max_slippage_bps: MAX_SLIPPAGE_BPS });
          soldLots.push(lot);
        }
        if (soldLots.length > 0) {
          lastOrderSeq = state.seq;
          return orders; // never buy on a bar we sold on
        }
      }

      // --- entry: dip below SMA20 + oversold RSI + uptrend filter ---
      if (state.seq - lastOrderSeq < COOLDOWN_BARS) return orders;
      if (closes.length < 50) return orders;
      const sma20 = sma(20);
      const rsi = rsi9();
      if (sma20 === null || rsi === null || ema50Scaled === null) return orders;
      void ema50Scaled; // EMA50 tracked for diagnostics; iter 2 entry drops the
      // EMA50 gate (it made entry impossible: 0 occurrences in the dev window).
      const dipped = close * 10000n <= sma20 * (10000n - DIP_BPS);
      const oversold = rsi < RSI_MAX;
      if (!dipped || !oversold) return orders;
      if (lots.length >= MAX_SLICES) return orders;
      if (positionValue(state) + SLICE_USD > (state.equity * MAX_WEIGHT_BPS) / 10000n) return orders;
      if (state.cash < SLICE_USD) return orders;
      orders.push({ side: 'buy', symbol: SYM, notional_quote_units: SLICE_USD, max_slippage_bps: MAX_SLIPPAGE_BPS });
      lastOrderSeq = state.seq;
      return orders;
    },
  });
}

main().catch((err: unknown) => {
  console.error(err);
  process.exit(1);
});
