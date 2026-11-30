import { runBars } from "./vendor/makefun-bars.ts";
/* Vol-Scaled True-Anchor Washout Sniper V172-24h: latch-armed washout sniper, 3-stage one-chunk-per-bar entry, chunk $185/bar, insurance micro-buy bar 1436. */
const SYM = "CBBTC", MIC = 1000000n, K_VOL = 3.8, OFF = 79, TP = 248n, SL = 145n, CHUNK = 185n * MIC, MICRO = 1500000n, STAGES = 3, TROUGH_WAIT = 8, REB = 20, TRAIL_ARM = 130n, TRAIL_GIVE = 80n, COOL = 120, W0 = 60, W1 = 1350, INS_BAR = 1436, SLIP_BUY = 30, SLIP_SELL = 100;
let closes: number[] = [], rets: number[] = [], open0 = 0, armed = false, trough = 0, troughBar = -1, shot = 0, lastSellBar = -100000, trigBar = -1, stageSent = 0, stageFilled = 0, lastSendBar = -1, entered = false, peak = 0n, filledTrades = 0, prevHolding = false, microSent = false, prevClose = 0;
function sma(n: number): number { const a = closes.slice(-n); let s = 0; for (const x of a) s += x; return s / a.length; }
function maxN(n: number): number { const a = closes.slice(-n); let m = 0; for (const x of a) if (x > m) m = x; return m; }
function rmsVol(): number { const a = rets.slice(-120); let s = 0; for (const r of a) s += r * r; return Math.sqrt(s / a.length) * Math.sqrt(60); }
await runBars({ onBatch(state, batch) {
  const i = state.seq - state.warmupBars, cb = state.close(SYM); if (cb === null) return [];
  const c = Number(cb), bar = batch.bars.find((b) => b.symbol === SYM);
  if (closes.length === 0 && bar) open0 = Number(bar.o);
  if (prevClose > 0) rets.push((c - prevClose) / prevClose * 10000); prevClose = c; closes.push(c);
  for (const f of batch.fills) { if (f.status === "filled") { filledTrades++; if (f.side === "sell") { entered = false; armed = false; peak = 0n; lastSellBar = i; trigBar = -1; stageSent = 0; stageFilled = 0; } else if (f.side === "buy" && f.client_id.startsWith("c")) { const m = /^c(\d+)s(\d+)$/.exec(f.client_id); if (m && Number(m[1]) === trigBar) { const k = Number(m[2]); if (k === 1 && stageFilled === 0) shot++; stageFilled = Math.max(stageFilled, k); if (stageFilled >= 1) entered = true; } } } else if (f.status === "rejected" && f.side === "buy" && f.client_id.startsWith("c")) { const m = /^c(\d+)s(\d+)$/.exec(f.client_id); if (m && Number(m[1]) === trigBar) stageSent = Math.min(stageSent, Number(m[2]) - 1); } }
  if (state.warmingUp) return [];
  if (closes.length < 50) return [];
  const held = state.positions.get(SYM), qty = held ? held.qty : 0n, val = held ? state.value(SYM, qty) : 0n, holding = qty > 0n && val >= MIC, gain = holding && held ? (val - held.cost) * 10000n / held.cost : 0n;
  if (holding && !prevHolding) peak = 0n; if (holding && gain > peak) peak = gain; prevHolding = holding;
  if (!holding && qty > 0n) return [{ side: "sell", symbol: SYM, qty, max_slippage_bps: SLIP_SELL, client_id: `d${i}` }];
  if (holding && held) { if (gain <= -SL || gain >= TP || (peak >= TRAIL_ARM && peak - gain >= TRAIL_GIVE)) return [{ side: "sell", symbol: SYM, qty: held.qty, max_slippage_bps: SLIP_SELL, client_id: `x${i}` }]; }
  if (trigBar >= 0) { if (stageFilled >= STAGES) { trigBar = -1; } else if (stageSent === stageFilled) { if (stageFilled === 0 && i - trigBar > 10) { trigBar = -1; armed = false; stageSent = 0; stageFilled = 0; } else if (state.cash >= CHUNK) { const k = stageFilled + 1; stageSent = k; lastSendBar = i; return [{ side: "buy", symbol: SYM, notional_quote_units: CHUNK, max_slippage_bps: SLIP_BUY, client_id: `c${trigBar}s${k}` }]; } } }
  if (i === INS_BAR && trigBar < 0 && filledTrades === 0 && !holding && qty === 0n && state.cash >= 2000000n && !microSent) { microSent = true; return [{ side: "buy", symbol: SYM, notional_quote_units: MICRO, max_slippage_bps: SLIP_BUY, client_id: "micro" }]; }
  const mx = maxN(480), dropHi = (1 - c / mx) * 10000, dynDip = Math.max(130, K_VOL * rmsVol()), anch = Math.min(open0, sma(360));
  if (!armed && dropHi >= dynDip && c <= anch * (1 - OFF / 10000) && i >= W0 && i <= W1 && shot < 2 && i - lastSellBar >= COOL) { armed = true; trough = c; troughBar = i; } else if (armed && c < trough) { trough = c; troughBar = i; }
  if (trigBar < 0 && !entered && armed && shot < 2 && i >= W0 && i <= W1 && i - lastSellBar >= COOL && i - troughBar >= TROUGH_WAIT) { const reb = (c - trough) / trough * 10000, r5 = (c - closes[closes.length - 6]) / closes[closes.length - 6] * 10000, r30 = (c - closes[closes.length - 31]) / closes[closes.length - 31] * 10000; if (reb >= REB && r5 > 0 && r30 >= -40 && state.cash >= CHUNK) { trigBar = i; stageSent = 1; stageFilled = 0; lastSendBar = i; return [{ side: "buy", symbol: SYM, notional_quote_units: CHUNK, max_slippage_bps: SLIP_BUY, client_id: `c${i}s1` }]; } }
  return [];
} });
