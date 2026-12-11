/* Practice trading with $10,000 of virtual money at real prices. */
import { store, bus, t, html, raw, I, mount, on, fmt, mono, chg, modal, toast, confirmBox, copyText, MAX_ACCOUNT } from '../core.js';
import * as market from '../market.js';
import * as pf from '../portfolio.js';
import * as game from '../game.js';
import { lineChart, donut, PALETTE } from '../charts.js';

export default async function practice(ctx){
  ctx.title(t('nav.practice'));
  await market.universe().catch(() => {});
  if (!ctx.live()) return;
  const acct = pf.account();
  let range = 'all', chart = null;
  ctx.add(() => chart?.destroy());
  mount(ctx.el, html`
    <div class="ph"><div class="ph-text"><h1 class="t-h1">${t('practice.title')}</h1><p class="ph-sub">${t('practice.sub')}</p></div>
      <div class="ph-actions"><button class="btn btn-primary" data-new>${I('plus', 'sm')}${t('practice.newTrade')}</button><button class="btn btn-secondary" data-share>${I('share', 'sm')}${t('practice.share')}</button></div></div>
    <div class="note gold" style="margin-bottom:20px">${I('lock')}<span>${t('practice.disclaimer', { max: fmt.compact(MAX_ACCOUNT) })}</span></div>
    <div class="pf-hero"><section class="panel acct" id="pf-sum"></section><section class="panel" id="pf-perf"></section></div>
    <section class="panel flush section" id="pf-hold" style="margin-top:18px"></section>
    <div class="grid g2" style="margin-top:18px"><section class="panel" id="pf-alloc"></section><section class="panel" id="pf-ch"></section></div>
    <section class="panel flush" id="pf-tx" style="margin-top:18px"></section>
    <div class="grid g3" style="margin-top:18px">
      ${[['risk-management', 'shield'], ['diversification', 'pie'], ['trading-psychology', 'bulb']].map(([id, ic]) => html`<a class="panel" href="#/lesson/${id}" style="text-decoration:none;display:flex;gap:12px">${I(ic)}<span><b style="display:block">${t('practice.tip.' + id + '.h')}</b><span class="muted t-small">${t('practice.tip.' + id + '.p')}</span></span></a>`)}
    </div>
    <p class="src" style="margin-top:16px">${t('practice.sources')}</p>
    <div class="row-flex" style="margin-top:20px"><button class="btn btn-ghost btn-sm" data-reset>${I('refresh', 'sm')}${t('practice.reset')}</button></div>`);

  const sum = () => {
    const v = pf.value(acct); const n = Object.keys(acct.pos).length;
    mount(ctx.el.querySelector('#pf-sum'), html`<div class="acct-top"><div><div class="t-small muted">${t('practice.total')}</div><div class="money money-xl" style="margin-top:6px">${fmt.money(v.total)}</div>
      <div class="row-flex" style="margin-top:10px">${chg(v.pct, 'chg-pill ' + (v.pct > 0 ? 'up' : v.pct < 0 ? 'down' : ''))}<span class="muted t-small">${fmt.money(v.change, { sign: true, d: 2 })} ${t('practice.sinceStart')}</span></div></div><span class="virtual-badge">${I('lock', 'sm')}${t('practice.virtual')}</span></div>
      <div class="acct-figs"><div>${t('practice.cash')}<b>${fmt.money(v.cash)}</b></div><div>${t('practice.invested')}<b>${fmt.money(v.invested)}</b></div><div>${t('practice.holdings')}<b>${n}</b></div></div>
      ${v.missing.length ? html`<p class="hint">${t('practice.missing', { n: v.missing.length })}</p>` : ''}
      ${v.capped ? html`<p class="note gold">${I('trophy')}<span>${t('practice.capped')}</span></p>` : ''}
      <p class="hint">${t('practice.started', { date: fmt.date(acct.created) })}${acct.resets ? ' ' + t('practice.resets', { n: acct.resets }) : ''}</p>`);
  };
  const perf = () => {
    const box = ctx.el.querySelector('#pf-perf');
    const now = Date.now(); const cut = range === 'week' ? now - 7 * 864e5 : range === 'month' ? now - 30 * 864e5 : 0;
    let pts = acct.hist.filter(h => h.t >= cut);
    const v = pf.value(acct); if (!v.missing.length) pts = pts.concat([{ t: now, v: v.total }]);
    mount(box, html`<div class="panel-h"><h2 class="t-h3">${I('markets')}${t('practice.performance')}</h2><div class="seg" role="group">${['week', 'month', 'all'].map(r => html`<button data-range="${r}" aria-pressed="${r === range}">${t('practice.range.' + r)}</button>`)}</div></div><div id="pf-chart"></div>`);
    chart?.destroy();
    if (pts.length >= 2 && pts[pts.length - 1].t - pts[0].t > 60e3) chart = lineChart(box.querySelector('#pf-chart'), pts, { height: 220, baseline: acct.start, label: t('practice.performance') });
    else mount(box.querySelector('#pf-chart'), html`<div class="empty" style="padding:26px 10px"><div class="em-ico">${I('markets')}</div><p>${t('practice.chartEmpty')}</p></div>`);
  };
  const holdingsP = () => {
    const h = pf.holdings(acct);
    mount(ctx.el.querySelector('#pf-hold'), html`<div class="panel-h"><h2 class="t-h3">${I('briefcase')}${t('practice.yourHoldings')}</h2>${h.length ? html`<span class="muted t-small">${t('practice.nAssets', { n: h.length })}</span>` : ''}</div>
      ${h.length ? html`<div class="table-wrap"><table class="table"><thead><tr><th>${t('mkt.col.name')}</th><th class="r hide-sm">${t('practice.qty')}</th><th class="r hide-md">${t('practice.avgCost')}</th><th class="r hide-sm">${t('mkt.col.price')}</th><th class="r">${t('practice.value')}</th><th class="r">${t('practice.gain')}</th><th class="r hide-md">${t('practice.weight')}</th><th></th></tr></thead><tbody>
        ${h.map(x => { const isC = market.isCrypto(x.id); const c = isC ? market.coins.get(x.id) : null; const sym = isC ? (c?.sym || x.a?.sym || '') : (x.a?.fh || x.id); return html`<tr data-href="#/asset/${encodeURIComponent(x.id)}">
          <td><a class="cell-asset" href="#/asset/${encodeURIComponent(x.id)}" style="text-decoration:none">${mono(sym, market.assetName(x.a), isC ? 'crypto' : '')}<span><span class="nm" style="display:block">${market.assetName(x.a)}</span><span class="tk">${sym}${x.live ? '' : ', ' + t('practice.lastKnown')}</span></span></a></td>
          <td class="r hide-sm">${fmt.qty(x.q)}</td><td class="r hide-md">${fmt.money(x.avg)}</td><td class="r hide-sm">${fmt.money(x.price)}</td><td class="r"><b>${fmt.money(x.value)}</b></td>
          <td class="r"><span class="chg ${x.gain > 0 ? 'up' : x.gain < 0 ? 'down' : 'flat'}">${fmt.money(x.gain, { sign: true })}</span><div class="t-xs">${chg(x.gainPct)}</div></td>
          <td class="r hide-md">${x.weight != null ? fmt.pctPlain(x.weight, 1) : '—'}</td>
          <td class="r"><button class="btn btn-secondary btn-sm" data-sell="${x.id}">${t('trade.sell')}</button></td></tr>`; })}
      </tbody></table></div>` : html`<div class="empty"><div class="em-ico">${I('wallet')}</div><div class="t-h3">${t('practice.emptyH')}</div><p>${t('practice.emptyP')}</p><button class="btn btn-primary" data-new>${t('practice.firstTrade')}</button></div>`}`);
  };
  const allocP = () => {
    const h = pf.holdings(acct).filter(x => x.value != null); const v = pf.value(acct);
    const groups = {}; h.forEach(x => { const k = market.isCrypto(x.id) ? 'crypto' : x.a?.type === 'etf' ? 'etf' : (x.a?.sec || 'other'); groups[k] = (groups[k] || 0) + x.value; });
    const slices = Object.entries(groups).sort((a, b) => b[1] - a[1]).map(([k, val], i) => ({ label: t('sector.' + k), value: val, color: PALETTE[(i + 1) % PALETTE.length] }));
    if (v.cash > 0) slices.push({ label: t('practice.cash'), value: v.cash, color: 'var(--line-strong)' });
    const total = slices.reduce((s, x) => s + x.value, 0) || 1;
    mount(ctx.el.querySelector('#pf-alloc'), html`<div class="panel-h"><h2 class="t-h3">${I('pie')}${t('practice.allocation')}</h2></div><div class="alloc">${raw(donut(slices))}<ul>${slices.map(sl => html`<li><i style="background:${sl.color}"></i>${sl.label}<b>${fmt.pctPlain(sl.value / total * 100, 1)}</b></li>`)}</ul></div><p class="hint" style="margin-top:12px">${t('practice.allocHint')}</p>`);
  };
  const chP = () => {
    const done = store.s.pfch || {};
    mount(ctx.el.querySelector('#pf-ch'), html`<div class="panel-h"><h2 class="t-h3">${I('target')}${t('practice.challenges')}</h2><span class="tag gold">${pf.CHALLENGES.filter(c => done[c.id]).length}/${pf.CHALLENGES.length}</span></div>
      <div>${pf.CHALLENGES.map(c => html`<div class="ch-item ${done[c.id] ? 'done' : ''}"><span class="ci">${I(done[c.id] ? 'check' : c.icon)}</span><span class="grow"><b style="display:block;font-size:.93rem">${t('ch.' + c.id)}</b><span class="muted t-small">${t('ch.' + c.id + '.d')}</span></span><span class="cx">${done[c.id] ? t('practice.done') : '+' + c.xp + ' XP'}</span></div>`)}</div>`);
  };
  const txP = () => {
    const tx = acct.trades.slice(-25).reverse();
    mount(ctx.el.querySelector('#pf-tx'), html`<div class="panel-h"><h2 class="t-h3">${I('swap')}${t('practice.history')}</h2></div>
      ${tx.length ? html`<div class="table-wrap"><table class="table"><thead><tr><th>${t('practice.when')}</th><th>${t('practice.action')}</th><th>${t('mkt.col.name')}</th><th class="r hide-sm">${t('practice.qty')}</th><th class="r hide-sm">${t('mkt.col.price')}</th><th class="r">${t('practice.amount')}</th><th class="r hide-md">${t('practice.result')}</th></tr></thead><tbody>
        ${tx.map(x => html`<tr data-href="#/asset/${encodeURIComponent(x.a)}"><td class="t-small">${fmt.dateTime(x.t)}</td><td><span class="tag ${x.side === 'buy' ? 'up' : 'down'}">${t('trade.' + x.side)}</span></td><td>${x.n || x.a}</td><td class="r hide-sm">${fmt.qty(x.q)}</td><td class="r hide-sm">${fmt.money(x.p)}</td><td class="r">${fmt.money(x.v)}</td><td class="r hide-md">${x.realized != null ? html`<span class="chg ${x.realized > 0 ? 'up' : x.realized < 0 ? 'down' : 'flat'}">${fmt.money(x.realized, { sign: true })}</span>` : ''}</td></tr>`)}
      </tbody></table></div>` : html`<p class="muted" style="padding:6px 20px 20px">${t('practice.noHistory')}</p>`}`);
  };
  const all = () => { sum(); perf(); holdingsP(); allocP(); chP(); txP(); };
  all();
  pf.checkChallenges();

  const ids = Object.keys(acct.pos);
  ctx.add(market.watchCrypto());
  if (market.hasKey()) { market.stockQuotes(ids.filter(x => !market.isCrypto(x))).catch(() => {}); ctx.add(market.liveStocks(ids)); }
  let pend = 0;
  const live = () => { if (pend) return; pend = setTimeout(() => { pend = 0; if (!ctx.live()) return; pf.record(); sum(); holdingsP(); allocP(); }, 700); };
  ctx.on('prices', live); ctx.on('crypto', live);
  ctx.add(() => clearTimeout(pend));

  ctx.add(on(ctx.el, 'click', '[data-new]', () => openTicket(null, 'buy', all)));
  ctx.add(on(ctx.el, 'click', '[data-sell]', (e, b) => { e.stopPropagation(); openTicket(b.dataset.sell, 'sell', all); }));
  ctx.add(on(ctx.el, 'click', '[data-range]', (e, b) => { range = b.dataset.range; perf(); }));
  ctx.add(on(ctx.el, 'click', 'tr[data-href]', (e, tr) => { if (!e.target.closest('a,button')) location.hash = tr.dataset.href.slice(1); }));
  ctx.add(on(ctx.el, 'click', '[data-reset]', async () => {
    if (await confirmBox(t('practice.resetH'), t('practice.resetP'), t('practice.resetOk'), true)) { pf.reset(); toast(t('practice.resetDone'), { icon: 'refresh' }); location.reload(); }
  }));
  ctx.add(on(ctx.el, 'click', '[data-share]', async () => {
    const v = pf.value(acct);
    const text = t('practice.shareText', { value: fmt.money(v.total), pct: fmt.pct(v.pct), url: location.origin + location.pathname });
    if (navigator.share) { try { await navigator.share({ text }); return; } catch {} }
    toast(t(await copyText(text) ? 'common.copied' : 'common.copyFail'), { icon: 'copy' });
  }));
  if (ctx.query.get('trade')) setTimeout(() => ctx.live() && openTicket(ctx.query.get('trade') === '1' ? null : ctx.query.get('trade'), 'buy', all), 50);
}

/* ---------- The trade ticket ---------- */
export function openTicket(id, side = 'buy', onDone){
  if (!id) return pickAsset(picked => openTicket(picked, side, onDone));
  const acct = pf.account();
  const a = market.lookup(id); const isC = market.isCrypto(id);
  const name = isC ? (market.coins.get(id)?.n || a?.n) : market.assetName(a);
  const sym = isC ? (market.coins.get(id)?.sym || '') : (a?.fh || id);
  let mode = 'usd', busy = false, err = '';
  if (!pf.canTrade(id)) {
    modal({ title: t('trade.cantH'), body: html`<p class="muted">${t(a?.fh === null ? 'asset.noUsTrade' : 'trade.cantP')}</p>`, actions: a?.fh === null ? [] : [{ label: t('mkt.connectA'), cls: 'btn-primary', onClick(){ location.hash = '#/settings?s=data'; } }] });
    return;
  }
  const m = modal({ title: null, body: html`<div id="tk"></div>`, onOpen: () => {} });
  const box = m.el.querySelector('#tk');
  const draw = () => {
    const p = market.priceOf(id); const v = pf.value(acct); const pos = acct.pos[id];
    const price = p?.p;
    const inp = box.querySelector('#tk-amt'); const raw0 = inp ? inp.value : '';
    const amt = parseFloat(String(raw0).replace(/[^0-9.]/g, ''));
    const q = Number.isFinite(amt) && price ? (mode === 'usd' ? amt / price : amt) : null;
    const cost = q != null && price ? q * price : null;
    const weightAfter = side === 'buy' && cost != null && v.total ? ((pos ? pos.q * price : 0) + cost) / v.total * 100 : null;
    const mk = market.usMarket();
    const live = !busy && !err && q != null && q > 0 ? (side === 'buy' ? (cost > acct.cash + 0.005 ? t('trade.err.cash', { max: fmt.money(acct.cash) }) : cost < 1 ? t('trade.err.min') : '') : (!pos || (q > pos.q + 1e-9 && box.dataset.all !== '1') ? t('trade.err.qty') : '')) : '';
    mount(box, html`<div class="ticket stack" style="gap:16px">
      <div class="row-flex between"><div class="row-flex">${mono(sym, name, isC ? 'crypto' : '')}<div><b style="display:block">${name}</b><span class="muted t-small">${sym}</span></div></div><button class="icon-btn" data-close aria-label="${t('common.close')}">${I('x')}</button></div>
      <div class="side" role="group"><button class="buy" data-side="buy" aria-pressed="${side === 'buy'}">${t('trade.buy')}</button><button class="sell" data-side="sell" aria-pressed="${side === 'sell'}" ${pos ? '' : raw('disabled')}>${t('trade.sell')}</button></div>
      <div class="row-flex between"><span class="muted t-small">${t('trade.price')}</span><span>${price ? html`<b class="tnum">${fmt.money(price)}</b> <span class="faint t-xs">${isC ? t('src.coingeckoShort') : t('src.finnhubShort')}, ${fmt.time(p.t || p.at)}</span>` : html`<span class="skel" style="display:inline-block;width:90px;height:16px"></span>`}</span></div>
      <div class="row-flex between"><span class="label">${t(mode === 'usd' ? 'trade.amountUsd' : 'trade.amountUnits', { sym })}</span><div class="seg"><button data-mode="usd" aria-pressed="${mode === 'usd'}">$</button><button data-mode="units" aria-pressed="${mode === 'units'}">${isC ? sym : t('trade.shares')}</button></div></div>
      <div class="amt"><span class="money muted" style="font-size:1.3rem">${mode === 'usd' ? '$' : ''}</span><input id="tk-amt" inputmode="decimal" autocomplete="off" aria-label="${t('trade.amount')}" value="${raw0}" placeholder="0"></div>
      <div class="chips">${side === 'buy' ? [100, 500, 1000].map(x => html`<button class="chip" data-quick="${x}">${fmt.money(x, { d: 0 })}</button>`).concat(html`<button class="chip" data-quick="max">${t('trade.max')}</button>`) : [25, 50, 100].map(x => html`<button class="chip" data-pctq="${x}">${x === 100 ? t('trade.all') : x + '%'}</button>`)}</div>
      <div class="sum">
        <div><span class="muted">${t(mode === 'usd' ? 'trade.estQty' : 'trade.estCost')}</span><b>${q != null ? (mode === 'usd' ? fmt.qty(q) + ' ' + (isC ? sym : t('trade.shares')) : fmt.money(cost)) : '—'}</b></div>
        <div><span class="muted">${t('trade.cashAfter')}</span><b>${cost != null ? fmt.money(side === 'buy' ? v.cash - cost : v.cash + cost) : fmt.money(v.cash)}</b></div>
        ${pos ? html`<div><span class="muted">${t('trade.youOwn')}</span><b>${fmt.qty(pos.q)} ${isC ? sym : ''}</b></div>` : ''}
      </div>
      ${weightAfter != null && weightAfter > 25 ? html`<div class="note warn">${I('alert')}<span>${t('trade.concentration', { pct: fmt.pctPlain(weightAfter, 0) })}</span></div>` : ''}
      ${isC && side === 'buy' ? html`<div class="note">${I('info')}<span>${t('trade.cryptoNote')}</span></div>` : ''}
      ${!isC && !mk.open ? html`<div class="note">${I('clock')}<span>${t('trade.closedNote')}</span></div>` : ''}
      ${err || live ? html`<p class="err" role="alert">${err || live}</p>` : ''}
      <button class="btn ${side === 'buy' ? 'btn-up' : 'btn-danger'} btn-lg btn-block" data-go ${busy || !price || live ? raw('disabled') : ''}>${busy ? t('trade.working') : t(side === 'buy' ? 'trade.confirmBuy' : 'trade.confirmSell', { name })}</button>
      <p class="hint" style="text-align:center">${I('lock', 'sm')} ${t('trade.virtualNote')}</p>
    </div>`);
    const input = box.querySelector('#tk-amt'); if (input && document.activeElement !== input && !busy) { input.focus(); input.setSelectionRange(input.value.length, input.value.length); }
  };
  draw();
  pf.freshPrice(id).then(() => draw());
  const offs = [
    on(box, 'input', '#tk-amt', e => { const pos = e.target.selectionStart; err = ''; draw(); const i2 = box.querySelector('#tk-amt'); i2.focus(); try { i2.setSelectionRange(pos, pos); } catch {} }),
    on(box, 'click', '[data-side]', (e, b) => { side = b.dataset.side; err = ''; draw(); }),
    on(box, 'click', '[data-mode]', (e, b) => { mode = b.dataset.mode; box.querySelector('#tk-amt').value = ''; draw(); }),
    on(box, 'click', '[data-quick]', (e, b) => { const p = market.priceOf(id)?.p; const cash = acct.cash; const usd = b.dataset.quick === 'max' ? Math.floor(cash * 100) / 100 : Math.min(+b.dataset.quick, cash); box.querySelector('#tk-amt').value = mode === 'usd' ? String(usd) : p ? String(+(usd / p).toFixed(6)) : ''; draw(); }),
    on(box, 'click', '[data-pctq]', (e, b) => { const pos = acct.pos[id]; const p = market.priceOf(id)?.p; if (!pos) return; const qq = +b.dataset.pctq === 100 ? pos.q : pos.q * +b.dataset.pctq / 100; box.querySelector('#tk-amt').value = mode === 'usd' ? (p ? String(Math.floor(qq * p * 100) / 100) : '') : String(+qq.toFixed(8)); if (+b.dataset.pctq === 100) box.dataset.all = '1'; else delete box.dataset.all; draw(); }),
    on(box, 'click', '[data-close]', () => m.close()),
    on(box, 'click', '[data-go]', async () => {
      const amt = parseFloat(String(box.querySelector('#tk-amt').value).replace(/[^0-9.]/g, ''));
      if (!(amt > 0)) { err = t('trade.err.amount'); return draw(); }
      busy = true; err = ''; draw();
      const p = await pf.freshPrice(id);
      busy = false;
      if (!p) { err = t('trade.err.price'); return draw(); }
      const pos = acct.pos[id];
      let q = mode === 'usd' ? amt / p.p : amt;
      if (side === 'sell' && pos && (box.dataset.all === '1' || q > pos.q)) q = Math.min(q, pos.q);
      try {
        const tr = pf.trade({ id, side, q, price: p.p });
        m.close();
        toast(t(side === 'buy' ? 'trade.doneBuy' : 'trade.doneSell', { q: fmt.qty(tr.q), sym: isC ? sym : t('trade.shares'), name, total: fmt.money(tr.v) }), { icon: 'check', ms: 3600 });
        if (acct.trades.length === 1) game.addXP(20, 'xp.r.firstTrade', { learning: false });
        onDone?.();
      } catch (e2) { err = t('trade.err.' + (e2.code || 'invalid'), { max: fmt.money(acct.cash) }); draw(); }
    }),
  ];
  const unsub = bus.on('prices', ids => { if (ids.includes(id) && !busy && document.activeElement?.id !== 'tk-amt') draw(); });
  const obs = new MutationObserver(() => { if (!document.body.contains(m.el)) { offs.forEach(f => f()); unsub(); obs.disconnect(); } });
  obs.observe(document.body, { childList: true });
}

function pickAsset(cb){
  const list = market.cryptoCached() || [];
  market.cryptoList().catch(() => {});
  const m = modal({ title: t('trade.pickH'), body: html`<div class="input-group" style="margin-bottom:12px">${I('search')}<label class="sr" for="pk-q">${t('search.placeholder')}</label><input class="input" id="pk-q" placeholder="${t('trade.pickPh')}" autocomplete="off" autofocus></div><div class="rows" id="pk-res" style="max-height:56dvh;overflow:auto"></div>${market.hasKey() ? '' : html`<p class="hint" style="margin-top:12px">${t('trade.pickNoKey')} <a class="link" href="#/settings?s=data">${t('mkt.connectA')}</a></p>`}` });
  const res = m.el.querySelector('#pk-res'); const inp = m.el.querySelector('#pk-q');
  const norm = s => String(s || '').toLowerCase();
  const draw = async () => {
    const q = norm(inp.value.trim());
    const U = await market.universe().catch(() => ({ stocks: [], etfs: [] }));
    const coins = (market.cryptoCached() || list).filter(c => !q || norm(c.n + ' ' + c.sym).includes(q)).slice(0, q ? 8 : 6).map(c => ({ id: c.id, n: c.n, sym: c.sym, c: true }));
    const stocks = market.hasKey() ? U.stocks.concat(U.etfs).filter(s => s.fh && (!q || norm(s.n + ' ' + s.id + ' ' + s.fh).includes(q))).sort((a, b) => (a.pop || 999) - (b.pop || 999)).slice(0, q ? 10 : 8).map(s => ({ id: s.id, n: s.n, sym: s.fh })) : [];
    mount(res, [...coins, ...stocks].length ? [...coins, ...stocks].map(x => html`<button class="rowi" data-pick="${x.id}">${mono(x.sym, x.n, x.c ? 'crypto' : '')}<span class="grow"><span class="title">${x.n}</span><span class="sub">${x.sym}</span></span>${I('chevR', 'flip sm')}</button>`) : html`<p class="muted" style="padding:12px">${t('search.none')}</p>`);
  };
  draw();
  inp.addEventListener('input', draw);
  res.addEventListener('click', e => { const b = e.target.closest('[data-pick]'); if (b) { m.close(); cb(b.dataset.pick); } });
}
