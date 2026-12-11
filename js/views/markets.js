/* Markets: discover famous companies worldwide, crypto and funds, with real data only. */
import { store, t, html, raw, I, mount, on, fmt, mono, chg, debounce, content } from '../core.js';
import * as market from '../market.js';
import { sparkline } from '../charts.js';
import { SECTORS } from '../catalog.js';

const REGION = { US: 'na', CA: 'na', MX: 'latam', BR: 'latam', AR: 'latam', UY: 'latam', PA: 'latam', CO: 'latam', CL: 'latam', PE: 'latam',
  GB: 'eu', NL: 'eu', DE: 'eu', FR: 'eu', CH: 'eu', DK: 'eu', ES: 'eu', IT: 'eu', SE: 'eu', BE: 'eu', IE: 'eu', NO: 'eu', FI: 'eu',
  JP: 'apac', KR: 'apac', CN: 'apac', HK: 'apac', TW: 'apac', IN: 'apac', SG: 'apac', AU: 'apac', ID: 'apac', SA: 'mea', AE: 'mea', ZA: 'mea', IL: 'mea' };
export const regionOf = cc => REGION[cc] || 'other';
const norm = s => String(s || '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '');

export default async function markets(ctx){
  const tab = ['stocks', 'crypto', 'funds', 'map'].includes(ctx.params.tab) ? ctx.params.tab : 'stocks';
  ctx.title(t('nav.markets'));
  mount(ctx.el, html`
    <div class="ph"><div class="ph-text"><h1 class="t-h1">${t('mkt.title')}</h1><p class="ph-sub">${t('mkt.sub')}</p></div></div>
    <nav class="tabs" aria-label="${t('mkt.title')}">${['stocks', 'crypto', 'funds', 'map'].map(k => html`<a href="#/markets/${k}" ${k === tab ? raw('aria-current="page"') : ''}>${t('mkt.tab.' + k)}</a>`)}</nav>
    <div id="m-body"></div>`);
  const body = ctx.el.querySelector('#m-body');
  if (tab === 'crypto') return cryptoTab(ctx, body);
  if (tab === 'map') return mapTab(ctx, body);
  return stocksTab(ctx, body, tab === 'funds');
}

function connectNote(){
  return market.hasKey() ? '' : html`<div class="note" style="margin-bottom:16px">${I('key')}<div class="grow">${t('mkt.connectNote')}</div><a class="btn btn-secondary btn-sm" href="#/settings?s=data">${t('mkt.connectA')}</a></div>`;
}

async function stocksTab(ctx, body, funds){
  const [U, C] = await Promise.all([market.universe(), content('companies').catch(() => null)]);
  if (!ctx.live()) return;
  const text = C?.data.items || {};
  const all = funds ? U.etfs : U.stocks;
  let q = ctx.query.get('q') || '', sector = ctx.query.get('sector') || '', region = ctx.query.get('region') || '', sort = 'pop', shown = 40, liveRes = [];
  const countries = [...new Set(all.map(s => s.cc).filter(Boolean))].sort((a, b) => fmt.region(a).localeCompare(fmt.region(b)));
  mount(body, html`${connectNote()}
    <div class="row-flex" style="margin-bottom:14px;align-items:stretch">
      <div class="input-group" style="flex:1;min-width:220px;max-width:420px">${I('search')}<label class="sr" for="m-q">${t('mkt.searchStocks')}</label><input class="input" id="m-q" value="${q}" placeholder="${t(funds ? 'mkt.searchFunds' : 'mkt.searchStocks')}" autocomplete="off"></div>
      ${funds ? '' : html`<label class="sr" for="m-region">${t('mkt.region')}</label><select class="select" id="m-region" style="width:auto;min-width:170px"><option value="">${t('mkt.allRegions')}</option>${['na', 'latam', 'eu', 'apac', 'mea'].map(r => html`<option value="${r}" ${region === r ? raw('selected') : ''}>${t('region.' + r)}</option>`)}<optgroup label="${t('mkt.countries')}">${countries.map(c => html`<option value="cc:${c}" ${region === 'cc:' + c ? raw('selected') : ''}>${fmt.region(c)}</option>`)}</optgroup></select>`}
      <label class="sr" for="m-sort">${t('mkt.sort')}</label><select class="select" id="m-sort" style="width:auto;min-width:160px"><option value="pop">${t('mkt.sortPop')}</option><option value="name">${t('mkt.sortName')}</option><option value="up" ${market.hasKey() ? '' : raw('disabled')}>${t('mkt.sortUp')}</option><option value="down" ${market.hasKey() ? '' : raw('disabled')}>${t('mkt.sortDown')}</option></select>
    </div>
    ${funds ? '' : html`<div class="chips scroll" style="margin-bottom:16px" role="group" aria-label="${t('mkt.sector')}"><button class="chip" data-sec="" aria-pressed="${!sector}">${t('common.all')}</button>${SECTORS.map(s => html`<button class="chip" data-sec="${s}" aria-pressed="${sector === s}">${t('sector.' + s)}</button>`)}</div>`}
    <div class="panel flush"><div class="table-wrap" id="m-table"></div></div>
    <div id="m-more" style="margin-top:14px"></div>
    <p class="src" style="margin-top:12px">${market.hasKey() ? t('src.finnhubOwn') : t('mkt.pricesNeedKey')}</p>`);
  let watching = () => {};
  ctx.add(() => watching());
  const list = () => {
    const nq = norm(q);
    let r = all.filter(s => (!sector || s.sec === sector) && (!region || (region.startsWith('cc:') ? s.cc === region.slice(3) : regionOf(s.cc) === region)) && (!nq || norm(s.n + ' ' + s.id + ' ' + (s.fh || '') + ' ' + (s.tv || '') + ' ' + (text[s.id]?.ind || '')).includes(nq)));
    const pr = id => market.priceOf(id)?.pct;
    if (sort === 'name') r.sort((a, b) => a.n.localeCompare(b.n));
    else if (sort === 'up') r.sort((a, b) => (pr(b.id) ?? -1e9) - (pr(a.id) ?? -1e9));
    else if (sort === 'down') r.sort((a, b) => (pr(a.id) ?? 1e9) - (pr(b.id) ?? 1e9));
    else r.sort((a, b) => (a.pop || 999) - (b.pop || 999));
    return r;
  };
  const row = s => { const p = market.priceOf(s.id); return html`<tr data-href="#/asset/${encodeURIComponent(s.id)}">
    <td><a class="cell-asset" href="#/asset/${encodeURIComponent(s.id)}" style="text-decoration:none">${mono(s.fh || s.id, s.n)}<span><span class="nm" style="display:block">${s.n}</span><span class="tk">${s.fh || s.tv?.split(':')[1] || s.id}${text[s.id]?.ind ? ', ' + text[s.id].ind : ''}</span></span></a></td>
    <td class="hide-sm">${s.cc ? fmt.region(s.cc) : ''}</td>
    <td class="hide-md">${s.type === 'etf' ? t('sector.etf') : t('sector.' + (s.sec || 'other'))}</td>
    <td class="r">${p ? html`<b>${fmt.money(p.p)}</b>` : s.fh === null ? html`<span class="faint t-small" title="${t('mkt.noUsTitle')}">${t('mkt.noUs')}</span>` : html`<span class="faint">—</span>`}</td>
    <td class="r">${p ? chg(p.pct) : ''}</td></tr>`; };
  const draw = () => {
    const r = list();
    mount(body.querySelector('#m-table'), r.length ? html`<table class="table"><thead><tr><th>${t('mkt.col.name')}</th><th class="hide-sm">${t('mkt.col.country')}</th><th class="hide-md">${t('mkt.col.sector')}</th><th class="r">${t('mkt.col.price')}</th><th class="r">${t('mkt.col.today')}</th></tr></thead><tbody>${r.slice(0, shown).map(row)}</tbody></table>` : html`<div class="empty">${raw('')}<p>${t('search.none')}</p></div>`);
    mount(body.querySelector('#m-more'), html`${r.length > shown ? html`<button class="btn btn-secondary" data-more>${t('mkt.showMore', { n: r.length - shown })}</button>` : ''}
      ${liveRes.length ? html`<div class="panel flush" style="margin-top:16px"><div class="panel-h"><h2 class="t-h3">${t('mkt.moreResults')}</h2></div><div class="rows">${liveRes.map(x => html`<a class="rowi" href="#/asset/${encodeURIComponent(x.id)}">${mono(x.id, x.n)}<span class="grow"><span class="title">${x.n}</span><span class="sub">${x.id}</span></span>${I('chevR', 'flip sm')}</a>`)}</div></div>` : ''}`);
    if (market.hasKey()) {
      const ids = r.slice(0, Math.min(shown, 25)).map(s => s.id).filter(id => market.known(id)?.fh);
      watching(); watching = market.liveStocks(ids);
      market.stockQuotes(ids).catch(() => {});
    }
  };
  draw();
  const liveSearch = debounce(async () => {
    liveRes = [];
    if (market.hasKey() && q.trim().length >= 2) { try { liveRes = (await market.stockSearch(q.trim())).filter(x => !all.some(s => s.id === x.id || s.fh === x.id)).slice(0, 8); } catch {} }
    if (ctx.live()) draw();
  }, 450);
  let pend = 0;
  ctx.on('prices', () => { if (pend) return; pend = setTimeout(() => { pend = 0; if (ctx.live()) draw(); }, 800); });
  ctx.add(() => clearTimeout(pend));
  ctx.add(on(body, 'input', '#m-q', e => { q = e.target.value; shown = 40; draw(); liveSearch(); }));
  ctx.add(on(body, 'change', '#m-region', e => { region = e.target.value; draw(); }));
  ctx.add(on(body, 'change', '#m-sort', e => { sort = e.target.value; draw(); }));
  ctx.add(on(body, 'click', '[data-sec]', (e, b) => { sector = b.dataset.sec; body.querySelectorAll('[data-sec]').forEach(x => x.setAttribute('aria-pressed', String(x === b))); draw(); }));
  ctx.add(on(body, 'click', '[data-more]', () => { shown += 40; draw(); }));
  ctx.add(on(body, 'click', 'tr[data-href]', (e, tr) => { if (!e.target.closest('a')) location.hash = tr.dataset.href.slice(1); }));
}

async function cryptoTab(ctx, body){
  let q = '', sort = 'rank';
  mount(body, html`<div class="row-flex" style="margin-bottom:14px"><div class="input-group" style="flex:1;max-width:420px">${I('search')}<label class="sr" for="c-q">${t('mkt.searchCrypto')}</label><input class="input" id="c-q" placeholder="${t('mkt.searchCrypto')}" autocomplete="off"></div>
    <label class="sr" for="c-sort">${t('mkt.sort')}</label><select class="select" id="c-sort" style="width:auto"><option value="rank">${t('mkt.sortCap')}</option><option value="up">${t('mkt.sortUp')}</option><option value="down">${t('mkt.sortDown')}</option></select></div>
    <div class="panel flush"><div class="table-wrap" id="c-table">${raw('<div style="padding:20px">' + Array(6).fill('<div class="skel" style="height:34px;margin:10px 0"></div>').join('') + '</div>')}</div></div>
    <p class="src" id="c-src" style="margin-top:12px"></p>
    <div class="note" style="margin-top:16px">${I('info')}<span>${t('mkt.cryptoNote')}</span></div>`);
  ctx.add(market.watchCrypto());
  const draw = () => {
    const list = market.cryptoCached();
    if (!list) return;
    const nq = norm(q);
    let r = list.filter(c => !nq || norm(c.n + ' ' + c.sym).includes(nq));
    if (sort === 'up') r = r.slice().sort((a, b) => (b.chg24 ?? -1e9) - (a.chg24 ?? -1e9));
    if (sort === 'down') r = r.slice().sort((a, b) => (a.chg24 ?? 1e9) - (b.chg24 ?? 1e9));
    mount(body.querySelector('#c-table'), html`<table class="table"><thead><tr><th class="hide-sm">#</th><th>${t('mkt.col.coin')}</th><th class="r">${t('mkt.col.price')}</th><th class="r">24h</th><th class="r hide-sm">7d</th><th class="r hide-md">${t('mkt.col.mcap')}</th><th class="r hide-md">${t('mkt.col.week')}</th></tr></thead><tbody>${r.map(c => html`<tr data-href="#/asset/${encodeURIComponent(c.id)}">
      <td class="hide-sm faint">${c.rank ?? ''}</td>
      <td><a class="cell-asset" href="#/asset/${encodeURIComponent(c.id)}" style="text-decoration:none">${mono(c.sym, c.n, 'crypto')}<span><span class="nm" style="display:block">${c.n}</span><span class="tk">${c.sym}</span></span></a></td>
      <td class="r"><b>${fmt.money(c.price)}</b></td><td class="r">${chg(c.chg24)}</td><td class="r hide-sm">${chg(c.chg7d)}</td><td class="r hide-md">${fmt.compact(c.mcap)}</td><td class="r hide-md">${raw(sparkline(c.spark))}</td></tr>`)}</tbody></table>`);
    mount(body.querySelector('#c-src'), html`${t('src.coingecko')}${market.cryptoUpdatedAt() ? ', ' + t('mkt.updated', { time: fmt.time(market.cryptoUpdatedAt()) }) : ''}`);
  };
  try { await market.cryptoList(); } catch {
    if (!market.cryptoCached()) mount(body.querySelector('#c-table'), html`<div class="empty"><div class="em-ico">${I('alert')}</div><div class="t-h3">${t('mkt.cryptoDown')}</div><p>${t('mkt.cryptoDownP')}</p></div>`);
  }
  if (!ctx.live()) return;
  draw();
  ctx.on('crypto', () => ctx.live() && draw());
  ctx.add(on(body, 'input', '#c-q', e => { q = e.target.value; draw(); }));
  ctx.add(on(body, 'change', '#c-sort', e => { sort = e.target.value; draw(); }));
  ctx.add(on(body, 'click', 'tr[data-href]', (e, tr) => { if (!e.target.closest('a')) location.hash = tr.dataset.href.slice(1); }));
}

function mapTab(ctx, body){
  mount(body, html`<p class="muted" style="margin-bottom:14px">${t('mkt.mapP')}</p><div class="tv-box" id="tv-map" style="height:620px"></div><p class="src tv-attr">${t('src.tradingview')} <a href="https://www.tradingview.com/" target="_blank" rel="noopener nofollow">TradingView</a></p>`);
  const embed = () => market.tvEmbed(ctx.el.querySelector('#tv-map'), 'stock-heatmap', { dataSource: 'SPX500', grouping: 'sector', blockSize: 'market_cap_basic', blockColor: 'change', hasTopBar: false, isDataSetEnabled: false, isZoomEnabled: true, hasSymbolTooltip: true, isMonoSize: false, width: '100%', height: '100%' });
  embed();
  ctx.on('theme', embed);
}
