/* Bofao app shell: navigation, search, language, theme and page routing. */
import { store, bus, t, tp, html, raw, I, $, $$, mount, on, route, parseHash, matchRoute, go, setLang, detectLang, LANGS, lang, modal, toast, fmt, initials, mono, debounce, content, applyTheme, VERSION } from './core.js';
import { brandMark } from './icons.js';
import * as market from './market.js';
import * as game from './game.js';
import * as pf from './portfolio.js';
import * as ai from './ai.js';
import { PATHS } from './catalog.js';

const NAV = [
  { id: 'home', path: '', icon: 'home' },
  { id: 'markets', path: 'markets', icon: 'markets' },
  { id: 'practice', path: 'practice', icon: 'wallet' },
  { id: 'learn', path: 'learn', icon: 'learn' },
  { id: 'history', path: 'history', icon: 'history' },
  { id: 'people', path: 'people', icon: 'people' },
  { id: 'ai', path: 'ai', icon: 'ai' },
];
const NAV2 = [
  { id: 'saved', path: 'saved', icon: 'bookmark' },
  { id: 'progress', path: 'progress', icon: 'medal' },
  { id: 'settings', path: 'settings', icon: 'settings' },
];
const TABS = ['home', 'markets', 'practice', 'learn'];

/* ---------- Routes ---------- */
const V = name => () => import(`./views/${name}.js?v=${VERSION}`);
route('', V('dashboard'), { nav: 'home' });
route('welcome', V('landing'), { bare: true });
route('start', V('onboarding'), { bare: true });
route('markets', V('markets'), { nav: 'markets' });
route('markets/:tab', V('markets'), { nav: 'markets' });
route('asset/:id', V('asset'), { nav: 'markets' });
route('practice', V('practice'), { nav: 'practice' });
route('learn', V('learn'), { nav: 'learn' });
route('lesson/:id', V('lesson'), { nav: 'learn' });
route('glossary', V('glossary'), { nav: 'learn' });
route('quiz', V('quiz'), { nav: 'learn' });
route('history', V('history'), { nav: 'history' });
route('history/:id', V('history'), { nav: 'history' });
route('people', V('people'), { nav: 'people' });
route('people/:id', V('person'), { nav: 'people' });
route('ai', V('assistant'), { nav: 'ai', noFab: true });
route('ai/:id', V('assistant'), { nav: 'ai', noFab: true });
route('saved', V('saved'), { nav: 'saved' });
route('progress', V('progress'), { nav: 'progress' });
route('settings', V('settings'), { nav: 'settings' });
route('legal', V('legal'), { nav: 'settings' });

/* ---------- Shell ---------- */
let shellFor = null; // 'bare' | 'app'
function navItem(n, cur){ return html`<a href="#/${n.path}" ${cur === n.id ? raw('aria-current="page"') : ''} title="${t('nav.' + n.id)}">${I(n.icon)}<span>${t('nav.' + n.id)}</span></a>`; }
function renderShell(navId){
  const app = $('#app');
  mount(app, html`<div class="app">
    <aside class="sidebar" aria-label="${t('nav.main')}">
      <a class="brand" href="#/">${raw(brandMark())}<span>Bofao</span></a>
      <nav class="nav">${NAV.map(n => navItem(n, navId))}</nav>
      <div class="nav-sep"></div>
      <nav class="nav">${NAV2.map(n => navItem(n, navId))}</nav>
      <a class="side-foot" href="#/practice" id="side-acct"></a>
    </aside>
    <div class="main">
      <header class="topbar">
        <a class="brand" href="#/" aria-label="Bofao">${raw(brandMark(28))}<span>Bofao</span></a>
        <button class="search-trigger" data-act="search" aria-label="${t('search.open')}">${I('search')}<span class="lbl">${t('search.placeholder')}</span><kbd>/</kbd></button>
        <div class="top-actions">
          <a class="pill-stat streak" href="#/progress" id="top-streak"></a>
          <a class="pill-stat xp" href="#/progress" id="top-xp"></a>
          <button class="icon-btn hide-sm" data-act="lang" aria-label="${t('settings.language')}" title="${t('settings.language')}">${I('globe')}</button>
          <button class="icon-btn" data-act="theme" aria-label="${t('settings.theme')}" title="${t('settings.theme')}" id="theme-btn"></button>
          <a class="avatar" href="#/settings" id="top-avatar" aria-label="${t('nav.settings')}"></a>
        </div>
      </header>
      <main id="view" class="view" tabindex="-1"></main>
    </div>
    <nav class="tabbar" aria-label="${t('nav.main')}">
      ${TABS.map(id => NAV.find(n => n.id === id)).map(n => html`<a href="#/${n.path}" data-tab="${n.id}">${I(n.icon)}<span>${t('nav.' + n.id)}</span></a>`)}
      <button data-act="more">${I('menu')}<span>${t('nav.more')}</span></button>
    </nav>
    <button class="fab" data-act="ask" id="fab">${I('ai')}<span class="fab-lbl">${t('ai.ask')}</span></button>
  </div>`);
  shellFor = 'app';
  updateChrome(navId);
}
function updateChrome(navId){
  if (shellFor !== 'app') return;
  $$('.sidebar .nav a').forEach(a => { const id = (NAV.concat(NAV2)).find(n => '#/' + n.path === a.getAttribute('href'))?.id; if (id === navId) a.setAttribute('aria-current', 'page'); else a.removeAttribute('aria-current'); });
  $$('.tabbar [data-tab]').forEach(a => { if (a.dataset.tab === navId) a.setAttribute('aria-current', 'page'); else a.removeAttribute('aria-current'); });
  const more = $('.tabbar [data-act=more]'); if (more) { if (!TABS.includes(navId)) more.setAttribute('aria-current', 'page'); else more.removeAttribute('aria-current'); }
  updateStats();
}
const updateStats = () => {
  if (shellFor !== 'app') return;
  const s = store.s; const st = game.streak(); const lv = game.level();
  mount($('#top-streak'), html`${I('flame')}<span class="tnum">${st}</span><span class="sr">${tp('streak.days', st)}</span>`);
  $('#top-streak')?.setAttribute('title', tp('streak.days', st));
  mount($('#top-xp'), html`${I('star')}<span>${t('level.short', { n: lv.n })}</span>`);
  $('#top-xp')?.setAttribute('title', t('xp.total', { n: fmt.num(s.xp.total) }));
  mount($('#top-avatar'), s.profile.name ? initials(s.profile.name) : I('user', 'sm'));
  mount($('#theme-btn'), I(document.documentElement.dataset.theme === 'dark' ? 'sun' : 'moon'));
  const side = $('#side-acct');
  if (side) {
    if (pf.hasAccount()) {
      const v = pf.value();
      mount(side, html`<div class="lbl">${t('practice.account')}</div><div class="money tnum">${fmt.money(v.total)}</div><div class="row-flex" style="gap:6px;font-size:.8rem">${raw(changeTxt(v.pct))}<span class="faint">${t('practice.sinceStart')}</span></div><div class="virt">${I('lock', 'sm')}${t('practice.virtual')}</div>`);
    } else mount(side, html`<div class="lbl">${t('practice.account')}</div><div class="money">${fmt.money(10000)}</div><div class="virt">${I('lock', 'sm')}${t('practice.virtualReady')}</div>`);
  }
};
const changeTxt = pct => `<span class="chg ${pct > 0 ? 'up' : pct < 0 ? 'down' : 'flat'}">${fmt.pct(pct)}</span>`;
const updateStatsSoon = debounce(updateStats, 300);
bus.on('store', updateStatsSoon);
bus.on('prices', updateStatsSoon);
bus.on('theme', updateStatsSoon);

/* ---------- Router ---------- */
let navToken = 0, current = null;
async function navigate(){
  const token = ++navToken;
  let { path, query } = parseHash();
  // Old Bofao links keep working
  const legacy = location.hash.match(/^#(stock|greats|picks)-([\w.-]+)$/i);
  if (legacy) { const [, k, v] = legacy; return go(k === 'stock' ? 'asset/' + v.toUpperCase() : k === 'greats' ? 'people/' + ({ druck: 'druckenmiller' }[v.toLowerCase()] || v.toLowerCase()) : 'learn'); }
  if (path === '' && !store.s.profile.onboarded) return go('welcome');
  let m = matchRoute(path);
  if (!m) m = matchRoute('');
  if (current) { current.cleanup.forEach(f => { try { f(); } catch {} }); current = null; }
  bus.emit('route', path);
  ai.setPageContext(null);
  const bare = !!m.r.opts.bare;
  if (bare) { mount($('#app'), html`<div id="view"></div>`); shellFor = 'bare'; }
  else if (shellFor !== 'app') renderShell(m.r.opts.nav);
  else updateChrome(m.r.opts.nav);
  const el = $('#view');
  el.className = bare ? '' : 'view';
  $('#fab')?.toggleAttribute('hidden', !!m.r.opts.noFab);
  const ctx = {
    el, params: m.params, query, cleanup: [],
    title(s){ document.title = s ? `${s} | Bofao` : 'Bofao'; },
    on(ev, fn){ ctx.cleanup.push(bus.on(ev, fn)); },
    add(fn){ ctx.cleanup.push(fn); },
    setAI(c){ ai.setPageContext(c); },
    live: () => token === navToken,
  };
  current = ctx;
  ctx.title(t('nav.' + (m.r.opts.nav || 'home')));
  try {
    const mod = await m.r.load();
    if (token !== navToken) return;
    const ret = await mod.default(ctx);
    if (typeof ret === 'function') ctx.cleanup.push(ret);
  } catch (e) {
    console.error(e);
    if (token !== navToken) return;
    mount(el, html`<div class="empty" style="padding-top:60px"><div class="em-ico">${I('alert')}</div><div class="t-h3">${t('err.pageTitle')}</div><p>${t('err.pageText')}</p><button class="btn btn-primary" onclick="location.reload()">${t('err.reload')}</button></div>`);
  }
  if (!query.get('s')) window.scrollTo(0, 0);
  hideBoot();
}
window.addEventListener('hashchange', navigate);
bus.on('rerender', navigate);

/* ---------- Global actions ---------- */
document.addEventListener('click', e => {
  const a = e.target.closest('[data-act]'); if (!a) return;
  const act = a.dataset.act;
  if (act === 'search') openSearch();
  else if (act === 'lang') openLang();
  else if (act === 'theme') { store.s.prefs.theme = document.documentElement.dataset.theme === 'dark' ? 'light' : 'dark'; store.save(); applyTheme(); }
  else if (act === 'ask') ai.openDrawer();
  else if (act === 'more') openMore();
});
document.addEventListener('keydown', e => {
  const typing = /input|textarea|select/i.test(document.activeElement?.tagName || '') || document.activeElement?.isContentEditable;
  if ((e.key === 'k' && (e.metaKey || e.ctrlKey)) || (e.key === '/' && !typing)) { e.preventDefault(); openSearch(); }
});
bus.on('key-bad', () => toast(t('connect.keyBad'), { icon: 'alert', ms: 5000 }));

export function openLang(){
  const m = modal({
    title: t('settings.language'),
    body: html`<div class="rows">${LANGS.map(l => html`<button class="rowi" data-lang="${l.code}" ${l.code === lang.code ? raw('aria-current="true"') : ''}><span class="grow"><span class="title" lang="${l.code}">${l.name}</span></span>${l.code === lang.code ? I('check') : ''}</button>`)}</div>`,
  });
  m.el.addEventListener('click', async e => {
    const b = e.target.closest('[data-lang]'); if (!b) return;
    m.close();
    store.s.prefs.lang = b.dataset.lang; store.save();
    await setLang(b.dataset.lang);
  });
}
function openMore(){
  const items = [...NAV.filter(n => !TABS.includes(n.id)), ...NAV2];
  const m = modal({ title: t('nav.more'), body: html`<div class="rows">${items.map(n => html`<a class="rowi" href="#/${n.path}">${I(n.icon)}<span class="grow title">${t('nav.' + n.id)}</span>${I('chevR', 'flip sm')}</a>`)}<button class="rowi" data-act="lang">${I('globe')}<span class="grow title">${t('settings.language')}</span><span class="muted t-small">${lang.name}</span></button></div>` });
  m.el.addEventListener('click', e => { if (e.target.closest('a,[data-act]')) m.close(); });
}

/* ---------- Search everything ---------- */
const norm = s => String(s || '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '');
async function searchIndex(){
  const [u, lessons, people, hist, gloss] = await Promise.all([
    market.universe().catch(() => ({ stocks: [], etfs: [] })),
    content('lessons').catch(() => null), content('people').catch(() => null), content('history').catch(() => null), content('glossary').catch(() => null),
  ]);
  const items = [];
  NAV.concat(NAV2).forEach(n => items.push({ g: 'pages', label: t('nav.' + n.id), href: '#/' + n.path, icon: n.icon, key: norm(t('nav.' + n.id)) }));
  u.stocks.concat(u.etfs).forEach(s => items.push({ g: 'assets', label: s.n, sub: (s.fh || s.id) + (s.cc ? ' · ' + fmt.region(s.cc) : ''), href: '#/asset/' + encodeURIComponent(s.id), mono: [s.id, s.n], key: norm(s.n + ' ' + s.id + ' ' + (s.fh || '') + ' ' + (s.tv || '')), sym: norm(s.fh || s.id) }));
  (market.cryptoCached() || []).forEach(c => items.push({ g: 'crypto', label: c.n, sub: c.sym, href: '#/asset/' + encodeURIComponent(c.id), mono: [c.sym, c.n, 'crypto'], key: norm(c.n + ' ' + c.sym), sym: norm(c.sym) }));
  if (lessons) Object.entries(lessons.data.items).forEach(([id, l]) => items.push({ g: 'lessons', label: l.title, sub: t('path.' + (PATHS.find(p => p.lessons.includes(id))?.id || 'investing')), href: '#/lesson/' + id, icon: 'learn', key: norm(l.title + ' ' + (l.summary || '')) }));
  if (people) Object.entries(people.data.items).forEach(([id, p]) => items.push({ g: 'people', label: p.name, sub: p.tagline, href: '#/people/' + id, icon: 'user', key: norm(p.name + ' ' + (p.tagline || '')) }));
  if (hist) Object.entries(hist.data.items).forEach(([id, ev]) => items.push({ g: 'history', label: ev.title, sub: ev.date, href: '#/history/' + id, icon: 'history', key: norm(ev.title + ' ' + ev.date) }));
  if (gloss) Object.entries(gloss.data.items).forEach(([id, g]) => items.push({ g: 'glossary', label: g.term, sub: g.def.slice(0, 80), href: '#/glossary?q=' + encodeURIComponent(g.term), icon: 'bookmark', key: norm(g.term) }));
  return items;
}
function openSearch(){
  let items = null, sel = 0, flat = [];
  const m = modal({ title: null, cls: 'palette', body: html`<div class="pal-in">${I('search')}<label class="sr" for="pal-q">${t('search.placeholder')}</label><input id="pal-q" autocomplete="off" placeholder="${t('search.placeholder')}" autofocus><kbd class="faint t-xs">Esc</kbd></div><div class="pal-res" role="listbox"></div>` });
  const input = $('#pal-q', m.el), res = $('.pal-res', m.el);
  const groups = ['pages', 'assets', 'crypto', 'lessons', 'people', 'history', 'glossary', 'live'];
  let liveResults = [];
  const draw = () => {
    const q = norm(input.value.trim());
    let found = [];
    if (items) {
      if (!q) found = items.filter(i => i.g === 'pages').concat(items.filter(i => i.g === 'assets').slice(0, 6));
      else {
        const scored = items.map(i => { let sc = 0; if (i.sym && i.sym === q) sc = 100; else if (i.sym && i.sym.startsWith(q)) sc = 60; else if (i.key.startsWith(q)) sc = 50; else if (i.key.includes(' ' + q)) sc = 35; else if (i.key.includes(q)) sc = 20; return [sc, i]; }).filter(x => x[0] > 0).sort((a, b) => b[0] - a[0]);
        const per = {}; found = scored.map(x => x[1]).filter(i => (per[i.g] = (per[i.g] || 0) + 1) <= 5);
      }
    }
    found = found.concat(liveResults.filter(l => !found.some(f => f.href === l.href)));
    flat = groups.flatMap(g => found.filter(f => f.g === g));
    sel = Math.min(sel, Math.max(0, flat.length - 1));
    let i = -1;
    mount(res, !items ? html`<div style="padding:12px">${raw('<div class="skel" style="height:14px;width:60%"></div>')}</div>` : flat.length ? groups.filter(g => flat.some(f => f.g === g)).map(g => html`<div class="pal-group">${t('search.g.' + g)}</div>${flat.filter(f => f.g === g).map(f => { i++; return html`<a class="pal-item" role="option" href="${f.href}" ${i === sel ? raw('aria-selected="true"') : ''}>${f.mono ? mono(f.mono[0], f.mono[1], f.mono[2] || '') : html`<span class="mono" style="--mc:transparent;color:var(--text-2);border:1px solid var(--line)">${I(f.icon)}</span>`}<span class="grow" style="min-width:0"><span class="title" style="display:block">${f.label}</span>${f.sub ? html`<span class="sub">${f.sub}</span>` : ''}</span></a>`; })}`) : html`<div class="empty" style="padding:24px"><p>${t('search.none')}</p></div>`);
  };
  const live = debounce(async () => {
    const q = input.value.trim(); liveResults = [];
    if (q.length < 2) return draw();
    const out = [];
    if (market.hasKey()) { try { (await market.stockSearch(q)).forEach(r => out.push({ g: 'live', label: r.n, sub: r.id, href: '#/asset/' + encodeURIComponent(r.id), mono: [r.id, r.n] })); } catch {} }
    try { (await market.cryptoSearch(q)).slice(0, 4).forEach(c => out.push({ g: 'crypto', label: c.n, sub: c.sym, href: '#/asset/' + encodeURIComponent(c.id), mono: [c.sym, c.n, 'crypto'] })); } catch {}
    liveResults = out.filter(o => !items?.some(i => i.href === o.href)); draw();
  }, 450);
  input.addEventListener('input', () => { sel = 0; draw(); live(); });
  input.addEventListener('keydown', e => {
    if (e.key === 'ArrowDown') { e.preventDefault(); sel = Math.min(flat.length - 1, sel + 1); draw(); }
    else if (e.key === 'ArrowUp') { e.preventDefault(); sel = Math.max(0, sel - 1); draw(); }
    else if (e.key === 'Enter') { e.preventDefault(); const f = flat[sel]; if (f) { m.close(); location.hash = f.href.slice(1); } }
  });
  res.addEventListener('click', e => { if (e.target.closest('a')) m.close(); });
  draw();
  searchIndex().then(x => { items = x; draw(); });
}

/* ---------- Boot ---------- */
function hideBoot(){ const b = $('#boot'); if (b && !b.classList.contains('out')) { b.classList.add('out'); setTimeout(() => b.remove(), 300); } }
async function boot(){
  store.load();
  applyTheme();
  try { await setLang(store.s.prefs.lang || detectLang()); }
  catch (e) { console.error(e); }
  bus.on('lang', () => { shellFor = null; navigate(); });
  game.checkBadges();
  if (pf.hasAccount()) {
    const ids = Object.keys(store.s.pf.pos);
    if (ids.some(market.isCrypto)) market.cryptoList().catch(() => {});
    if (market.hasKey()) market.stockQuotes(ids.filter(id => !market.isCrypto(id))).catch(() => {});
  }
  navigate();
}
boot();
