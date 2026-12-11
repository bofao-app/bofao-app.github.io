/* The personal dashboard: adapts to what each person told Bofao during onboarding. */
import { store, t, tp, html, raw, I, mount, on, fmt, content, mono, chg, dayKey, hashStr, toast, copyText } from '../core.js';
import * as market from '../market.js';
import * as pf from '../portfolio.js';
import * as game from '../game.js';
import * as ai from '../ai.js';
import { sparkline } from '../charts.js';
import { nextLessons, suggestedPeople, persona, pathOf } from '../catalog.js';
import { dailyBank } from './learn.js';

const ACT_ICON = { lesson: 'learn', trade: 'swap', badge: 'medal', level: 'trophy', daily: 'calendar', challenge: 'target', joined: 'star', reset: 'refresh' };
const TOPICS = [['interest-rates', 'topic.rates'], ['inflation', 'topic.inflation'], ['bitcoin', 'topic.halving'], ['diversification', 'topic.diversify'], ['candlesticks', 'topic.candles'], ['compound-interest', 'topic.compound']];

export default async function dashboard(ctx){
  ctx.title(t('nav.home'));
  const s = store.s, p = s.profile;
  const h = new Date().getHours();
  const greet = t(h < 5 ? 'dash.hiEvening' : h < 12 ? 'dash.hiMorning' : h < 18 ? 'dash.hiAfternoon' : 'dash.hiEvening', { name: p.name || '' }).replace(/,\s*$/, '').replace(/\s+([.!])$/, '$1');
  const mk = market.usMarket();
  mount(ctx.el, html`
    <div class="hello">
      <div><h1 class="t-h1">${greet}</h1><p class="muted" style="margin-top:6px">${fmt.date(Date.now(), { weekday: 'long', month: 'long', day: 'numeric' })}</p></div>
      <div class="mkt-status"><span class="live-dot ${mk.open ? '' : 'off'}"></span>${t(mk.open ? 'mkt.usOpen' : mk.holiday ? 'mkt.usHoliday' : 'mkt.usClosed')}<span class="faint">${t('mkt.crypto247')}</span></div>
    </div>
    ${p.skipped ? html`<div class="note gold" style="margin-bottom:18px">${I('compass')}<div class="grow"><b>${t('dash.personalizeH')}</b> ${t('dash.personalizeP')}</div><a class="btn btn-primary btn-sm" href="#/start">${t('dash.personalizeA')}</a></div>` : ''}
    <div class="grid g-dash"><div class="stack" id="d-left"></div><div class="stack" id="d-right"></div></div>`);

  const [L, H, P, U] = await Promise.all([
    content('lessons').catch(() => null), content('history').catch(() => null), content('people').catch(() => null), market.universe().catch(() => ({ stocks: [], etfs: [] })),
  ]);
  if (!ctx.live()) return;
  const lessons = L?.data.items || {};
  ai.setLessonTitles(Object.fromEntries(Object.entries(lessons).map(([k, v]) => [k, v.title])));
  const per = persona(p);
  const popular = U.stocks.slice().sort((a, b) => (a.pop || 999) - (b.pop || 999)).slice(0, 8);
  const watch = s.watch.lists[0].items.slice(0, 8);
  let mTab = (p.interests || []).some(x => x === 'crypto' || x === 'bitcoin') ? 'crypto' : watch.length ? 'watch' : 'crypto';

  /* ----- Panels ----- */
  const accountP = () => {
    const v = pf.value(); const n = Object.keys(pf.account().pos).length;
    return html`<section class="panel acct" id="p-acct" aria-labelledby="acct-h">
      <div class="acct-top"><div><h2 class="t-small muted" id="acct-h" style="font-weight:600">${t('practice.account')}</h2><div class="money money-xl" style="margin-top:6px">${fmt.money(v.total)}</div>
        <div class="row-flex" style="margin-top:10px">${chg(v.pct, 'chg-pill ' + (v.pct > 0 ? 'up' : v.pct < 0 ? 'down' : ''))}<span class="muted t-small">${fmt.money(v.change, { sign: true, d: 2 })} ${t('practice.sinceStart')}</span></div></div>
        <span class="virtual-badge">${I('lock', 'sm')}${t('practice.virtual')}</span></div>
      <div class="acct-figs"><div>${t('practice.cash')}<b>${fmt.money(v.cash)}</b></div><div>${t('practice.invested')}<b>${fmt.money(v.invested)}</b></div><div>${t('practice.holdings')}<b>${n}</b></div></div>
      <div class="row-flex"><a class="btn btn-primary btn-sm" href="#/practice?trade=1">${I('plus', 'sm')}${t('practice.newTrade')}</a><a class="btn btn-secondary btn-sm" href="#/practice">${t('practice.open')}</a></div>
    </section>`;
  };
  const coinRow = c => html`<a class="rowi" href="#/asset/${encodeURIComponent(c.id)}">${mono(c.sym, c.n, 'crypto')}<span class="grow"><span class="title">${c.n}</span><span class="sub">${c.sym}</span></span><span style="width:90px" class="hide-sm">${raw(sparkline(c.spark))}</span><span class="end"><span class="tnum" style="display:block;font-weight:600">${fmt.money(c.price)}</span>${chg(c.chg24, 't-small')}</span></a>`;
  const assetRow = id => {
    const a = market.lookup(id); if (!a) return '';
    const pr = market.priceOf(id);
    const isC = market.isCrypto(id); const c = isC ? market.coins.get(id) : null;
    return html`<a class="rowi" href="#/asset/${encodeURIComponent(id)}">${mono(isC ? (c?.sym || a.sym) : (a.fh || a.id), market.assetName(a), isC ? 'crypto' : '')}<span class="grow"><span class="title">${market.assetName(a)}</span><span class="sub">${isC ? (c?.sym || '') : (a.fh || a.id)}</span></span><span class="end">${pr ? html`<span class="tnum" style="display:block;font-weight:600">${fmt.money(pr.p)}</span>${chg(pr.pct, 't-small')}` : html`<span class="muted t-small">${isC ? '—' : t('mkt.noLive')}</span>`}</span></a>`;
  };
  const marketP = () => {
    const list = market.cryptoCached();
    return html`<section class="panel flush" id="p-mkt" aria-labelledby="mkt-h">
      <div class="panel-h"><h2 class="t-h3" id="mkt-h">${I('markets')}${t('dash.market')}</h2><a href="#/markets">${t('common.seeAll')}</a></div>
      <div class="tabs" style="padding-inline:20px;margin-bottom:0" role="tablist">
        ${['crypto', 'watch', 'indexes'].map(k => html`<button role="tab" aria-selected="${mTab === k}" data-mtab="${k}">${t('dash.mtab.' + k)}</button>`)}
      </div>
      ${mTab === 'crypto' ? html`<div class="rows">${list ? list.slice(0, 6).map(coinRow) : raw('<div style="padding:16px 20px">' + Array(4).fill('<div class="skel" style="height:38px;margin:8px 0"></div>').join('') + '</div>')}</div>
        <div class="src" style="padding:10px 20px 16px">${t('src.coingecko')}${market.cryptoUpdatedAt() ? ', ' + fmt.time(market.cryptoUpdatedAt()) : ''}</div>`
      : mTab === 'watch' ? (watch.length ? html`<div class="rows">${watch.map(assetRow)}</div>${!market.hasKey() && watch.some(id => !market.isCrypto(id)) ? html`<div class="note" style="margin:8px 20px 18px">${I('key')}<span>${t('mkt.connectNote')} <a class="link" href="#/settings?s=data">${t('mkt.connectA')}</a></span></div>` : html`<div style="height:12px"></div>`}`
        : html`<div class="empty">${raw('')}<p>${t('dash.watchEmpty')}</p><a class="btn btn-secondary btn-sm" href="#/markets">${t('dash.watchBrowse')}</a></div>`)
      : html`<div id="tv-idx" style="padding:8px 12px 4px;min-height:86px"></div><div class="src" style="padding:4px 20px 16px">${t('src.tradingview')} <a href="https://www.tradingview.com/" target="_blank" rel="noopener nofollow">TradingView</a></div>`}
    </section>`;
  };
  const lessonsP = () => {
    const next = nextLessons(p, s.learn.done, 3);
    const done = Object.keys(s.learn.done).length;
    return html`<section class="panel" aria-labelledby="ls-h">
      <div class="panel-h"><h2 class="t-h3" id="ls-h">${I('learn')}${t(done ? 'dash.continueH' : 'dash.recH')}</h2><a href="#/learn">${t('dash.allLessons')}</a></div>
      ${next.length ? html`<div class="rows">${next.map((id, k) => { const l = lessons[id]; const pth = pathOf(id); return html`<a class="rowi" href="#/lesson/${id}"><span class="mono" style="--mc:${k === 0 ? 'var(--ink)' : 'var(--surface-2)'};color:${k === 0 ? 'var(--gold)' : 'var(--text-2)'};border:1px solid var(--line)">${I(pth?.icon || 'learn', 'sm')}</span><span class="grow"><span class="title">${l?.title || id}</span><span class="sub">${t('path.' + pth?.id)}, ${t('learn.mins', { n: l?.mins || 5 })}</span></span>${k === 0 ? html`<span class="btn btn-primary btn-sm">${t(done ? 'learn.continue' : 'learn.start')}</span>` : raw('')}</a>`; })}</div>`
        : html`<p class="muted">${t('dash.allDone')}</p>`}
    </section>`;
  };
  const popularP = () => html`<section class="panel flush" aria-labelledby="pop-h">
    <div class="panel-h"><h2 class="t-h3" id="pop-h">${I('building')}${t('dash.popular')}</h2>${market.hasKey() ? html`<a href="#/markets">${t('common.seeAll')}</a>` : html`<a href="#/settings?s=data">${t('mkt.connectA')}</a>`}</div>
    <div class="rows" id="pop-rows">${popular.map(a => assetRow(a.id))}</div>
    <div class="src" style="padding:10px 20px 16px">${market.hasKey() ? t('src.finnhub') : t('mkt.pricesNeedKey')}</div>
  </section>`;
  const progressP = () => {
    const lv = game.level(), st = game.streak(), tx = game.todayXP(), tg = game.dailyTarget();
    const r = 26, c = 2 * Math.PI * r, f = Math.min(1, tx / tg);
    return html`<section class="panel" aria-labelledby="pr-h"><h2 class="sr" id="pr-h">${t('nav.progress')}</h2>
      <div class="prog">
        <svg width="64" height="64" viewBox="0 0 64 64" class="ring" aria-hidden="true"><circle class="tr" cx="32" cy="32" r="${r}" fill="none" stroke-width="6"/><circle class="fg" cx="32" cy="32" r="${r}" fill="none" stroke-width="6" stroke-linecap="round" stroke-dasharray="${c}" stroke-dashoffset="${c * (1 - f)}"/></svg>
        <div class="grow"><div class="lvl">${t('level.short', { n: lv.n })}</div><div class="lvl-name">${lv.name}</div><div class="t-small muted">${t(tx >= tg ? 'dash.goalMet' : 'dash.todayXP', { n: tx, goal: tg })}</div></div>
        <a class="pill-stat streak" href="#/progress">${I('flame')}<span>${tp('streak.days', st)}</span></a>
      </div>
      <div style="margin-top:16px"><div class="row-flex between t-xs muted" style="margin-bottom:6px"><span>${t('xp.total', { n: fmt.num(lv.xp) })}</span><span>${lv.next ? t('xp.toNext', { n: fmt.num(lv.next - lv.xp) }) : t('xp.max')}</span></div><div class="bar gold"><i style="width:${lv.pct}%"></i></div></div>
    </section>`;
  };
  const goalsP = () => html`<section class="panel" aria-labelledby="gl-h"><div class="panel-h"><h2 class="t-h3" id="gl-h">${I('target')}${t('dash.goals')}</h2></div>
    <div class="goal-list">${game.goals().map(g => html`<a class="goal ${g.done ? 'done' : ''}" href="#/${g.href}"><span class="gk">${I('check', 'sm')}</span><span class="gt">${t('goal.' + g.id)}</span></a>`)}</div></section>`;
  const bank = dailyBank(lessons);
  const dq = game.dailyPick(bank);
  const dailyP = () => {
    if (!dq) return '';
    const ans = game.today().q;
    return html`<section class="panel daily-q" id="p-daily" aria-labelledby="dq-h"><div class="panel-h"><h2 class="t-h3" id="dq-h">${I('calendar')}${t('dash.daily')}</h2><span class="tag gold">+25 XP</span></div>
      <p style="font-weight:600">${dq.q}</p>
      <div class="opts">${dq.a.map((o, k) => html`<button class="opt ${ans ? (k === dq.c ? 'correct' : k === ans.pick ? 'wrong' : '') : ''}" data-dq="${k}" ${ans ? raw('disabled') : ''}><span class="ol">${String.fromCharCode(65 + k)}</span><span>${o}</span></button>`)}</div>
      ${ans ? html`<div class="explain"><b>${t(ans.ok ? 'quiz.right' : 'quiz.wrong')}</b> ${dq.e}</div><div class="row-flex" style="margin-top:12px"><button class="btn btn-secondary btn-sm" data-share-daily>${I('share', 'sm')}${t('dash.shareDaily')}</button><a class="btn btn-ghost btn-sm" href="#/lesson/${dq.lesson}">${t('dash.dailyLesson')}</a></div>` : ''}
    </section>`;
  };
  const histP = () => {
    const items = H ? Object.entries(H.data.items) : [];
    if (!items.length) return '';
    const md = dayKey().slice(5);
    const match = items.filter(([, e]) => e.md === md);
    const [id, ev] = match.length ? match[0] : items[hashStr(dayKey()) % items.length];
    return html`<section class="panel" aria-labelledby="hi-h"><div class="panel-h"><h2 class="t-h3" id="hi-h">${I('history')}${t(match.length ? 'dash.onThisDay' : 'dash.fromHistory')}</h2><a href="#/history">${t('nav.history')}</a></div>
      <div class="money money-md" style="color:var(--gold-ink)">${ev.date}</div><h3 class="t-h3" style="margin:4px 0 6px">${ev.title}</h3><p class="muted t-small">${ev.why}</p>
      <a class="link t-small" href="#/history/${id}" style="display:inline-block;margin-top:10px">${t('dash.readStory')}</a></section>`;
  };
  const personP = () => {
    if (!P) return '';
    const ids = suggestedPeople(p); const id = ids.find(x => !s.seen.people.includes(x)) || ids[0]; const x = P.data.items[id];
    if (!x) return '';
    return html`<section class="panel" aria-labelledby="pp-h"><div class="panel-h"><h2 class="t-h3" id="pp-h">${I('people')}${t('dash.study')}</h2><a href="#/people">${t('nav.people')}</a></div>
      <a class="row-flex" href="#/people/${id}" style="text-decoration:none;gap:14px;align-items:flex-start"><span class="portrait">${x.name.split(' ').map(w => w[0]).slice(0, 2).join('')}</span><span><b style="display:block">${x.name}</b><span class="muted t-small">${x.tagline}</span></span></a></section>`;
  };
  const activityP = () => {
    const acts = s.activity.slice(-6).reverse();
    return html`<section class="panel" aria-labelledby="ac-h"><div class="panel-h"><h2 class="t-h3" id="ac-h">${I('clock')}${t('dash.activity')}</h2></div>
      ${acts.length ? html`<div class="rows">${acts.map(a => html`<div class="rowi" style="padding-inline:0">${I(ACT_ICON[a.type] || 'info', 'sm')}<span class="grow"><span class="title" style="font-weight:520;font-size:.92rem">${actText(a, lessons)}</span></span><span class="t-xs faint">${fmt.rel(a.t)}</span></div>`)}</div>` : html`<p class="muted t-small">${t('dash.noActivity')}</p>`}</section>`;
  };
  const askP = () => html`<section class="panel tint" aria-labelledby="ask-h"><h2 class="t-h3" id="ask-h" style="display:flex;gap:8px;align-items:center">${I('ai')}${t('ai.ask')}</h2><p class="muted t-small" style="margin:6px 0 12px">${t('dash.askP')}</p>
    <form class="row-flex" data-ask style="flex-wrap:nowrap"><label class="sr" for="dash-ask">${t('ai.placeholder')}</label><input class="input" id="dash-ask" maxlength="500" placeholder="${t('ai.placeholder')}"><button class="btn btn-primary" aria-label="${t('ai.send')}">${I('send')}</button></form>
    <div class="topic-list" style="margin-top:14px">${TOPICS.map(([id, k]) => html`<a class="chip" href="#/lesson/${id}">${t(k)}</a>`)}</div></section>`;

  const leftOrder = per === 'trader' ? ['acct', 'mkt', 'lessons', 'popular'] : per === 'crypto' ? ['mkt', 'acct', 'lessons', 'popular'] : ['lessons', 'acct', 'mkt', 'popular'];
  const LEFT = { acct: accountP, mkt: marketP, lessons: lessonsP, popular: popularP };
  const left = ctx.el.querySelector('#d-left'), right = ctx.el.querySelector('#d-right');
  const drawLeft = () => { mount(left, leftOrder.map(k => LEFT[k]())); if (mTab === 'indexes') embedIdx(); };
  const drawRight = () => mount(right, [progressP(), goalsP(), dailyP(), askP(), histP(), personP(), activityP()]);
  function embedIdx(){
    market.tvEmbed(ctx.el.querySelector('#tv-idx'), 'tickers', { symbols: [{ proName: 'FOREXCOM:SPXUSD', title: 'S&P 500' }, { proName: 'FOREXCOM:NSXUSD', title: 'Nasdaq 100' }, { proName: 'FOREXCOM:DJI', title: 'Dow 30' }], showSymbolLogo: false }, 78);
  }
  drawLeft(); drawRight();

  /* ----- Live data ----- */
  ctx.add(market.watchCrypto());
  const ids = [...new Set([...popular.map(a => a.id), ...watch, ...Object.keys(pf.account().pos)])];
  if (market.hasKey()) { market.stockQuotes(ids.filter(id => !market.isCrypto(id))).catch(() => {}); ctx.add(market.liveStocks(ids)); }
  let pend = 0;
  const redrawLive = () => { if (pend) return; pend = setTimeout(() => { pend = 0; if (!ctx.live()) return; pf.record(); const a = left.querySelector('#p-acct'); const focus = document.activeElement; drawLeft(); if (focus?.id && document.getElementById(focus.id)) document.getElementById(focus.id).focus(); }, 600); };
  ctx.on('prices', redrawLive); ctx.on('crypto', redrawLive);
  ctx.on('theme', () => { if (mTab === 'indexes') embedIdx(); });
  ctx.add(() => clearTimeout(pend));

  ctx.add(on(ctx.el, 'click', '[data-mtab]', (e, b) => { mTab = b.dataset.mtab; drawLeft(); ctx.el.querySelector(`[data-mtab="${mTab}"]`)?.focus(); }));
  ctx.add(on(ctx.el, 'click', '[data-dq]', (e, b) => {
    if (game.today().q) return;
    const k = +b.dataset.dq; game.answerDaily(dq.id, k, k === dq.c); drawRight();
  }));
  ctx.add(on(ctx.el, 'click', '[data-share-daily]', async () => {
    const ans = game.today().q; if (!ans) return;
    const text = t('dash.shareText', { date: fmt.date(Date.now()), result: t(ans.ok ? 'dash.shareRight' : 'dash.shareWrong'), streak: game.streak(), url: location.origin + location.pathname });
    if (navigator.share) { try { await navigator.share({ text }); return; } catch {} }
    toast(t(await copyText(text) ? 'common.copied' : 'common.copyFail'), { icon: 'copy' });
  }));
  ctx.add(on(ctx.el, 'submit', '[data-ask]', e => {
    e.preventDefault(); const v = ctx.el.querySelector('#dash-ask').value.trim(); if (!v) return;
    const panel = ai.openDrawer(); panel.send(v);
  }));
  ctx.on('store', () => { if (!ctx.live()) return; });
}

export function actText(a, lessons){
  switch (a.type) {
    case 'lesson': return t('act.lesson', { title: lessons?.[a.id]?.title || a.id });
    case 'trade': return t(a.side === 'buy' ? 'act.buy' : 'act.sell', { q: fmt.qty(a.q), name: a.n || a.a, price: fmt.money(a.p) });
    case 'badge': return t('act.badge', { name: t('badge.' + a.id) });
    case 'level': return t('act.level', { n: a.n, name: t('level.' + a.n) });
    case 'daily': return t(a.ok ? 'act.dailyRight' : 'act.dailyTried');
    case 'challenge': return t('act.challenge', { name: t('ch.' + a.id) });
    case 'joined': return t('act.joined');
    case 'reset': return t('act.reset');
    default: return a.type;
  }
}
