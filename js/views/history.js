/* Financial history: from the first money to today, one expandable story at a time. */
import { store, t, html, raw, I, mount, on, content, toast, fmt } from '../core.js';
import * as game from '../game.js';
import * as ai from '../ai.js';

const CATS = ['money', 'banking', 'stocks', 'crash', 'rules', 'tech', 'crypto'];
const CAT_ICON = { money: 'coin', banking: 'bank', stocks: 'markets', crash: 'trendDown', rules: 'scale', tech: 'layers', crypto: 'chain' };

export default async function history(ctx){
  ctx.title(t('nav.history'));
  const H = await content('history');
  if (!ctx.live()) return;
  const { eras = {}, items = {} } = H.data;
  const all = Object.entries(items).sort((a, b) => a[1].y - b[1].y || String(a[1].md || '').localeCompare(String(b[1].md || '')));
  let cat = '', popOnly = false;
  const openId = ctx.params.id || '';
  const eraIds = [...new Set(all.map(([, e]) => e.era))];
  mount(ctx.el, html`
    <div class="ph"><div class="ph-text"><h1 class="t-h1">${t('hist.title')}</h1><p class="ph-sub">${t('hist.sub', { n: all.length })}</p></div></div>
    ${!H.full && document.documentElement.lang !== 'en' ? html`<div class="note info translate-note">${I('translate')}<span>${t('tr.partial')}</span></div>` : ''}
    <div class="chips scroll" style="margin-bottom:10px" role="group" aria-label="${t('hist.filter')}"><button class="chip" data-cat="" aria-pressed="true">${t('common.all')}</button>${CATS.map(c => html`<button class="chip" data-cat="${c}" aria-pressed="false">${I(CAT_ICON[c], 'sm')}${t('hist.cat.' + c)}</button>`)}<button class="chip" data-pop aria-pressed="false">${I('trendUp', 'sm')}${t('hist.pop')}</button></div>
    <div class="chips scroll" style="margin-bottom:6px" aria-label="${t('hist.eras')}">${eraIds.map(e => html`<a class="chip" href="#/history?s=${e}" data-era="${e}">${eras[e]?.title || e}</a>`)}</div>
    <div class="tl" id="tl"></div>
    <p class="src" style="margin-top:24px">${t('hist.note')}</p>`);
  const evHTML = ([id, e]) => html`<div class="ev ${e.pop ? 'pop' : ''}" id="ev-${id}"><div class="yr">${e.date}</div><div class="card"><details ${id === openId ? raw('open') : ''} data-ev="${id}">
    <summary><span class="grow"><span class="t-h3" style="display:block">${e.title}</span><span class="sub">${e.what.length > 140 ? e.what.slice(0, 138).replace(/\s+\S*$/, '') + '…' : e.what}</span><span class="row-flex" style="gap:6px;margin-top:8px"><span class="tag">${I(CAT_ICON[e.cat] || 'info', 'sm')}${t('hist.cat.' + e.cat)}</span>${e.pop ? html`<span class="tag gold">${t('hist.popTag')}</span>` : ''}</span></span>${I('chevD', 'chev')}</summary>
    <div class="ev-b">
      <div class="full"><h4>${t('hist.what')}</h4><p>${e.what}</p></div>
      <div><h4>${t('hist.why')}</h4><p>${e.why}</p></div>
      <div><h4>${t('hist.change')}</h4><p>${e.change}</p></div>
      <div class="lesson-line">${I('bulb')}<span><b>${t('hist.lesson')}</b> ${e.lesson}</span></div>
      <div class="full row-flex"><button class="btn btn-secondary btn-sm" data-ask-ev="${id}">${I('ai', 'sm')}${t('hist.askAI')}</button><button class="btn btn-ghost btn-sm" data-save-ev="${id}" aria-pressed="${store.s.saved.events.includes(id)}">${I('bookmark', 'sm')}${t(store.s.saved.events.includes(id) ? 'common.saved' : 'common.save')}</button>${e.link ? html`<a class="btn btn-ghost btn-sm" href="#/lesson/${e.link}">${I('learn', 'sm')}${t('hist.relatedLesson')}</a>` : ''}</div>
    </div></details></div></div>`;
  const draw = () => {
    const list = all.filter(([, e]) => (!cat || e.cat === cat) && (!popOnly || e.pop));
    const byEra = eraIds.map(er => [er, list.filter(([, e]) => e.era === er)]).filter(([, l]) => l.length);
    mount(ctx.el.querySelector('#tl'), byEra.length ? byEra.map(([er, l]) => html`<section id="era-${er}"><div class="tl-era"><h2 class="t-h2">${eras[er]?.title || er}</h2>${eras[er]?.p ? html`<p>${eras[er].p}</p>` : ''}</div>${l.map(evHTML)}</section>`) : html`<p class="muted">${t('search.none')}</p>`);
  };
  draw();
  if (openId) { const el = document.getElementById('ev-' + openId); if (el) { el.scrollIntoView({ block: 'center' }); game.seen('events', openId); } }
  const s = ctx.query.get('s'); if (s && !openId) document.getElementById('era-' + s)?.scrollIntoView({ block: 'start' });
  ctx.add(on(ctx.el, 'click', '[data-cat]', (e, b) => { cat = b.dataset.cat; ctx.el.querySelectorAll('[data-cat]').forEach(x => x.setAttribute('aria-pressed', String(x === b))); draw(); }));
  ctx.add(on(ctx.el, 'click', '[data-pop]', (e, b) => { popOnly = !popOnly; b.setAttribute('aria-pressed', String(popOnly)); draw(); }));
  ctx.add(on(ctx.el, 'click', '[data-era]', (e, a) => { e.preventDefault(); if (cat || popOnly) { cat = ''; popOnly = false; ctx.el.querySelectorAll('[data-cat],[data-pop]').forEach(x => x.setAttribute('aria-pressed', String(x.dataset.cat === ''))); draw(); } document.getElementById('era-' + a.dataset.era)?.scrollIntoView({ behavior: 'smooth', block: 'start' }); }));
  const onToggle = e => { const d = e.target; if (d.matches?.('details[data-ev]') && d.open) { game.seen('events', d.dataset.ev); game.goalDone('history'); } };
  ctx.el.addEventListener('toggle', onToggle, true);
  ctx.add(() => ctx.el.removeEventListener('toggle', onToggle, true));
  ctx.add(on(ctx.el, 'click', '[data-ask-ev]', (e, b) => { const ev = items[b.dataset.askEv]; const panel = ai.openDrawer({ label: ev.title, kind: 'event', text: `Historical event (${ev.date}): ${ev.title}. ${ev.what} ${ev.why}`, suggestions: [t('ai.sug.whyEvent'), t('ai.sug.again'), t('ai.sug.eventLesson')] }); }));
  ctx.add(on(ctx.el, 'click', '[data-save-ev]', (e, b) => { const id = b.dataset.saveEv, list = store.s.saved.events, k = list.indexOf(id); if (k >= 0) list.splice(k, 1); else list.push(id); store.save(); b.setAttribute('aria-pressed', String(k < 0)); b.lastChild.textContent = t(k >= 0 ? 'common.save' : 'common.saved'); toast(t(k >= 0 ? 'common.unsaved' : 'common.savedToast'), { icon: 'bookmark' }); }));
}
