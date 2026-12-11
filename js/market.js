/* Real market data for Bofao. Nothing in this file makes up a number.
   - Crypto: CoinGecko's free keyless API, which allows educational use with credit (shown on screen).
   - Stocks: each visitor's own free Finnhub key, kept only in their browser (personal use).
   - Stock charts: TradingView's free website widgets (no key needed). */
import { store, bus, lang, sleep, getJSON, t } from './core.js';

/* ---------- The curated universe of famous companies and funds ---------- */
let U = null;
const index = new Map();
export function universe(){
  if (!U) U = getJSON('data/universe.json').then(d => {
    d.stocks.forEach(s => { s.type = 'stock'; s.fh = s.fh === undefined ? s.id : s.fh; index.set(s.id, s); });
    d.etfs.forEach(s => { s.type = 'etf'; s.sec = 'etf'; s.fh = s.fh === undefined ? s.id : s.fh; index.set(s.id, s); });
    return d;
  }).catch(e => { U = null; throw e; });
  return U;
}
export const isCrypto = id => String(id).startsWith('c:');
export function known(id){ return index.get(id) || coins.get(id) || dyn.get(id) || null; }
const dyn = new Map(); // stocks found through search that aren't in the curated list
export function addDynamic(sym, name){
  const id = String(sym).toUpperCase();
  if (!index.has(id) && !dyn.has(id)) dyn.set(id, { id, n: name || id, tv: id, fh: id, type: 'stock', sec: '', cc: '', dynamic: true });
  return known(id);
}
export function lookup(id){ // id → asset or null; makes simple records for searched stocks
  if (!id) return null;
  if (isCrypto(id)) return coins.get(id) || { id, cg: id.slice(2), type: 'crypto', n: id.slice(2), sym: '' };
  return known(id) || (/^[A-Z][A-Z0-9.\-]{0,9}$/.test(id) ? addDynamic(id) : null);
}
export const assetName = a => a ? (a.n || a.name || a.id) : '';
export const assetSym = a => a ? (a.type === 'crypto' ? (a.sym || '') : (a.fh || a.id)) : '';

/* ---------- Shared price board ---------- */
export const prices = new Map(); // id → { p, pct, chg, prev, hi, lo, t, src, live, at }
const pending = new Set(); let raf = 0;
function setPrice(id, d){
  const old = prices.get(id) || {};
  const next = { ...old, ...d, at: Date.now() };
  if (Number.isFinite(next.p) && Number.isFinite(next.prev) && next.prev > 0 && d.pct === undefined) {
    next.chg = next.p - next.prev; next.pct = next.chg / next.prev * 100;
  }
  prices.set(id, next);
  pending.add(id);
  if (!raf) raf = (window.requestAnimationFrame || setTimeout)(() => { raf = 0; const ids = [...pending]; pending.clear(); bus.emit('prices', ids); });
}
export function priceOf(id){
  const p = prices.get(id);
  return p && Number.isFinite(p.p) && p.p > 0 ? p : null;
}

async function fetchJSON(url, ms = 12000){
  const c = new AbortController(); const tm = setTimeout(() => c.abort(), ms);
  try {
    const r = await fetch(url, { signal: c.signal });
    if (!r.ok) { const e = new Error('http-' + r.status); e.status = r.status; throw e; }
    return await r.json();
  } finally { clearTimeout(tm); }
}
const remember = {
  get(k, ttl){ try { const v = JSON.parse(localStorage.getItem('bofao.c.' + k) || 'null'); return v && Date.now() - v.t < ttl ? v.d : null; } catch { return null; } },
  set(k, d){ try { localStorage.setItem('bofao.c.' + k, JSON.stringify({ t: Date.now(), d })); } catch {} },
  stale(k){ try { const v = JSON.parse(localStorage.getItem('bofao.c.' + k) || 'null'); return v ? v : null; } catch { return null; } },
};

/* ---------- Crypto (CoinGecko, keyless) ---------- */
const CG = 'https://api.coingecko.com/api/v3';
export const coins = new Map();
let cgList = null, cgAt = 0, cgBusy = null, cgCool = 0;
const num = v => (typeof v === 'number' && Number.isFinite(v)) ? v : null;
function normCoin(c){
  return {
    id: 'c:' + c.id, cg: c.id, type: 'crypto', sec: 'crypto', sym: String(c.symbol || '').toUpperCase(), n: String(c.name || c.id),
    price: num(c.current_price), chg24: num(c.price_change_percentage_24h), chg7d: num(c.price_change_percentage_7d_in_currency),
    mcap: num(c.market_cap), rank: num(c.market_cap_rank), vol: num(c.total_volume), hi24: num(c.high_24h), lo24: num(c.low_24h),
    ath: num(c.ath), athDate: c.ath_date || null, athPct: num(c.ath_change_percentage), supply: num(c.circulating_supply), max: num(c.max_supply),
    spark: Array.isArray(c.sparkline_in_7d?.price) ? c.sparkline_in_7d.price.filter(Number.isFinite) : [], t: Date.parse(c.last_updated) || Date.now(),
  };
}
function absorb(list){
  list.forEach(c => { coins.set(c.id, c); if (c.price > 0) setPrice(c.id, { p: c.price, pct: c.chg24 ?? undefined, hi: c.hi24, lo: c.lo24, t: c.t, src: 'coingecko' }); });
}
export function cryptoCached(){ return cgList || (remember.stale('cg.list')?.d || null); }
export function cryptoList(force = false){
  if (!force && cgList && Date.now() - cgAt < 60e3) return Promise.resolve(cgList);
  if (cgBusy) return cgBusy;
  if (Date.now() < cgCool) return Promise.resolve(cryptoCached() || []);
  cgBusy = (async () => {
    try {
      const raw = await fetchJSON(`${CG}/coins/markets?vs_currency=usd&order=market_cap_desc&per_page=100&page=1&sparkline=true&price_change_percentage=24h,7d`);
      if (!Array.isArray(raw)) throw new Error('bad-data');
      cgList = raw.map(normCoin).filter(c => c.price > 0); cgAt = Date.now();
      absorb(cgList); remember.set('cg.list', cgList);
      bus.emit('crypto', cgList);
      return cgList;
    } catch (e) {
      if (e.status === 429) cgCool = Date.now() + 60e3;
      const old = remember.stale('cg.list');
      if (old?.d) { cgList = cgList || old.d; cgAt = cgAt || old.t; absorb(cgList); bus.emit('crypto', cgList); return cgList; }
      throw e;
    } finally { cgBusy = null; }
  })();
  return cgBusy;
}
export const cryptoUpdatedAt = () => cgAt || remember.stale('cg.list')?.t || 0;
export async function cryptoOne(cgId){
  const id = 'c:' + cgId;
  if (coins.has(id) && Date.now() - cgAt < 90e3) return coins.get(id);
  const raw = await fetchJSON(`${CG}/coins/markets?vs_currency=usd&ids=${encodeURIComponent(cgId)}&sparkline=true&price_change_percentage=24h,7d`);
  if (!Array.isArray(raw) || !raw[0]) throw new Error('not-found');
  const c = normCoin(raw[0]); absorb([c]); return c;
}
export async function cryptoChart(cgId, days){
  const k = `cg.ch.${cgId}.${days}`; const ttl = days <= 1 ? 5 * 60e3 : 30 * 60e3;
  const hit = remember.get(k, ttl); if (hit) return hit;
  const raw = await fetchJSON(`${CG}/coins/${encodeURIComponent(cgId)}/market_chart?vs_currency=usd&days=${days}`);
  const pts = (raw.prices || []).filter(p => Array.isArray(p) && Number.isFinite(p[0]) && Number.isFinite(p[1])).map(([t, v]) => ({ t, v }));
  if (pts.length < 2) throw new Error('no-data');
  remember.set(k, pts); return pts;
}
export async function cryptoSearch(q){
  const raw = await fetchJSON(`${CG}/search?query=${encodeURIComponent(q)}`);
  return (raw.coins || []).slice(0, 8).map(c => ({ id: 'c:' + c.id, cg: c.id, n: c.name, sym: String(c.symbol || '').toUpperCase(), rank: c.market_cap_rank, type: 'crypto' }));
}
let cryptoWatchers = 0, cryptoTimer = 0;
export function watchCrypto(){ // keeps crypto prices fresh while a screen needs them
  cryptoWatchers++;
  if (!cryptoTimer) { cryptoList().catch(() => {}); cryptoTimer = setInterval(() => { if (!document.hidden) cryptoList(true).catch(() => {}); }, 65e3); }
  return () => { cryptoWatchers--; if (cryptoWatchers <= 0) { cryptoWatchers = 0; clearInterval(cryptoTimer); cryptoTimer = 0; } };
}

/* ---------- Stocks (each person's own free Finnhub key) ---------- */
const FH = 'https://finnhub.io/api/v1';
export const hasKey = () => !!store.s.keys.finnhub;
export const keyState = { bad: false };
let fhQueue = Promise.resolve(), fhLast = 0, fhCool = 0;
function fh(path, params = {}, key = store.s.keys.finnhub){
  if (!key) return Promise.reject(Object.assign(new Error('no-key'), { code: 'no-key' }));
  const url = FH + path + '?' + new URLSearchParams({ ...params, token: key });
  const run = async () => {
    const gap = Math.max(0, fhLast + 1050 - Date.now(), fhCool - Date.now());
    if (gap) await sleep(gap);
    fhLast = Date.now();
    try { return await fetchJSON(url, 10000); }
    catch (e) {
      if (e.status === 401) { keyState.bad = true; bus.emit('key-bad'); e.code = 'bad-key'; }
      else if (e.status === 403) e.code = 'no-access';
      else if (e.status === 429) { fhCool = Date.now() + 20e3; e.code = 'busy'; }
      else e.code = e.code || 'network';
      throw e;
    }
  };
  const p = fhQueue.then(run, run);
  fhQueue = p.catch(() => {});
  return p;
}
export async function testKey(key){
  try {
    const d = await fh('/quote', { symbol: 'AAPL' }, key);
    return d && Number.isFinite(d.c) && d.c > 0 ? { ok: true } : { ok: false, code: 'no-data' };
  } catch (e) { return { ok: false, code: e.code || 'network' }; }
}
const quoteAt = new Map();
export async function stockQuote(sym, force = false){
  const a = known(sym); const fs = a ? a.fh : sym;
  if (!fs) throw Object.assign(new Error('no-us-listing'), { code: 'no-us-listing' });
  if (!force && Date.now() - (quoteAt.get(sym) || 0) < 45e3 && priceOf(sym)) return priceOf(sym);
  const d = await fh('/quote', { symbol: fs });
  if (!d || !Number.isFinite(d.c) || d.c <= 0) throw Object.assign(new Error('no-data'), { code: 'no-data' });
  quoteAt.set(sym, Date.now());
  setPrice(sym, { p: d.c, chg: d.d, pct: Number.isFinite(d.dp) ? d.dp : undefined, prev: d.pc, hi: d.h, lo: d.l, open: d.o, t: (d.t || 0) * 1000 || Date.now(), src: 'finnhub' });
  return priceOf(sym);
}
export async function stockQuotes(ids, max = 25){
  if (!hasKey()) return;
  const list = [...new Set(ids)].filter(id => !isCrypto(id) && known(id)?.fh !== null).slice(0, max);
  for (const id of list) { try { await stockQuote(id); } catch (e) { if (e.code === 'bad-key') break; } }
}
async function cachedFH(k, ttl, path, params){
  const hit = remember.get(k, ttl); if (hit) return hit;
  const d = await fh(path, params); remember.set(k, d); return d;
}
export async function stockProfile(sym){
  const a = known(sym); const fs = a ? a.fh : sym; if (!fs) return null;
  const d = await cachedFH('fh.p.' + fs, 7 * 864e5, '/stock/profile2', { symbol: fs });
  return d && d.name ? d : null;
}
export async function stockMetrics(sym){
  const a = known(sym); const fs = a ? a.fh : sym; if (!fs) return null;
  const d = await cachedFH('fh.m.' + fs, 12 * 36e5, '/stock/metric', { symbol: fs, metric: 'all' });
  const m = d?.metric || {}; const n = v => Number.isFinite(v) ? v : null;
  const annual = d?.series?.annual || {};
  const series = k => (annual[k] || []).filter(x => x && Number.isFinite(x.v)).slice(0, 6).reverse().map(x => ({ period: x.period, v: x.v }));
  return {
    pe: n(m.peTTM ?? m.peBasicExclExtraTTM ?? m.peExclExtraTTM), eps: n(m.epsTTM ?? m.epsBasicExclExtraItemsTTM),
    div: n(m.dividendYieldIndicatedAnnual ?? m.currentDividendYieldTTM), beta: n(m.beta),
    hi52: n(m['52WeekHigh']), lo52: n(m['52WeekLow']), ret52: n(m['52WeekPriceReturnDaily']),
    revGrowth: n(m.revenueGrowthTTMYoy), epsGrowth: n(m.epsGrowthTTMYoy), margin: n(m.netProfitMarginTTM),
    roe: n(m.roeTTM), pb: n(m.pbQuarterly ?? m.pbAnnual), debtEq: n(m['totalDebt/totalEquityQuarterly']),
    mcap: n(m.marketCapitalization), epsSeries: series('eps'), salesPerShare: series('salesPerShare'),
  };
}
const ymd = d => d.toISOString().slice(0, 10);
export async function stockNews(sym){
  const a = known(sym); const fs = a ? a.fh : sym; if (!fs) return [];
  const to = new Date(), from = new Date(Date.now() - 10 * 864e5);
  const d = await cachedFH('fh.n.' + fs, 30 * 60e3, '/company-news', { symbol: fs, from: ymd(from), to: ymd(to) });
  return cleanNews(d).slice(0, 8);
}
export async function marketNews(){
  const d = await cachedFH('fh.mn', 30 * 60e3, '/news', { category: 'general' });
  return cleanNews(d).slice(0, 8);
}
function cleanNews(d){
  return (Array.isArray(d) ? d : []).filter(n => n && n.headline && /^https:\/\//.test(n.url || ''))
    .map(n => ({ h: String(n.headline).slice(0, 220), src: String(n.source || '').slice(0, 60), url: n.url, t: (n.datetime || 0) * 1000 }));
}
export async function stockSearch(q){
  const d = await cachedFH('fh.s.' + q.toLowerCase(), 864e5, '/search', { q, exchange: 'US' });
  return (d?.result || []).filter(r => r.symbol && !r.symbol.includes(':') && /^[A-Z0-9.\-]{1,10}$/.test(r.symbol))
    .slice(0, 10).map(r => ({ id: r.symbol, n: titleCase(r.description || r.symbol), type: r.type === 'ETP' ? 'etf' : 'stock' }));
}
const titleCase = s => String(s).toLowerCase().replace(/\b([a-z])/g, m => m.toUpperCase()).replace(/\b(Inc|Corp|Co|Ltd|Plc|Sa|Ag|Nv|Adr|Etf)\b/g, m => m.toUpperCase() === 'ETF' || m === 'Adr' ? m.toUpperCase() : m);

/* Live trades over Finnhub's websocket (free plan: up to 50 symbols at once). */
let ws = null, wsOpen = false, wsRetry = 0, wsTimer = 0;
const wanted = new Map(); const subbed = new Set();
function wsSync(){
  if (!hasKey()) return;
  const want = [...wanted.keys()].slice(-50);
  if (!want.length) { if (ws && !wsTimer) wsTimer = setTimeout(() => { if (!wanted.size && ws) { ws.close(); ws = null; } wsTimer = 0; }, 30e3); return; }
  if (!ws) return wsConnect();
  if (!wsOpen) return;
  for (const s of [...subbed]) if (!want.includes(s)) { ws.send(JSON.stringify({ type: 'unsubscribe', symbol: s })); subbed.delete(s); }
  for (const s of want) if (!subbed.has(s)) { ws.send(JSON.stringify({ type: 'subscribe', symbol: s })); subbed.add(s); }
}
function wsConnect(){
  try { ws = new WebSocket('wss://ws.finnhub.io?token=' + encodeURIComponent(store.s.keys.finnhub)); } catch { ws = null; return; }
  ws.onopen = () => { wsOpen = true; wsRetry = 0; subbed.clear(); wsSync(); bus.emit('live', true); };
  ws.onmessage = ev => {
    let m; try { m = JSON.parse(ev.data); } catch { return; }
    if (m.type !== 'trade' || !Array.isArray(m.data)) return;
    const lastBy = {};
    for (const tr of m.data) if (tr && Number.isFinite(tr.p) && tr.p > 0) lastBy[tr.s] = tr;
    for (const [fs, tr] of Object.entries(lastBy)) for (const id of wanted.get(fs) || []) setPrice(id, { p: tr.p, t: tr.t, live: true, src: 'finnhub' });
  };
  ws.onclose = () => {
    wsOpen = false; subbed.clear(); bus.emit('live', false);
    if (wanted.size && hasKey() && !keyState.bad) { const d = Math.min(30e3, 2000 * 2 ** wsRetry++); setTimeout(() => { ws = null; wsSync(); }, d); } else ws = null;
  };
  ws.onerror = () => { try { ws.close(); } catch {} };
}
export function liveStocks(ids){ // ids are Bofao ids; returns a function that stops watching
  if (!hasKey()) return () => {};
  const pairs = ids.filter(id => !isCrypto(id)).map(id => [known(id)?.fh || id, id]).filter(([fs]) => fs);
  for (const [fs, id] of pairs) { if (!wanted.has(fs)) wanted.set(fs, new Set()); wanted.get(fs).add(id); }
  wsSync();
  return () => { for (const [fs, id] of pairs) { wanted.get(fs)?.delete(id); if (!wanted.get(fs)?.size) wanted.delete(fs); } wsSync(); };
}
export const liveConnected = () => wsOpen;
export function resetStockData(){ try { ws?.close(); } catch {} ws = null; wanted.clear(); subbed.clear(); keyState.bad = false; quoteAt.clear(); }

/* ---------- US market hours (regular NYSE schedule) ---------- */
const HOLIDAYS = new Set(['2026-01-01', '2026-01-19', '2026-02-16', '2026-04-03', '2026-05-25', '2026-06-19', '2026-07-03', '2026-09-07', '2026-11-26', '2026-12-25',
  '2027-01-01', '2027-01-18', '2027-02-15', '2027-03-26', '2027-05-31', '2027-06-18', '2027-07-05', '2027-09-06', '2027-11-25', '2027-12-24']);
export function usMarket(now = new Date()){
  const parts = Object.fromEntries(new Intl.DateTimeFormat('en-US', { timeZone: 'America/New_York', weekday: 'short', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).formatToParts(now).map(p => [p.type, p.value]));
  const day = `${parts.year}-${parts.month}-${parts.day}`;
  const mins = (+parts.hour % 24) * 60 + +parts.minute;
  const weekend = parts.weekday === 'Sat' || parts.weekday === 'Sun';
  const holiday = HOLIDAYS.has(day);
  return { open: !weekend && !holiday && mins >= 570 && mins < 960, weekend, holiday, pre: !weekend && !holiday && mins >= 240 && mins < 570 };
}

/* ---------- TradingView widgets (free, real charts for stocks worldwide) ---------- */
export function tvEmbed(el, type, cfg = {}, height){
  if (!el) return;
  el.innerHTML = '';
  const dark = document.documentElement.dataset.theme === 'dark';
  const box = document.createElement('div');
  box.className = 'tradingview-widget-container';
  box.style.cssText = `width:100%;height:${height ? height + 'px' : '100%'}`;
  const inner = document.createElement('div');
  inner.className = 'tradingview-widget-container__widget';
  inner.style.cssText = 'width:100%;height:100%';
  box.append(inner);
  const s = document.createElement('script');
  s.type = 'text/javascript'; s.async = true;
  s.src = `https://s3.tradingview.com/external-embedding/embed-widget-${type}.js`;
  s.textContent = JSON.stringify({ locale: lang.tv, colorTheme: dark ? 'dark' : 'light', theme: dark ? 'dark' : 'light', isTransparent: true, ...cfg });
  box.append(s);
  el.append(box);
  const fail = () => {
    if (el.querySelector('iframe') || el.dataset.failed) return;
    el.dataset.failed = '1';
    const msg = document.createElement('div'); msg.className = 'tv-fail'; msg.setAttribute('role', 'status');
    msg.textContent = t('src.tvFailed'); box.replaceWith(msg);
    bus.emit('tv-failed', el);
  };
  s.onerror = fail;
  setTimeout(fail, 9000);
}
export const tvAttribution = () => 'https://www.tradingview.com/';
