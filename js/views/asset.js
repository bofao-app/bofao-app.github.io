/* A stock, fund or coin: real prices, real charts, plain-language background. */
import { store, t, html, raw, I, mount, on, fmt, mono, chg, content, toast } from '../core.js';
import * as market from '../market.js';
import * as game from '../game.js';
import * as pf from '../portfolio.js';
import * as ai from '../ai.js';
import { lineChart, bars } from '../charts.js';
import { openTicket } from './practice.js';

const SECTOR_LESSONS = { fin: ['interest-rates', 'revenue-profit'], tech: ['revenue-profit', 'risk-management'], ener: ['supply-demand', 'inflation'], util: ['dividends', 'interest-rates'], real: ['dividends', 'interest-rates'], stap: ['dividends', 'long-term'], etf: ['diversification', 'long-term'] };

export default async function asset(ctx){
  let id = decodeURIComponent(ctx.params.id || '');
  if (!market.isCrypto(id)) id = id.toUpperCase();
  await market.universe().catch(() => {});
  if (!ctx.live()) return;
  const a = market.lookup(id);
  if (!a) { mount(ctx.el, html`<div class="empty" style="padding-top:60px"><div class="em-ico">${I('search')}</div><div class="t-h3">${t('asset.notFound')}</div><p>${t('asset.notFoundP')}</p><a class="btn btn-primary" href="#/markets">${t('mkt.title')}</a></div>`); return; }
  game.seen('assets', id);
  return market.isCrypto(id) ? coinPage(ctx, id, a) : stockPage(ctx, id, a);
}

const watched = id => store.s.watch.lists[0].items.includes(id);
function toggleWatch(id){
  const items = store.s.watch.lists[0].items; const k = items.indexOf(id);
  if (k >= 0) items.splice(k, 1); else items.unshift(id);
  store.save(); toast(t(k >= 0 ? 'asset.unwatched' : 'asset.watched'), { icon: 'eye' });
  return k < 0;
}
const tradeCard = (id, name) => {
  const pos = store.s.pf?.pos[id]; const p = market.priceOf(id);
  const can = pf.canTrade(id);
  return html`<section class="panel" aria-labelledby="tc-h"><div class="panel-h"><h2 class="t-h3" id="tc-h">${I('wallet')}${t('asset.practice')}</h2><span class="virtual-badge">${I('lock', 'sm')}${t('practice.virtual')}</span></div>
    ${pos ? html`<div class="stats one" style="margin-bottom:14px"><div class="stat"><span class="k">${t('practice.youOwn')}</span><span class="v">${fmt.qty(pos.q)}</span></div><div class="stat"><span class="k">${t('practice.value')}</span><span class="v">${p ? fmt.money(pos.q * p.p) : '—'}</span></div><div class="stat"><span class="k">${t('practice.gain')}</span><span class="v">${p ? raw(chg((pos.q * p.p - pos.cost) / pos.cost * 100).s) : '—'}</span></div></div>` : html`<p class="muted t-small" style="margin-bottom:14px">${t('asset.practiceP', { name })}</p>`}
    ${can ? html`<div class="row-flex"><button class="btn btn-up" data-trade="buy">${t('trade.buy')}</button>${pos ? html`<button class="btn btn-secondary" data-trade="sell">${t('trade.sell')}</button>` : ''}</div>`
      : market.isCrypto(id) ? '' : market.lookup(id)?.fh === null ? html`<p class="note">${I('info')}<span>${t('asset.noUsTrade')}</span></p>` : html`<a class="btn btn-secondary btn-block" href="#/settings?s=data">${I('key', 'sm')}${t('asset.connectToTrade')}</a>`}
  </section>`;
};

/* ---------------- Stocks and funds ---------------- */
async function stockPage(ctx, id, a){
  const C = await content('companies').catch(() => null);
  if (!ctx.live()) return;
  const info = C?.data.items[id] || {};
  const name = a.n, sym = a.fh || a.tv?.split(':')[1] || id;
  ctx.title(`${name} (${sym})`);
  const ids = [id];
  let metrics = null, profile = null, news = null, newsErr = false;
  mount(ctx.el, html`
    <nav class="crumbs"><a href="#/markets">${t('nav.markets')}</a>${I('chevR', 'flip sm')}<a href="#/markets/${a.type === 'etf' ? 'funds' : 'stocks'}">${t('mkt.tab.' + (a.type === 'etf' ? 'funds' : 'stocks'))}</a></nav>
    <div class="a-head">
      <div class="a-id">${mono(a.fh || id, name, 'lg')}<div style="min-width:0"><h1 class="t-h1">${name}</h1>
        <div class="a-meta"><span class="tag">${sym}</span>${a.tv?.includes(':') ? html`<span class="tag">${a.tv.split(':')[0]}</span>` : ''}${a.cc ? html`<span class="tag">${fmt.region(a.cc)}</span>` : ''}<span class="tag">${a.type === 'etf' ? t('sector.etf') : t('sector.' + (a.sec || 'other'))}</span></div></div></div>
      <div class="a-price" id="a-price"></div>
    </div>
    <div class="row-flex" style="margin:-8px 0 22px"><button class="btn btn-secondary btn-sm" data-watch aria-pressed="${watched(id)}">${I('eye', 'sm')}<span>${t(watched(id) ? 'asset.watching' : 'asset.watch')}</span></button><button class="btn btn-secondary btn-sm" data-act="ask">${I('ai', 'sm')}${t('asset.askAI')}</button></div>
    <div class="a-grid">
      <div class="stack">
        <section class="panel" style="padding:14px"><div class="tv-box" id="tv-chart" style="height:460px"></div><p class="src tv-attr" style="padding:0 4px">${t('src.tvChart')} <a href="https://www.tradingview.com/" target="_blank" rel="noopener nofollow">TradingView</a>${a.fh && a.fh !== (a.tv?.split(':')[1]) ? html`. ${t('asset.chartListing', { tv: a.tv })}` : ''}</p></section>
        <section class="panel" aria-labelledby="ab-h"><h2 class="t-h3" id="ab-h" style="margin-bottom:10px">${t('asset.about')}</h2>
          ${info.d ? html`<p class="prose" style="color:var(--text-2)">${info.d}</p>` : html`<p class="muted">${t('asset.noProfile')}</p>`}
          <div class="stats" style="margin-top:14px" id="a-facts"></div></section>
        <section class="panel" aria-labelledby="kn-h" id="a-numbers"></section>
        ${info.ms?.length ? html`<section class="panel" aria-labelledby="ms-h"><h2 class="t-h3" id="ms-h" style="margin-bottom:8px">${t('asset.milestones')}</h2><ol class="ms">${info.ms.map(([y, s]) => html`<li><span class="yr">${y}</span><span>${s}</span></li>`)}</ol></section>` : ''}
        ${info.risks?.length || info.opps?.length ? html`<section class="panel" aria-labelledby="ro-h"><h2 class="t-h3" id="ro-h" style="margin-bottom:12px">${t('asset.ro')}</h2><div class="ro"><div><h3 class="t-small muted" style="margin-bottom:8px">${t('asset.opps')}</h3><ul>${(info.opps || []).map(x => html`<li>${I('trendUp', 'sm')}<span>${x}</span></li>`)}</ul></div><div><h3 class="t-small muted" style="margin-bottom:8px">${t('asset.risks')}</h3><ul>${(info.risks || []).map(x => html`<li>${I('alert', 'sm')}<span>${x}</span></li>`)}</ul></div></div><p class="src" style="margin-top:14px">${t('asset.roNote')}</p></section>` : ''}
        <section class="panel" aria-labelledby="nw-h" id="a-news"></section>
      </div>
      <div class="stack">
        <div id="a-trade"></div>
        <section class="panel" id="a-lens"></section>
        ${a.comp?.length ? html`<section class="panel flush" aria-labelledby="cp-h"><div class="panel-h"><h2 class="t-h3" id="cp-h">${t('asset.competitors')}</h2></div><div class="rows">${a.comp.map(cid => market.lookup(cid)).filter(Boolean).map(c => html`<a class="rowi" href="#/asset/${encodeURIComponent(c.id)}">${mono(c.fh || c.id, c.n)}<span class="grow"><span class="title">${c.n}</span><span class="sub">${c.cc ? fmt.region(c.cc) : ''}</span></span>${I('chevR', 'flip sm')}</a>`)}</div></section>` : ''}
        <section class="panel flush"><div class="panel-h"><h2 class="t-h3">${t('asset.learnMore')}</h2></div><div class="rows" id="a-lessons"></div></section>
      </div>
    </div>`);

  const priceBox = ctx.el.querySelector('#a-price');
  let last = null;
  const drawPrice = () => {
    const p = market.priceOf(id);
    if (p) {
      const dir = last != null && p.p !== last ? (p.p > last ? 'flash-up' : 'flash-down') : '';
      mount(priceBox, html`<div class="money money-xl ${dir}" style="border-radius:8px;padding:0 4px">${fmt.money(p.p)}</div><div class="row-flex">${chg(p.pct, 'chg-pill ' + (p.pct > 0 ? 'up' : p.pct < 0 ? 'down' : ''))}<span class="muted t-small">${fmt.money(p.chg, { sign: true })} ${t('asset.today')}</span></div><div class="when">${p.live && market.liveConnected() ? html`<span class="live-dot"></span>${t('asset.live')}` : html`${t(market.usMarket().open ? 'asset.asOf' : 'asset.lastClose', { time: fmt.dateTime(p.t || p.at) })}`}<span class="faint">${t('src.finnhubShort')}</span></div>`);
      last = p.p;
    } else if (market.hasKey() && a.fh) mount(priceBox, html`<div class="skel" style="width:180px;height:40px"></div>`);
    else mount(priceBox, html`<div id="tv-quote" style="width:320px;max-width:100%;height:96px"></div>${a.fh ? html`<a class="link t-small" href="#/settings?s=data">${t('asset.connectLive')}</a>` : ''}`);
  };
  drawPrice();
  if (!market.priceOf(id) && !(market.hasKey() && a.fh)) market.tvEmbed(ctx.el.querySelector('#tv-quote'), 'single-quote', { symbol: a.tv || id, width: '100%' }, 96);
  const drawTrade = () => mount(ctx.el.querySelector('#a-trade'), tradeCard(id, name));
  drawTrade();
  const embedChart = () => market.tvEmbed(ctx.el.querySelector('#tv-chart'), 'advanced-chart', { symbol: a.tv || id, interval: 'D', timezone: 'Etc/UTC', style: '1', allow_symbol_change: false, hide_side_toolbar: true, hide_volume: false, save_image: false, calendar: false, support_host: 'https://www.tradingview.com', autosize: true });
  embedChart();
  ctx.on('theme', () => { embedChart(); if (!market.priceOf(id) && !(market.hasKey() && a.fh)) market.tvEmbed(ctx.el.querySelector('#tv-quote'), 'single-quote', { symbol: a.tv || id, width: '100%' }, 96); });

  const facts = () => {
    const rows = [];
    if (a.f) rows.push([t('asset.founded'), String(a.f)]);
    if (a.hq) rows.push([t('asset.hq'), a.hq]);
    if (info.ind) rows.push([t('asset.industry'), info.ind]);
    if (a.main) rows.push([t('asset.mainListing'), a.main]);
    if (profile?.ipo) rows.push([t('asset.ipo'), fmt.date(profile.ipo)]);
    if (profile?.marketCapitalization) rows.push([t('asset.mcap'), fmt.compact(profile.marketCapitalization * 1e6)]);
    if (profile?.weburl && /^https?:\/\//.test(profile.weburl)) rows.push([t('asset.website'), raw(`<a class="link" href="${encodeURI(profile.weburl)}" target="_blank" rel="noopener noreferrer">${new URL(profile.weburl).hostname.replace(/^www\./, '')}</a>`)]);
    mount(ctx.el.querySelector('#a-facts'), rows.map(([k, v]) => html`<div class="stat"><span class="k">${k}</span><span class="v">${v}</span></div>`));
  };
  facts();
  const numbers = () => {
    const box = ctx.el.querySelector('#a-numbers');
    if (!market.hasKey() || !a.fh) {
      mount(box, html`<h2 class="t-h3" id="kn-h" style="margin-bottom:10px">${t('asset.numbers')}</h2><div class="tv-box" id="tv-fin" style="height:420px"></div><p class="src tv-attr">${t('src.tvFin')} <a href="https://www.tradingview.com/" target="_blank" rel="noopener nofollow">TradingView</a></p>`);
      market.tvEmbed(box.querySelector('#tv-fin'), 'financials', { symbol: a.tv || id, displayMode: 'regular', width: '100%', height: '100%' });
      return;
    }
    if (!metrics) { mount(box, html`<h2 class="t-h3" id="kn-h" style="margin-bottom:10px">${t('asset.numbers')}</h2>${raw('<div class="skel" style="height:120px"></div>')}`); return; }
    const m = metrics; const p = market.priceOf(id);
    const pos52 = p && m.hi52 && m.lo52 && m.hi52 > m.lo52 ? (p.p - m.lo52) / (m.hi52 - m.lo52) * 100 : null;
    const row = (k, v, term) => html`<div class="stat"><span class="k">${term ? html`<a class="term" href="#/glossary?q=${encodeURIComponent(term)}" style="text-decoration:none">${k}</a>` : k}</span><span class="v">${v}</span></div>`;
    mount(box, html`<h2 class="t-h3" id="kn-h" style="margin-bottom:10px">${t('asset.numbers')}</h2>
      <div class="stats">
        ${row(t('asset.mcap'), m.mcap ? fmt.compact(m.mcap * 1e6) : '—', t('gl.mcap'))}
        ${row(t('asset.pe'), m.pe ? fmt.num(m.pe, 1) : '—', t('gl.pe'))}
        ${row(t('asset.eps'), m.eps != null ? fmt.money(m.eps) : '—', t('gl.eps'))}
        ${row(t('asset.div'), m.div ? fmt.pctPlain(m.div, 2) : t('asset.none'), t('gl.div'))}
        ${row(t('asset.beta'), m.beta != null ? fmt.num(m.beta, 2) : '—', t('gl.beta'))}
        ${row(t('asset.range52'), m.lo52 && m.hi52 ? `${fmt.money(m.lo52)} – ${fmt.money(m.hi52)}` : '—', null)}
        ${row(t('asset.revGrowth'), m.revGrowth != null ? fmt.pct(m.revGrowth, 1) : '—', null)}
        ${row(t('asset.margin'), m.margin != null ? fmt.pctPlain(m.margin, 1) : '—', null)}
      </div>
      ${pos52 != null ? html`<div style="margin-top:14px"><div class="row-flex between t-xs muted" style="margin-bottom:6px"><span>${t('asset.low52')}</span><span>${t('asset.where52')}</span><span>${t('asset.high52')}</span></div><div class="bar"><i style="width:${Math.max(2, Math.min(100, pos52))}%"></i></div></div>` : ''}
      ${m.epsSeries?.length >= 2 ? html`<h3 class="t-small muted" style="margin:20px 0 6px">${t('asset.epsYears')}</h3>${raw(bars(m.epsSeries.map(x => ({ label: String(x.period).slice(0, 4), v: x.v })), { fmt: v => '$' + v.toFixed(2), label: t('asset.epsYears') }))}` : ''}
      <p class="src" style="margin-top:12px">${t('src.finnhubOwn')}</p>`);
  };
  numbers();
  const drawNews = () => {
    const box = ctx.el.querySelector('#a-news');
    const gn = `https://news.google.com/search?q=${encodeURIComponent(name + ' stock')}`;
    mount(box, html`<div class="panel-h"><h2 class="t-h3" id="nw-h">${I('news')}${t('asset.news')}</h2><a href="${gn}" target="_blank" rel="noopener noreferrer">${t('asset.moreNews')}</a></div>
      ${!market.hasKey() || !a.fh ? html`<p class="muted t-small">${t('asset.newsKey')}</p>` : news == null && !newsErr ? raw('<div class="skel" style="height:80px"></div>') : news?.length ? html`<ul class="news">${news.map(n => html`<li><a href="${n.url}" target="_blank" rel="noopener noreferrer">${n.h}</a><div class="nm">${n.src}${n.t ? ', ' + fmt.rel(n.t) : ''}</div></li>`)}</ul>` : html`<p class="muted t-small">${t('asset.noNews')}</p>`}
      <p class="src" style="margin-top:10px">${t('asset.newsNote')}</p>`);
  };
  drawNews();
  const lens = () => {
    const box = ctx.el.querySelector('#a-lens');
    if (!metrics || a.type === 'etf') { box.hidden = true; return; }
    box.hidden = false; const m = metrics; const peg = m.pe && m.epsGrowth > 0 ? m.pe / m.epsGrowth : null;
    const items = [
      ['graham', m.pe != null && m.pb != null ? (m.pe > 0 && m.pe < 15 && m.pb < 1.5) : null, t('lens.graham', { pe: m.pe ? fmt.num(m.pe, 1) : '—', pb: m.pb ? fmt.num(m.pb, 1) : '—' })],
      ['lynch', peg != null ? peg < 1 : null, t('lens.lynch', { peg: peg ? fmt.num(peg, 2) : '—' })],
      ['buffett', m.roe != null && m.margin != null ? (m.roe > 15 && m.margin > 10) : null, t('lens.buffett', { roe: m.roe != null ? fmt.pctPlain(m.roe, 0) : '—', m: m.margin != null ? fmt.pctPlain(m.margin, 0) : '—' })],
      ['income', m.div != null ? m.div >= 2.5 : null, t('lens.income', { y: m.div ? fmt.pctPlain(m.div, 1) : '0%' })],
    ];
    mount(box, html`<h2 class="t-h3" style="margin-bottom:6px">${t('lens.title')}</h2><p class="muted t-small" style="margin-bottom:6px">${t('lens.sub')}</p>
      <ul class="lens">${items.map(([k, ok, txt]) => html`<li><span><b style="display:block;font-size:.93rem">${t('lens.' + k + '.h')}</b><span class="muted t-small">${txt}</span></span><span class="res">${ok == null ? html`<span class="tag">${t('lens.na')}</span>` : ok ? html`<span class="tag up">${t('lens.fits')}</span>` : html`<span class="tag">${t('lens.no')}</span>`}</span></li>`)}</ul>
      <p class="src" style="margin-top:10px">${t('lens.note')}</p>`);
  };
  lens();
  const L = await content('lessons').catch(() => null);
  if (!ctx.live()) return;
  const rel = [...new Set([...(SECTOR_LESSONS[a.type === 'etf' ? 'etf' : a.sec] || []), 'diversification', 'risk-management'])].slice(0, 3);
  mount(ctx.el.querySelector('#a-lessons'), rel.map(lid => html`<a class="rowi" href="#/lesson/${lid}">${I('learn', 'sm')}<span class="grow title">${L?.data.items[lid]?.title || lid}</span>${I('chevR', 'flip sm')}</a>`));

  const aiCtx = () => {
    const p = market.priceOf(id); const m = metrics;
    return { label: name, kind: 'asset', text: `Company: ${name} (${sym}), ${a.cc ? 'country ' + a.cc + ', ' : ''}sector ${a.sec || a.type}. ${info.d || ''}\n${p ? `Live price from Finnhub: $${p.p} (${p.pct?.toFixed?.(2)}% today) at ${new Date(p.t || p.at).toISOString()}.` : 'No live price connected.'}\n${m ? `P/E ${m.pe}, EPS ${m.eps}, dividend yield ${m.div}%, beta ${m.beta}, 52-week range ${m.lo52}-${m.hi52}, revenue growth ${m.revGrowth}%, net margin ${m.margin}%, ROE ${m.roe}%.` : ''}`,
      suggestions: [t('ai.sug.whatDo', { name }), t('ai.sug.numbers', { name }), t('ai.sug.risks', { name })] };
  };
  ctx.setAI(aiCtx());

  if (market.hasKey() && a.fh) {
    ctx.add(market.liveStocks(ids));
    market.stockQuote(id).then(() => ctx.live() && (drawPrice(), drawTrade(), numbers())).catch(e => { if (ctx.live() && !market.priceOf(id)) mount(priceBox, html`<span class="muted t-small">${t(e.code === 'bad-key' ? 'connect.keyBad' : 'asset.noQuote')}</span>`); });
    market.stockMetrics(id).then(m => { metrics = m; if (ctx.live()) { numbers(); lens(); ctx.setAI(aiCtx()); } }).catch(() => {});
    market.stockProfile(id).then(p => { profile = p; if (ctx.live()) facts(); }).catch(() => {});
    market.stockNews(id).then(n => { news = n; if (ctx.live()) drawNews(); }).catch(() => { newsErr = true; if (ctx.live()) drawNews(); });
  }
  ctx.on('prices', changed => { if (changed.includes(id) && ctx.live()) { drawPrice(); drawTrade(); ctx.setAI(aiCtx()); } });
  ctx.add(on(ctx.el, 'click', '[data-watch]', (e, b) => { const w = toggleWatch(id); b.setAttribute('aria-pressed', String(w)); b.querySelector('span').textContent = t(w ? 'asset.watching' : 'asset.watch'); }));
  ctx.add(on(ctx.el, 'click', '[data-trade]', (e, b) => openTicket(id, b.dataset.trade, () => ctx.live() && drawTrade())));
}

/* ---------------- Crypto ---------------- */
async function coinPage(ctx, id, a){
  const cg = id.slice(2);
  let coin = market.coins.get(id) || null;
  const C = await content('crypto').catch(() => null);
  const info = C?.data.items[cg] || null;
  let days = 30, chart = null;
  ctx.add(() => chart?.destroy());
  const head = () => coin ? html`
    <div class="a-id">${mono(coin.sym, coin.n, 'lg crypto')}<div style="min-width:0"><h1 class="t-h1">${coin.n}</h1><div class="a-meta"><span class="tag">${coin.sym}</span>${coin.rank ? html`<span class="tag">${t('asset.rank', { n: coin.rank })}</span>` : ''}<span class="tag">${t('sector.crypto')}</span></div></div></div>
    <div class="a-price"><div class="money money-xl">${fmt.money(coin.price)}</div><div class="row-flex">${chg(coin.chg24, 'chg-pill ' + (coin.chg24 > 0 ? 'up' : coin.chg24 < 0 ? 'down' : ''))}<span class="muted t-small">${t('asset.24h')}</span></div><div class="when">${t('asset.asOf', { time: fmt.dateTime(coin.t) })}<span class="faint">${t('src.coingeckoShort')}</span></div></div>` : raw('<div class="skel" style="height:60px;width:60%"></div>');
  mount(ctx.el, html`
    <nav class="crumbs"><a href="#/markets">${t('nav.markets')}</a>${I('chevR', 'flip sm')}<a href="#/markets/crypto">${t('mkt.tab.crypto')}</a></nav>
    <div class="a-head" id="c-head">${head()}</div>
    <div class="row-flex" style="margin:-8px 0 22px"><button class="btn btn-secondary btn-sm" data-watch aria-pressed="${watched(id)}">${I('eye', 'sm')}<span>${t(watched(id) ? 'asset.watching' : 'asset.watch')}</span></button><button class="btn btn-secondary btn-sm" data-act="ask">${I('ai', 'sm')}${t('asset.askAI')}</button></div>
    <div class="a-grid"><div class="stack">
      <section class="panel"><div class="row-flex between" style="margin-bottom:12px"><div id="c-range-chg" class="t-small"></div><div class="seg" role="group" aria-label="${t('asset.range')}">${[[1, '24h'], [7, '7D'], [30, '1M'], [90, '3M'], [365, '1Y']].map(([d, l]) => html`<button data-days="${d}" aria-pressed="${d === days}">${l}</button>`)}</div></div><div id="c-chart" style="min-height:300px"></div><p class="src">${t('src.coingecko')}</p></section>
      <section class="panel"><h2 class="t-h3" style="margin-bottom:10px">${t('asset.keyStats')}</h2><div class="stats" id="c-stats"></div></section>
      <section class="panel"><h2 class="t-h3" style="margin-bottom:10px">${t('asset.about')}</h2>${info ? html`<p class="prose" style="color:var(--text-2)">${info.d}</p>${info.facts?.length ? html`<div class="stats one" style="margin-top:12px">${info.facts.map(([k, v]) => html`<div class="stat"><span class="k">${k}</span><span class="v">${v}</span></div>`)}</div>` : ''}${info.risks?.length ? html`<h3 class="t-small muted" style="margin:16px 0 8px">${t('asset.risks')}</h3><div class="ro" style="grid-template-columns:1fr"><ul>${info.risks.map(x => html`<li>${I('alert', 'sm')}<span>${x}</span></li>`)}</ul></div>` : ''}` : html`<p class="muted">${t('asset.coinGeneric')}</p>`}</section>
    </div><div class="stack"><div id="a-trade"></div>
      <section class="panel flush"><div class="panel-h"><h2 class="t-h3">${t('asset.learnMore')}</h2></div><div class="rows" id="a-lessons"></div></section>
      <div class="note warn">${I('alert')}<span>${t('asset.cryptoWarn')}</span></div></div></div>`);
  const drawStats = () => {
    if (!coin) return;
    const r = (k, v) => html`<div class="stat"><span class="k">${k}</span><span class="v">${v}</span></div>`;
    mount(ctx.el.querySelector('#c-stats'), [r(t('asset.mcap'), fmt.compact(coin.mcap)), r(t('asset.vol24'), fmt.compact(coin.vol)), r(t('asset.supply'), coin.supply ? fmt.compact(coin.supply, false) + ' ' + coin.sym : '—'), r(t('asset.maxSupply'), coin.max ? fmt.compact(coin.max, false) + ' ' + coin.sym : t('asset.noMax')), r(t('asset.range24'), coin.lo24 && coin.hi24 ? `${fmt.money(coin.lo24)} – ${fmt.money(coin.hi24)}` : '—'), r(t('asset.ath'), coin.ath ? `${fmt.money(coin.ath)}${coin.athDate ? ', ' + fmt.date(coin.athDate) : ''}` : '—'), r(t('asset.fromAth'), coin.athPct != null ? fmt.pct(coin.athPct, 1) : '—')]);
  };
  const drawTrade = () => mount(ctx.el.querySelector('#a-trade'), tradeCard(id, coin?.n || cg));
  const drawChart = async () => {
    const box = ctx.el.querySelector('#c-chart');
    mount(box, html`<div class="skel" style="height:300px"></div>`);
    try {
      const pts = await market.cryptoChart(cg, days);
      if (!ctx.live()) return;
      chart?.destroy();
      chart = lineChart(box, pts, { height: 300, days, label: coin?.n || cg });
      const ch = (pts[pts.length - 1].v - pts[0].v) / pts[0].v * 100;
      mount(ctx.el.querySelector('#c-range-chg'), html`${chg(ch, 'chg-pill ' + (ch > 0 ? 'up' : 'down'))} <span class="muted">${t('asset.overRange')}</span>`);
    } catch { if (ctx.live()) mount(box, html`<div class="empty">${raw('')}<p>${t('asset.chartDown')}</p></div>`); }
  };
  drawTrade();
  try { coin = await market.cryptoOne(cg); } catch { if (!coin && ctx.live()) mount(ctx.el.querySelector('#c-head'), html`<div class="note warn">${I('alert')}<span>${t('mkt.cryptoDownP')}</span></div>`); }
  if (!ctx.live()) return;
  ctx.title(coin ? `${coin.n} (${coin.sym})` : cg);
  mount(ctx.el.querySelector('#c-head'), head()); drawStats(); drawTrade(); drawChart();
  const L = await content('lessons').catch(() => null);
  const rel = cg === 'bitcoin' ? ['bitcoin', 'mining', 'wallets'] : cg === 'ethereum' ? ['ethereum', 'blockchain', 'wallets'] : ['what-is-crypto', 'crypto-risks', 'exchanges'];
  if (ctx.live()) mount(ctx.el.querySelector('#a-lessons'), rel.map(lid => html`<a class="rowi" href="#/lesson/${lid}">${I('learn', 'sm')}<span class="grow title">${L?.data.items[lid]?.title || lid}</span>${I('chevR', 'flip sm')}</a>`));
  const aiCtx = () => ({ label: coin?.n || cg, kind: 'asset', text: coin ? `Crypto: ${coin.n} (${coin.sym}), rank ${coin.rank}. Live price from CoinGecko: $${coin.price}, 24h change ${coin.chg24?.toFixed?.(2)}%, market cap $${coin.mcap}, circulating supply ${coin.supply}, max supply ${coin.max ?? 'none'}, all-time high $${coin.ath} on ${coin.athDate}. As of ${new Date(coin.t).toISOString()}.` : '', suggestions: [t('ai.sug.whatDo', { name: coin?.n || cg }), t('ai.sug.cryptoRisk', { name: coin?.n || cg }), t('ai.sug.supply', { name: coin?.n || cg })] });
  ctx.setAI(aiCtx());
  ctx.add(market.watchCrypto());
  ctx.on('crypto', () => { const c = market.coins.get(id); if (c && ctx.live()) { coin = c; mount(ctx.el.querySelector('#c-head'), head()); drawStats(); drawTrade(); ctx.setAI(aiCtx()); } });
  ctx.add(on(ctx.el, 'click', '[data-days]', (e, b) => { days = +b.dataset.days; ctx.el.querySelectorAll('[data-days]').forEach(x => x.setAttribute('aria-pressed', String(x === b))); drawChart(); }));
  ctx.add(on(ctx.el, 'click', '[data-watch]', (e, b) => { const w = toggleWatch(id); b.setAttribute('aria-pressed', String(w)); b.querySelector('span').textContent = t(w ? 'asset.watching' : 'asset.watch'); }));
  ctx.add(on(ctx.el, 'click', '[data-trade]', (e, b) => openTicket(id, b.dataset.trade, () => ctx.live() && drawTrade())));
}
