/* People Who Changed Finance: investors, economists, builders and crypto pioneers. */
import { store, t, html, raw, I, mount, on, content, initials } from '../core.js';
import { suggestedPeople } from '../catalog.js';

const KINDS = ['investor', 'economist', 'builder', 'crypto'];
export const years = p => p.born ? (p.died ? `${p.born}–${p.died}` : t('people.born', { y: p.born })) : (p.years || '');

export default async function people(ctx){
  ctx.title(t('nav.people'));
  const P = await content('people');
  if (!ctx.live()) return;
  const all = Object.entries(P.data.items);
  let kind = '', q = '';
  const sugg = suggestedPeople(store.s.profile);
  const norm = s => String(s || '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '');
  mount(ctx.el, html`
    <div class="ph"><div class="ph-text"><h1 class="t-h1">${t('people.title')}</h1><p class="ph-sub">${t('people.sub', { n: all.length })}</p></div></div>
    ${!P.full && document.documentElement.lang !== 'en' ? html`<div class="note info translate-note">${I('translate')}<span>${t('tr.partial')}</span></div>` : ''}
    <div class="row-flex" style="margin-bottom:14px;align-items:stretch"><div class="input-group" style="flex:1;max-width:380px">${I('search')}<label class="sr" for="pp-q">${t('people.search')}</label><input class="input" id="pp-q" placeholder="${t('people.search')}"></div></div>
    <div class="chips scroll" style="margin-bottom:20px" role="group"><button class="chip" data-kind="" aria-pressed="true">${t('common.all')}</button>${KINDS.map(k => html`<button class="chip" data-kind="${k}" aria-pressed="false">${t('people.kind.' + k)}</button>`)}</div>
    ${store.s.profile.onboarded && !store.s.profile.skipped ? html`<section style="margin-bottom:28px"><h2 class="t-h2" style="margin-bottom:12px">${t('people.forYou')}</h2><div class="people">${sugg.map(id => P.data.items[id] && card([id, P.data.items[id]]))}</div></section>` : ''}
    <h2 class="t-h2" style="margin-bottom:12px" id="pp-all-h">${t('people.everyone')}</h2>
    <div class="people" id="pp-grid"></div>
    <p class="src" style="margin-top:24px">${t('people.note')}</p>`);
  function card([id, p]){
    return html`<a class="person" href="#/people/${id}"><div class="pp"><span class="portrait">${initials(p.name)}</span><span><b style="display:block">${p.name}</b><span class="muted t-small">${years(p)}</span></span></div><p class="tl2">${p.tagline}</p><div class="row-flex" style="gap:6px">${(p.kind || []).map(k => html`<span class="tag">${t('people.kind.' + k)}</span>`)}${store.s.seen.people.includes(id) ? html`<span class="tag up">${I('check', 'sm')}${t('people.seen')}</span>` : ''}</div></a>`;
  }
  const draw = () => {
    const nq = norm(q);
    const list = all.filter(([, p]) => (!kind || (p.kind || []).includes(kind)) && (!nq || norm(p.name + ' ' + p.tagline).includes(nq)));
    mount(ctx.el.querySelector('#pp-grid'), list.length ? list.map(card) : html`<p class="muted">${t('search.none')}</p>`);
  };
  draw();
  ctx.add(on(ctx.el, 'click', '[data-kind]', (e, b) => { kind = b.dataset.kind; ctx.el.querySelectorAll('[data-kind]').forEach(x => x.setAttribute('aria-pressed', String(x === b))); draw(); }));
  ctx.add(on(ctx.el, 'input', '#pp-q', e => { q = e.target.value; draw(); }));
}
