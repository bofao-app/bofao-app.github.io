/* Bofao core: safe HTML, saved data, translations, formatting, routing and dialogs.
   Everything a visitor does is saved only in their own browser (localStorage). */
import { icon } from './icons.js';

export const VERSION = '2.0.0';
export const START_CASH = 10000;          // every practice account starts here
export const MAX_ACCOUNT = 1e9;           // and can never be worth more than this

/* ---------- Safe HTML: every value is escaped unless wrapped in raw() ---------- */
export class Raw { constructor(s){ this.s = String(s); } toString(){ return this.s; } }
export const raw = s => new Raw(s);
const ESC = { '&':'&amp;', '<':'&lt;', '>':'&gt;', '"':'&quot;', "'":'&#39;' };
export const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ESC[c]);
function part(v){
  if (v == null || v === false || v === true) return '';
  if (v instanceof Raw) return v.s;
  if (Array.isArray(v)) return v.map(part).join('');
  return esc(v);
}
export function html(strings, ...vals){
  let out = strings[0];
  for (let i = 0; i < vals.length; i++) out += part(vals[i]) + strings[i + 1];
  return new Raw(out);
}
export const I = (name, cls) => raw(icon(name, cls));
export const $ = (s, r = document) => r.querySelector(s);
export const $$ = (s, r = document) => Array.from(r.querySelectorAll(s));
export function mount(el, content){ if (el) el.innerHTML = part(content); }
export function on(root, type, sel, fn){
  const h = e => { const t = e.target.closest && e.target.closest(sel); if (t && root.contains(t)) fn(e, t); };
  root.addEventListener(type, h);
  return () => root.removeEventListener(type, h);
}

/* ---------- Small utilities ---------- */
export const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
export const sleep = ms => new Promise(r => setTimeout(r, ms));
export const uid = () => Math.random().toString(36).slice(2, 10) + Date.now().toString(36).slice(-4);
export function debounce(fn, ms = 250){ let t; return (...a) => { clearTimeout(t); t = setTimeout(() => fn(...a), ms); }; }
export function dayKey(d = new Date()){
  return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
}
export function daysBetween(a, b){ // 'YYYY-MM-DD' strings
  const p = s => { const [y, m, d] = s.split('-').map(Number); return Date.UTC(y, m - 1, d); };
  return Math.round((p(b) - p(a)) / 864e5);
}
export function hashStr(s){ let h = 2166136261; for (const c of String(s)) { h ^= c.charCodeAt(0); h = Math.imul(h, 16777619); } return h >>> 0; }
export function seeded(seed){ let a = seed >>> 0; return () => { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
export const cleanText = (s, max = 60) => String(s ?? '').replace(/<[^>]*>/g, '').replace(/[<>]/g, '').replace(/\s+/g, ' ').trim().slice(0, max);

/* ---------- Events ---------- */
const subs = {};
export const bus = {
  on(ev, fn){ (subs[ev] ||= new Set()).add(fn); return () => subs[ev].delete(fn); },
  emit(ev, data){ subs[ev]?.forEach(fn => { try { fn(data); } catch (e) { console.error(e); } }); },
};

/* ---------- Saved data ---------- */
const KEY = 'bofao.v2';
function defaults(){
  return {
    v: 2, created: Date.now(),
    profile: { name: '', reasons: [], level: '', interests: [], goal: '', pace: '', onboarded: false },
    prefs: { lang: '', theme: 'auto' },
    keys: { finnhub: '' },
    learn: { done: {}, quiz: {}, checks: {} },
    saved: { lessons: [], events: [], people: [], terms: [] },
    xp: { total: 0, days: {} },
    streak: { count: 0, best: 0, last: '' },
    daily: { date: '', goals: {}, q: null },
    dailyLog: {},
    badges: {},
    watch: { lists: [{ id: 'main', name: '', items: [] }] },
    pf: null,
    ai: { chats: [], used: {} },
    activity: [],
    seen: { assets: [], events: [], people: [] },
  };
}
function merge(d, s){
  if (d === null) return (s && typeof s === 'object') ? s : null;
  if (Array.isArray(d)) return Array.isArray(s) ? s : d;
  if (typeof d !== 'object') return typeof s === typeof d ? s : d;
  if (!s || typeof s !== 'object' || Array.isArray(s)) return d;
  const out = { ...d };
  for (const k of Object.keys(s)) out[k] = k in d ? merge(d[k], s[k]) : s[k];
  return out;
}
const isNum = v => typeof v === 'number' && Number.isFinite(v);
/* Valid onboarding answers. Kept here (not in catalog.js) so saved data can be checked on load. */
export const PROFILE_IDS = {
  reasons: ['investing', 'stocks', 'crypto', 'practice', 'money', 'wealth', 'exploring'],
  level: ['beginner', 'little', 'intermediate', 'advanced'],
  interests: ['stocks', 'crypto', 'bitcoin', 'trading', 'longterm', 'business', 'economics', 'personal'],
  goal: ['basics', 'markets', 'analyze', 'risk', 'practice', 'educated'],
  pace: ['light', 'regular', 'serious'],
};
function sanitize(s){
  const p = s.profile;
  p.name = cleanText(p.name, 40);
  const ok = (k, v) => (PROFILE_IDS[k] || []).includes(v);
  ['reasons', 'interests'].forEach(k => { p[k] = (Array.isArray(p[k]) ? p[k] : []).filter(x => ok(k, x)).slice(0, 12); });
  ['level', 'goal', 'pace'].forEach(k => { if (p[k] != null && !ok(k, p[k])) p[k] = null; });
  s.keys.finnhub = /^[A-Za-z0-9_-]{8,80}$/.test(s.keys.finnhub || '') ? s.keys.finnhub : '';
  if (!isNum(s.xp.total) || s.xp.total < 0) s.xp.total = 0;
  s.watch.lists = (s.watch.lists || []).filter(l => l && Array.isArray(l.items)).slice(0, 10)
    .map(l => ({ id: cleanText(l.id, 20) || uid(), name: cleanText(l.name, 40), items: l.items.filter(x => typeof x === 'string' && x.length < 40).slice(0, 200) }));
  if (!s.watch.lists.length) s.watch.lists = defaults().watch.lists;
  if (s.pf) {
    const f = s.pf;
    if (!isNum(f.cash) || f.cash < 0 || f.cash > MAX_ACCOUNT) s.pf = null;
    else {
      f.pos = f.pos && typeof f.pos === 'object' ? f.pos : {};
      for (const [k, v] of Object.entries(f.pos)) if (!v || !isNum(v.q) || v.q <= 0 || !isNum(v.cost) || v.cost < 0) delete f.pos[k];
      f.trades = Array.isArray(f.trades) ? f.trades.slice(-1000) : [];
      f.hist = Array.isArray(f.hist) ? f.hist.filter(h => h && isNum(h.t) && isNum(h.v)).slice(-1500) : [];
    }
  }
  s.activity = (s.activity || []).slice(-60);
  s.ai.chats = (s.ai.chats || []).slice(-30);
  return s;
}
function migrateV1(){
  const s = defaults();
  try {
    const old = JSON.parse(localStorage.getItem('bofao.watch') || '[]');
    const map = { brk: 'BRK.B', 'brk.b': 'BRK.B', goog: 'GOOGL' };
    if (Array.isArray(old)) s.watch.lists[0].items = old.filter(x => typeof x === 'string').map(x => map[x.toLowerCase()] || x.toUpperCase()).slice(0, 100);
  } catch {}
  return s;
}
export const store = {
  s: null,
  load(){
    let raw0 = null;
    try { raw0 = JSON.parse(localStorage.getItem(KEY) || 'null'); } catch {}
    this.s = raw0 && raw0.v === 2 ? sanitize(merge(defaults(), raw0)) : migrateV1();
    return this.s;
  },
  save(){
    try { localStorage.setItem(KEY, JSON.stringify(this.s)); }
    catch (e) { console.warn('Bofao could not save to this browser:', e); }
    bus.emit('store');
  },
  exportData(){ return JSON.stringify({ ...this.s, keys: { finnhub: '' } }, null, 2); },
  importData(text){
    const d = JSON.parse(text);
    if (!d || d.v !== 2) throw new Error('not-bofao');
    const keep = this.s.keys;
    this.s = sanitize(merge(defaults(), d));
    this.s.keys = keep;
    this.save();
  },
  resetAll(){ const lang = this.s.prefs.lang, theme = this.s.prefs.theme; this.s = defaults(); this.s.prefs = { lang, theme }; this.save(); },
};
window.addEventListener('storage', e => { if (e.key === KEY) { store.load(); bus.emit('store'); bus.emit('external-change'); } });

/* ---------- Translations ---------- */
/* Arabic (ar, right-to-left) and Hindi (hi) are ready in the code; add them back here once i18n/ar.json and i18n/hi.json exist:
   { code: 'ar', name: 'العربية', loc: 'ar-u-nu-latn', tv: 'ar_AE', rtl: true }, { code: 'hi', name: 'हिन्दी', loc: 'hi-IN', tv: 'in' } */
export const LANGS = [
  { code: 'en', name: 'English', loc: 'en-US', tv: 'en' },
  { code: 'es', name: 'Español', loc: 'es-419', tv: 'es' },
  { code: 'fr', name: 'Français', loc: 'fr-FR', tv: 'fr' },
  { code: 'de', name: 'Deutsch', loc: 'de-DE', tv: 'de_DE' },
  { code: 'pt', name: 'Português', loc: 'pt-BR', tv: 'br' },
  { code: 'zh', name: '中文', loc: 'zh-CN', tv: 'zh_CN' },
  { code: 'ja', name: '日本語', loc: 'ja-JP', tv: 'ja' },
  { code: 'ko', name: '한국어', loc: 'ko-KR', tv: 'kr' },
];
let L = LANGS[0], dict = {}, base = {};
export const lang = { get code(){ return L.code; }, get loc(){ return L.loc; }, get tv(){ return L.tv; }, get rtl(){ return !!L.rtl; }, get name(){ return L.name; } };
export async function getJSON(url){
  const r = await fetch(url + (url.includes('?') ? '&' : '?') + 'v=' + VERSION);
  if (!r.ok) throw new Error(r.status + ' ' + url);
  return r.json();
}
export function detectLang(){
  for (const l of (navigator.languages || [navigator.language || 'en'])) {
    const c = String(l).toLowerCase().slice(0, 2);
    if (LANGS.some(x => x.code === c)) return c;
  }
  return 'en';
}
const SCRIPT_FONTS = { ar: 'Noto+Sans+Arabic:wght@400;500;600;700', hi: 'Noto+Sans+Devanagari:wght@400;500;600;700' };
export async function setLang(code){
  const next = LANGS.find(l => l.code === code) || LANGS[0];
  if (!Object.keys(base).length) base = await getJSON('i18n/en.json');
  dict = next.code === 'en' ? base : await getJSON(`i18n/${next.code}.json`).catch(() => ({}));
  L = next;
  const h = document.documentElement;
  h.lang = L.code; h.dir = L.rtl ? 'rtl' : 'ltr';
  if (SCRIPT_FONTS[L.code] && !document.getElementById('font-' + L.code)) {
    const link = Object.assign(document.createElement('link'), { id: 'font-' + L.code, rel: 'stylesheet', href: `https://fonts.googleapis.com/css2?family=${SCRIPT_FONTS[L.code]}&display=swap` });
    document.head.append(link);
  }
  contentCache.clear(); nfCache.clear();
  bus.emit('lang', L.code);
}
export function t(key, vars){
  let s = dict[key] ?? base[key] ?? key;
  if (vars) s = s.replace(/\{(\w+)\}/g, (m, k) => vars[k] != null ? vars[k] : m);
  return s;
}
export function tp(key, n, vars){
  const rule = new Intl.PluralRules(L.loc).select(n);
  const k = [`${key}.${rule}`, `${key}.other`].find(x => dict[x] != null) || [`${key}.${rule}`, `${key}.other`].find(x => base[x] != null) || key;
  return t(k, { n: fmt.num(n), ...vars });
}

/* Educational content: English is complete; other languages override item by item. */
const contentCache = new Map();
export function content(name){
  const k = L.code + ':' + name;
  if (!contentCache.has(k)) contentCache.set(k, (async () => {
    const en = await getJSON(`content/en/${name}.json`);
    if (L.code === 'en') return { data: en, tr: () => true, full: true };
    let loc = null;
    try { loc = await getJSON(`content/${L.code}/${name}.json`); } catch {}
    if (!loc) return { data: en, tr: () => false, full: false };
    const merged = mergeContent(en, loc);
    return { data: merged, tr: id => !!(loc.items ? loc.items[id] : loc[id]), full: false };
  })().catch(e => { contentCache.delete(k); throw e; }));
  return contentCache.get(k);
}
function mergeContent(en, loc){
  if (en.items && loc.items) return { ...en, ...loc, items: Object.fromEntries(Object.entries(en.items).map(([id, v]) => [id, loc.items[id] ? { ...v, ...loc.items[id] } : v])) };
  return { ...en, ...loc };
}

/* ---------- Formatting (follows the chosen language) ---------- */
const nfCache = new Map();
function NF(o){ const k = L.loc + JSON.stringify(o); if (!nfCache.has(k)) nfCache.set(k, new Intl.NumberFormat(L.loc, o)); return nfCache.get(k); }
const ok = v => typeof v === 'number' && Number.isFinite(v);
export const fmt = {
  num: (v, d = 0) => ok(v) ? NF({ minimumFractionDigits: d, maximumFractionDigits: d }).format(v) : '—',
  money(v, o = {}){
    if (!ok(v)) return '—';
    const a = Math.abs(v); const d = o.d ?? (a !== 0 && a < 0.01 ? 6 : a !== 0 && a < 1 ? 4 : 2);
    return NF({ style: 'currency', currency: o.cur || 'USD', minimumFractionDigits: Math.min(2, d), maximumFractionDigits: d, signDisplay: o.sign ? 'exceptZero' : 'auto' }).format(v);
  },
  pct: (v, d = 2) => ok(v) ? NF({ style: 'percent', minimumFractionDigits: d, maximumFractionDigits: d, signDisplay: 'exceptZero' }).format(v / 100) : '—',
  pctPlain: (v, d = 1) => ok(v) ? NF({ style: 'percent', minimumFractionDigits: d, maximumFractionDigits: d }).format(v / 100) : '—',
  compact: (v, money = true) => ok(v) ? NF({ notation: 'compact', maximumFractionDigits: 2, ...(money ? { style: 'currency', currency: 'USD' } : {}) }).format(v) : '—',
  qty: v => ok(v) ? NF({ maximumFractionDigits: v >= 1000 ? 2 : v >= 1 ? 4 : 8 }).format(v) : '—',
  date(d, o = { dateStyle: 'medium' }){ try { return new Intl.DateTimeFormat(L.loc, o).format(new Date(d)); } catch { return ''; } },
  time: d => fmt.date(d, { timeStyle: 'short' }),
  dateTime: d => fmt.date(d, { dateStyle: 'medium', timeStyle: 'short' }),
  rel(ms){
    const s = (ms - Date.now()) / 1000, a = Math.abs(s);
    const r = new Intl.RelativeTimeFormat(L.loc, { numeric: 'auto' });
    if (a < 45) return r.format(0, 'second');
    if (a < 3600) return r.format(Math.round(s / 60), 'minute');
    if (a < 86400) return r.format(Math.round(s / 3600), 'hour');
    return r.format(Math.round(s / 86400), 'day');
  },
  year: y => y < 0 ? t('time.bc', { y: Math.abs(y) }) : String(y),
  region(cc){ try { return new Intl.DisplayNames([L.loc.split('-u-')[0]], { type: 'region' }).of(cc); } catch { return cc; } },
};

/* ---------- Theme ---------- */
const darkMQ = window.matchMedia('(prefers-color-scheme: dark)');
export function applyTheme(){
  const p = store.s?.prefs.theme || 'auto';
  const dark = p === 'dark' || (p === 'auto' && darkMQ.matches);
  const next = dark ? 'dark' : 'light';
  if (document.documentElement.dataset.theme !== next) { document.documentElement.dataset.theme = next; bus.emit('theme', next); }
  document.querySelector('meta[name=theme-color]')?.setAttribute('content', dark ? '#09111E' : '#F1F3F6');
}
darkMQ.addEventListener?.('change', applyTheme);

/* ---------- Asset monograms (no logos: these are neutral, made-up marks) ---------- */
const MC = ['#33415C', '#1F5E59', '#5A3B6D', '#7A4A1E', '#2A5985', '#6B2D3A', '#3C5A2A', '#4A4A6A', '#7A5915', '#245B72', '#5C4A3A', '#2F4F4F'];
export const monoColor = s => MC[hashStr(s) % MC.length];
export function monoText(sym, name){
  const s = String(sym || '').replace(/^c:/, '').replace(/\..*$/, '');
  if (!s || /^\d/.test(s)) return String(name || '?').split(/\s+/).filter(Boolean).slice(0, 2).map(w => w[0]).join('').toUpperCase();
  return s.slice(0, 4).toUpperCase();
}
export const mono = (sym, name, cls = '') => { const tx = monoText(sym, name); return html`<span class="mono ${cls} ${tx.length >= 4 ? 'm4' : ''}" style="--mc:${monoColor(sym)}" aria-hidden="true">${tx}</span>`; };
export const initials = name => String(name).replace(/\(.*?\)/g, '').split(/\s+/).filter(w => /^[A-Za-zÀ-ÿ]/.test(w)).slice(0, 2).map(w => w[0]).join('').toUpperCase() || '·';

/* ---------- Change badges ---------- */
export function chg(pct, cls = ''){
  if (!ok(pct)) return html`<span class="chg flat ${cls}">—</span>`;
  const d = pct > 0 ? 'up' : pct < 0 ? 'down' : 'flat';
  return html`<span class="chg ${d} ${cls}">${fmt.pct(pct)}</span>`;
}

/* ---------- Routing ---------- */
const routes = [];
export function route(pattern, load, opts = {}){
  const keys = [];
  const re = new RegExp('^' + pattern.split('/').map(p => p.startsWith(':') ? (keys.push(p.slice(1)), '([^/]+)') : p.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).join('/') + '$');
  routes.push({ re, keys, load, opts, pattern });
}
export function parseHash(){
  const h = location.hash.replace(/^#\/?/, '');
  const [path, qs] = h.split('?');
  return { path: (path || '').replace(/\/+$/, ''), query: new URLSearchParams(qs || '') };
}
export function matchRoute(path){
  for (const r of routes) {
    const m = r.re.exec(path);
    if (m) { const params = {}; r.keys.forEach((k, i) => { try { params[k] = decodeURIComponent(m[i + 1]); } catch { params[k] = m[i + 1]; } }); return { r, params }; }
  }
  return null;
}
export function go(path){ const h = '#/' + String(path).replace(/^#?\/?/, ''); if (location.hash === h) bus.emit('rerender'); else location.hash = h; }
export const href = path => '#/' + path;

/* ---------- Toasts and dialogs ---------- */
export function toast(msg, o = {}){
  let box = $('.toasts');
  if (!box) { box = Object.assign(document.createElement('div'), { className: 'toasts' }); box.setAttribute('role', 'status'); box.setAttribute('aria-live', 'polite'); document.body.append(box); }
  const el = document.createElement('div');
  el.className = 'toast' + (o.xp ? ' xp' : '');
  mount(el, html`${I(o.icon || 'check')}<span>${msg}</span>`);
  box.append(el);
  setTimeout(() => { el.style.transition = 'opacity .3s'; el.style.opacity = '0'; setTimeout(() => el.remove(), 320); }, o.ms || 2800);
}
export function modal({ title, body, actions = [], wide = false, cls = '', onClose, onOpen }){
  const prev = document.activeElement;
  const ov = document.createElement('div');
  ov.className = 'overlay';
  mount(ov, html`<div class="modal ${wide ? 'wide' : ''} ${cls}" role="dialog" aria-modal="true" aria-labelledby="modal-title">
    ${title != null ? html`<div class="modal-h"><h2 class="t-h2" id="modal-title">${title}</h2><button class="icon-btn" data-close aria-label="${t('common.close')}">${I('x')}</button></div>` : ''}
    <div class="modal-b">${body}</div>
    ${actions.length ? html`<div class="modal-f">${actions.map((a, i) => html`<button class="btn ${a.cls || 'btn-secondary'}" data-i="${i}">${a.label}</button>`)}</div>` : ''}
  </div>`);
  document.body.append(ov);
  document.body.style.overflow = 'hidden';
  let done = false;
  const close = v => {
    if (done) return; done = true;
    ov.remove(); if (!$('.overlay')) document.body.style.overflow = '';
    try { prev?.focus?.(); } catch {}
    onClose?.(v);
  };
  ov.addEventListener('mousedown', e => { if (e.target === ov) close(); });
  ov.addEventListener('click', e => {
    if (e.target.closest('[data-close]')) return close();
    const b = e.target.closest('[data-i]');
    if (b && b.closest('.modal-f')) { const a = actions[+b.dataset.i]; if (a.onClick?.(ov) !== false) close(a.value); }
  });
  ov.addEventListener('keydown', e => {
    if (e.key === 'Escape') { e.stopPropagation(); close(); }
    if (e.key === 'Tab') {
      const f = $$('button,a[href],input,select,textarea,[tabindex]:not([tabindex="-1"])', ov).filter(x => !x.disabled && x.offsetParent !== null);
      if (!f.length) return;
      if (e.shiftKey && document.activeElement === f[0]) { e.preventDefault(); f[f.length - 1].focus(); }
      else if (!e.shiftKey && document.activeElement === f[f.length - 1]) { e.preventDefault(); f[0].focus(); }
    }
  });
  onOpen?.(ov, close);
  setTimeout(() => { const a = ov.querySelector('[autofocus]') || ov.querySelector('.modal-b input, .modal-b button, .modal-f .btn-primary') || ov.querySelector('[data-close]'); a?.focus(); }, 40);
  return { el: ov, close };
}
export function confirmBox(title, text, okLabel, danger = false){
  return new Promise(res => modal({
    title, body: html`<p class="muted">${text}</p>`,
    actions: [{ label: t('common.cancel'), value: false }, { label: okLabel, cls: danger ? 'btn-danger' : 'btn-primary', value: true }],
    onClose: v => res(v === true),
  }));
}
export async function copyText(text){
  try { await navigator.clipboard.writeText(text); return true; }
  catch {
    const ta = Object.assign(document.createElement('textarea'), { value: text }); ta.style.position = 'fixed'; ta.style.opacity = '0';
    document.body.append(ta); ta.select(); let okc = false; try { okc = document.execCommand('copy'); } catch {} ta.remove(); return okc;
  }
}
export function skel(lines = 3, h = 14){ return html`<div class="stack" style="gap:10px">${Array.from({ length: lines }, (_, i) => html`<div class="skel" style="height:${h}px;width:${[100, 86, 64, 92, 72][i % 5]}%"></div>`)}</div>`; }
export function empty({ icon: ic = 'info', title, text, action }){
  return html`<div class="empty"><div class="em-ico">${I(ic)}</div><div class="t-h3">${title}</div>${text ? html`<p>${text}</p>` : ''}${action || ''}</div>`;
}
