// Breadth-gated volatility-normalised momentum rotation for hourly Solana bars.
// v2 (final, hourly variant): rank by 3/6/12/24-bar momentum scaled by realised
// volatility, rebalance every 12 bars into the top names scoring above -0.5 at
// 20% target weight, size by breadth, hard stop -6% + trailing stop -7%.
import { runBars, type OrderInput } from './vendor/makefun-bars.ts';

const REB = 12, TOP = 4, FRAC = 0.20, MIN_SCORE = -0.5;
const hist = new Map<string, number[]>();
const peak = new Map<string, number>();

await runBars({
  onBatch(state, batch) {
    const syms = state.hello.symbols.map((s) => s.symbol);
    const px = new Map<string, number>();
    for (const s of state.hello.symbols) {
      const c = state.close(s.symbol);
      if (c === null) continue;
      const p = Number(c) / 10 ** s.price_scale;
      px.set(s.symbol, p);
      const h = hist.get(s.symbol) ?? []; h.push(p); hist.set(s.symbol, h);
    }
    const orders: OrderInput[] = [];
    const sold = new Set<string>();
    for (const [sym, pos] of state.positions) {
      const p = px.get(sym); if (!p) continue;
      peak.set(sym, Math.max(peak.get(sym) ?? p, p));
      const avg = Number(pos.cost) / 1e6 / (Number(pos.qty) / 10 ** (state.symbols.get(sym)?.qty_scale ?? 6));
      if (p / avg - 1 <= -0.06 || p / (peak.get(sym) ?? p) - 1 <= -0.07) {
        orders.push({ side: 'sell', symbol: sym, qty: pos.qty, max_slippage_bps: 10000 });
        sold.add(sym); peak.delete(sym);
      }
    }
    if (batch.seq < 24 || (batch.seq - 24) % REB !== 0) return orders;
    const score = new Map<string, number>();
    for (const sym of syms) {
      const h = hist.get(sym) ?? [];
      if (h.length < 25) continue;
      const ret = (k: number) => h[h.length - 1] / h[h.length - 1 - k] - 1;
      const rets: number[] = [];
      for (let j = h.length - 24; j < h.length; j++) rets.push(Math.log(h[j] / h[j - 1]));
      const mean = rets.reduce((a, b) => a + b, 0) / rets.length;
      const vol = Math.sqrt(rets.reduce((a, b) => a + (b - mean) ** 2, 0) / rets.length);
      score.set(sym, (0.15 * ret(3) + 0.25 * ret(6) + 0.35 * ret(12) + 0.25 * ret(24)) / (vol + 0.002));
    }
    const ranked = [...score.keys()].sort((a, b) => (score.get(b) ?? 0) - (score.get(a) ?? 0));
    const breadth = syms.filter((s) => { const h = hist.get(s) ?? []; return h.length > 12 && h[h.length - 1] / h[h.length - 13] > 1; }).length / syms.length;
    const top = breadth >= 0.57 ? TOP : breadth >= 0.43 ? TOP - 1 : TOP - 2;
    const frac = breadth >= 0.57 ? FRAC : breadth >= 0.43 ? FRAC * 0.7 : FRAC * 0.45;
    const want = ranked.slice(0, top).filter((s) => (score.get(s) ?? -99) > MIN_SCORE);
    for (const [sym, pos] of state.positions) {
      if (!want.includes(sym) && !sold.has(sym)) {
        orders.push({ side: 'sell', symbol: sym, qty: pos.qty, max_slippage_bps: 10000 });
        sold.add(sym); peak.delete(sym);
      }
    }
    const equity = Number(state.equity) / 1e6;
    let cash = Number(state.cash) / 1e6;
    for (const sym of want) {
      if (sold.has(sym)) continue;
      const cur = state.positions.has(sym) ? Number(state.value(sym, state.positions.get(sym)!.qty)) / 1e6 : 0;
      const amt = Math.min(equity * frac - cur, equity * 0.25 - cur, cash);
      if (amt > 50) {
        orders.push({ side: 'buy', symbol: sym, notional_quote_units: BigInt(Math.floor(amt * 1e6)), max_slippage_bps: 10000 });
        cash -= amt;
      }
    }
    return orders.slice(0, state.hello.caps.max_orders_per_bar);
  },
});
