/* The practice account. Virtual money only: it can't be deposited, withdrawn, traded for anything or won.
   Every account starts with $10,000, can only grow through real price moves, and is capped at $1 billion. */
import { store, t, toast, uid, START_CASH, MAX_ACCOUNT } from './core.js';
import * as market from './market.js';
import * as game from './game.js';
import { INDEX_FUNDS } from './catalog.js';

export function account(){
  const s = store.s;
  if (!s.pf) {
    s.pf = { start: START_CASH, cash: START_CASH, pos: {}, trades: [], hist: [{ t: Date.now(), v: START_CASH }], created: Date.now(), resets: 0 };
    store.save();
  }
  s.pfch ||= {};
  return s.pf;
}
export const hasAccount = () => !!store.s.pf;
const px = (id, p) => market.priceOf(id)?.p ?? p.last;

export function value(pf = account()){
  let invested = 0; const missing = [];
  for (const [id, p] of Object.entries(pf.pos)) {
    const price = px(id, p);
    if (Number.isFinite(price)) invested += p.q * price; else missing.push(id);
  }
  const c2 = x => Math.round(x * 100) / 100;
  invested = c2(invested);
  const raw = c2(pf.cash + invested);
  const total = Math.min(MAX_ACCOUNT, raw);
  const change = c2(total - pf.start);
  return { cash: pf.cash, invested, total, capped: raw >= MAX_ACCOUNT, change, pct: change / pf.start * 100, missing };
}
export function holdings(pf = account()){
  const v = value(pf);
  return Object.entries(pf.pos).map(([id, p]) => {
    const a = market.lookup(id); const price = px(id, p); const val = Number.isFinite(price) ? p.q * price : null;
    const avg = p.cost / p.q;
    return { id, a, q: p.q, cost: p.cost, avg, price, value: val, gain: val != null ? Math.round((val - p.cost) * 100) / 100 : null, gainPct: val != null && p.cost > 0 ? (val - p.cost) / p.cost * 100 : null,
      weight: val != null && v.total > 0 ? val / v.total * 100 : null, since: p.since, live: !!market.priceOf(id) };
  }).sort((x, y) => (y.value ?? 0) - (x.value ?? 0));
}

/* Get a fresh, real price right before a trade. Returns null if we can't. */
export async function freshPrice(id){
  try {
    if (market.isCrypto(id)) { const a = market.lookup(id); await market.cryptoOne(a.cg); const p = market.priceOf(id); return p && Date.now() - p.at < 3 * 60e3 ? p : null; }
    if (!market.hasKey()) return null;
    return await market.stockQuote(id, true);
  } catch { return null; }
}
export const canTrade = id => market.isCrypto(id) || (market.hasKey() && market.lookup(id)?.fh !== null);

export class TradeError extends Error { constructor(code){ super(code); this.code = code; } }
export function trade({ id, side, q, price }){
  const pf = account();
  if (!(Number.isFinite(q) && q > 0) || !(Number.isFinite(price) && price > 0)) throw new TradeError('invalid');
  q = Math.floor(q * 1e8) / 1e8;
  const v = Math.round(q * price * 100) / 100;
  let realized = null;
  if (side === 'buy') {
    if (v < 1) throw new TradeError('min');
    if (v > pf.cash + 0.005) throw new TradeError('cash');
    pf.cash = Math.max(0, Math.round((pf.cash - v) * 100) / 100);
    const p = pf.pos[id] || (pf.pos[id] = { q: 0, cost: 0, since: Date.now() });
    p.q += q; p.cost += v; p.last = price;
  } else if (side === 'sell') {
    const p = pf.pos[id];
    if (!p || q > p.q + 1e-9) throw new TradeError('qty');
    q = Math.min(q, p.q);
    const sellV = Math.round(q * price * 100) / 100;
    const avg = p.cost / p.q;
    realized = Math.round((price - avg) * q * 100) / 100;
    p.q -= q; p.cost -= avg * q; p.last = price;
    if (p.q < 1e-8) delete pf.pos[id];
    pf.cash = Math.min(MAX_ACCOUNT, Math.round((pf.cash + sellV) * 100) / 100);
  } else throw new TradeError('invalid');
  const a = market.lookup(id);
  pf.trades.push({ id: uid(), t: Date.now(), a: id, n: market.assetName(a), side, q, p: price, v: side === 'buy' ? v : Math.round(q * price * 100) / 100, realized });
  if (pf.trades.length > 1000) pf.trades.splice(0, pf.trades.length - 1000);
  game.log('trade', { side, a: id, n: market.assetName(a), q, p: price });
  record(true);
  store.save();
  game.goalDone('trade');
  checkChallenges();
  game.checkBadges();
  return pf.trades[pf.trades.length - 1];
}

/* Value history for the performance chart */
export function record(force = false){
  const pf = account(); const v = value(pf);
  if (v.missing.length) return;
  const last = pf.hist[pf.hist.length - 1];
  if (force || !last || Date.now() - last.t > 10 * 60e3 || Math.abs(last.v - v.total) / Math.max(1, last.v) > 0.003) {
    pf.hist.push({ t: Date.now(), v: Math.round(v.total * 100) / 100 });
    if (pf.hist.length > 1500) pf.hist = pf.hist.filter((_, i) => i % 2 === 0 || i > pf.hist.length - 300);
    store.save();
  }
  if (v.capped) game.award('billion');
}
export function reset(){
  const s = store.s; const resets = (s.pf?.resets || 0) + 1;
  s.pf = null; account(); s.pf.resets = resets;
  game.log('reset', {});
  store.save();
}

/* Practice challenges. Points are earned once per person, not per reset. */
const sectorsHeld = pf => new Set(Object.keys(pf.pos).map(id => market.lookup(id)?.sec || 'other'));
export const CHALLENGES = [
  { id: 'first', xp: 30, icon: 'swap', test: pf => pf.trades.length >= 1 },
  { id: 'three', xp: 40, icon: 'layers', test: pf => Object.keys(pf.pos).length >= 3 },
  { id: 'sectors', xp: 50, icon: 'pie', test: pf => sectorsHeld(pf).size >= 3 },
  { id: 'index', xp: 40, icon: 'grid', test: pf => INDEX_FUNDS.some(x => pf.pos[x]) },
  { id: 'btc', xp: 30, icon: 'coin', test: pf => !!pf.pos['c:bitcoin'] },
  { id: 'cash', xp: 40, icon: 'shield', test: pf => { const v = value(pf); const c = v.total ? v.cash / v.total : 0; return Object.keys(pf.pos).length >= 3 && !v.missing.length && c >= 0.1 && c <= 0.3; } },
  { id: 'balance', xp: 60, icon: 'scale', test: pf => { const h = holdings(pf); return h.length >= 4 && h.every(x => x.weight != null && x.weight <= 35); } },
  { id: 'hold7', xp: 60, icon: 'clock', test: pf => Object.values(pf.pos).some(p => Date.now() - (p.since || Date.now()) >= 7 * 864e5) },
  { id: 'profit', xp: 50, icon: 'trendUp', test: pf => pf.trades.some(x => x.side === 'sell' && x.realized > 0) },
  { id: 'ten', xp: 40, icon: 'target', test: pf => pf.trades.length >= 10 },
  { id: 'grow', xp: 100, icon: 'trophy', test: pf => { const v = value(pf); return !v.missing.length && v.total >= 11000; } },
  { id: 'learner', xp: 30, icon: 'learn', test: () => !!store.s.learn.done['risk-management'] },
];
export function checkChallenges(){
  const pf = account(); const done = store.s.pfch; let changed = false;
  for (const c of CHALLENGES) {
    if (done[c.id]) continue;
    let ok = false; try { ok = c.test(pf); } catch {}
    if (ok) {
      done[c.id] = Date.now(); changed = true;
      game.log('challenge', { id: c.id });
      toast(t('ch.toast', { name: t('ch.' + c.id) }), { icon: 'target', ms: 3600 });
      game.addXP(c.xp, 'xp.r.challenge', { silent: true, learning: false });
    }
  }
  if (sectorsHeld(pf).size >= 3 && Object.keys(pf.pos).length >= 5) game.award('diversified');
  if (changed) store.save();
}
