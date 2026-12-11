/* Glossary: every key term from the lessons, plus a few more, in plain words. */
import { store, t, html, raw, I, mount, on, content, toast } from '../core.js';
import * as ai from '../ai.js';

export default async function glossary(ctx){
  ctx.title(t('learn.glossary'));
  const G = await content('glossary');
  if (!ctx.live()) return;
  const items = Object.entries(G.data.items).sort((a, b) => a[1].term.localeCompare(b[1].term));
  let q = ctx.query.get('q') || '', letter = '';
  const norm = s => String(s).toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '');
  const letters = [...new Set(items.map(([, g]) => norm(g.term)[0]).filter(c => /[a-z]/.test(c)))];
  mount(ctx.el, html`
    <nav class="crumbs"><a href="#/learn">${t('nav.learn')}</a>${I('chevR', 'flip sm')}<span>${t('learn.glossary')}</span></nav>
    <div class="ph"><div class="ph-text"><h1 class="t-h1">${t('learn.glossary')}</h1><p class="ph-sub">${t('gloss.sub', { n: items.length })}</p></div></div>
    ${!G.full && document.documentElement.lang !== 'en' ? html`<div class="note info translate-note">${I('translate')}<span>${t('tr.partial')}</span></div>` : ''}
    <div class="row-flex" style="margin-bottom:16px;align-items:stretch"><div class="input-group" style="flex:1;max-width:420px">${I('search')}<label class="sr" for="g-q">${t('gloss.search')}</label><input class="input" id="g-q" placeholder="${t('gloss.search')}" value="${q}"></div></div>
    ${letters.length > 5 ? html`<div class="chips scroll" style="margin-bottom:18px"><button class="chip" data-l="" aria-pressed="true">${t('common.all')}</button>${letters.map(l => html`<button class="chip" data-l="${l}" aria-pressed="false">${l.toUpperCase()}</button>`)}</div>` : ''}
    <div class="gloss" id="g-list"></div>`);
  const draw = () => {
    const nq = norm(q);
    const list = items.filter(([, g]) => (!letter || norm(g.term)[0] === letter) && (!nq || norm(g.term + ' ' + g.def).includes(nq)));
    mount(ctx.el.querySelector('#g-list'), list.length ? list.map(([id, g]) => html`<div class="gi" id="term-${id}"><div class="row-flex between"><b>${g.term}</b><span class="row-flex" style="gap:2px"><button class="icon-btn" style="width:32px;height:32px" data-save-term="${id}" aria-pressed="${store.s.saved.terms.includes(id)}" aria-label="${t('common.save')}" title="${t('common.save')}">${I('bookmark', 'sm')}</button><button class="icon-btn" style="width:32px;height:32px" data-explain="${g.term}" aria-label="${t('gloss.explain')}" title="${t('gloss.explain')}">${I('ai', 'sm')}</button></span></div><p>${g.def}</p>${g.lesson ? html`<a class="link t-small" href="#/lesson/${g.lesson}">${t('gloss.inLesson')}</a>` : ''}</div>`) : html`<p class="muted">${t('search.none')}</p>`);
  };
  draw();
  ctx.add(on(ctx.el, 'input', '#g-q', e => { q = e.target.value; draw(); }));
  ctx.add(on(ctx.el, 'click', '[data-l]', (e, b) => { letter = b.dataset.l; ctx.el.querySelectorAll('[data-l]').forEach(x => x.setAttribute('aria-pressed', String(x === b))); draw(); }));
  ctx.add(on(ctx.el, 'click', '[data-explain]', (e, b) => { const panel = ai.openDrawer({ label: b.dataset.explain, kind: 'term', text: '' }); panel.send(t('gloss.explainQ', { term: b.dataset.explain })); }));
  ctx.add(on(ctx.el, 'click', '[data-save-term]', (e, b) => { const id = b.dataset.saveTerm, list = store.s.saved.terms, k = list.indexOf(id); if (k >= 0) list.splice(k, 1); else list.push(id); store.save(); b.setAttribute('aria-pressed', String(k < 0)); toast(t(k >= 0 ? 'common.unsaved' : 'common.savedToast'), { icon: 'bookmark' }); }));
}
