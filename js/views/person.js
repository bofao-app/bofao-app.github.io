/* One person's profile. History and current information are kept clearly apart. */
import { store, t, html, raw, I, mount, on, content, toast, fmt, initials } from '../core.js';
import * as game from '../game.js';
import * as ai from '../ai.js';
import { years } from './people.js';

export default async function person(ctx){
  const id = ctx.params.id;
  const P = await content('people');
  if (!ctx.live()) return;
  const p = P.data.items[id];
  if (!p) { mount(ctx.el, html`<div class="empty" style="padding-top:60px"><div class="em-ico">${I('people')}</div><div class="t-h3">${t('people.notFound')}</div><a class="btn btn-primary" href="#/people">${t('people.title')}</a></div>`); return; }
  ctx.title(p.name);
  game.seen('people', id); game.goalDone('people');
  const translated = document.documentElement.lang === 'en' || P.tr(id);
  ctx.setAI({ label: p.name, kind: 'person', text: `Person: ${p.name} (${years(p)}). ${p.tagline}. ${p.bio} Philosophy: ${p.philosophy}`.slice(0, 2400), suggestions: [t('ai.sug.learnFrom', { name: p.name }), t('ai.sug.philosophy', { name: p.name }), t('ai.sug.apply', { name: p.name })] });
  const saved = () => store.s.saved.people.includes(id);
  const list = (arr, ic = 'check') => html`<ul class="prof-list">${arr.map(x => html`<li>${I(ic, 'sm')}<span>${x}</span></li>`)}</ul>`;
  mount(ctx.el, html`
    <nav class="crumbs"><a href="#/people">${t('people.title')}</a></nav>
    ${!translated ? html`<div class="note info translate-note">${I('translate')}<span>${t('tr.profile')}</span></div>` : ''}
    <div class="prof">
      <article>
        <div class="prof-h"><span class="portrait lg">${initials(p.name)}</span><div><h1 class="t-h1">${p.name}</h1><p class="muted" style="margin-top:4px">${years(p)}${p.cc ? ', ' + fmt.region(p.cc) : ''}</p><div class="row-flex" style="gap:6px;margin-top:10px">${(p.kind || []).map(k => html`<span class="tag">${t('people.kind.' + k)}</span>`)}</div></div></div>
        <p class="t-lead">${p.tagline}</p>
        <div class="row-flex" style="margin-top:16px"><button class="btn btn-secondary btn-sm" data-save aria-pressed="${saved()}">${I('bookmark', 'sm')}<span>${t(saved() ? 'common.saved' : 'common.save')}</span></button><button class="btn btn-secondary btn-sm" data-act="ask">${I('ai', 'sm')}${t('people.askAI')}</button></div>
        <section class="prof-sec"><h2>${t('people.bio')}</h2><p>${p.bio}</p></section>
        ${p.background ? html`<section class="prof-sec"><h2>${t('people.background')}</h2><p>${p.background}</p></section>` : ''}
        ${p.career?.length ? html`<section class="prof-sec"><h2>${t('people.career')}</h2><ol class="decisions" style="list-style:none">${p.career.map(([y, s]) => html`<li><span class="yr">${y}</span><span>${s}</span></li>`)}</ol></section>` : ''}
        ${p.accomplishments?.length ? html`<section class="prof-sec"><h2>${t('people.accomplishments')}</h2>${list(p.accomplishments, 'trophy')}</section>` : ''}
        ${p.philosophy ? html`<section class="prof-sec"><h2>${t('people.philosophy')}</h2><p>${p.philosophy}</p></section>` : ''}
        ${p.lessons?.length ? html`<section class="prof-sec"><h2>${t('people.lessons')}</h2>${list(p.lessons, 'bulb')}</section>` : ''}
        ${p.decisions?.length ? html`<section class="prof-sec"><h2>${t('people.decisions')}</h2><ol class="decisions" style="list-style:none">${p.decisions.map(([y, s]) => html`<li><span class="yr">${y}</span><span>${s}</span></li>`)}</ol></section>` : ''}
        ${p.influence ? html`<section class="prof-sec"><h2>${t('people.influence')}</h2><p>${p.influence}</p></section>` : ''}
        <p class="src" style="margin-top:28px">${t('people.factsNote')}</p>
      </article>
      <aside class="stack" style="position:sticky;top:calc(var(--topbar) + 20px)">
        ${p.current ? html`<div class="current"><div class="when">${I('clock', 'sm')}${t('people.current', { date: p.current.asof })}</div><p class="t-small" style="color:var(--text-2)">${p.current.text}</p></div>` : html`<div class="current"><div class="when">${I('history', 'sm')}${t('people.historical')}</div><p class="t-small" style="color:var(--text-2)">${p.died ? t('people.diedNote', { y: p.died }) : t('people.noCurrent')}</p></div>`}
        ${p.books?.length ? html`<div class="panel" style="padding:18px"><h2 class="t-h3" style="margin-bottom:8px">${t('people.books')}</h2>${list(p.books, 'learn')}</div>` : ''}
        ${p.related?.length ? html`<div class="panel flush"><div class="panel-h"><h2 class="t-h3">${t('people.related')}</h2></div><div class="rows">${p.related.filter(r => P.data.items[r]).map(r => html`<a class="rowi" href="#/people/${r}"><span class="portrait" style="width:36px;height:36px;font-size:.78rem">${initials(P.data.items[r].name)}</span><span class="grow"><span class="title">${P.data.items[r].name}</span><span class="sub">${P.data.items[r].tagline}</span></span></a>`)}</div></div>` : ''}
      </aside>
    </div>`);
  ctx.add(on(ctx.el, 'click', '[data-save]', (e, b) => { const l = store.s.saved.people, k = l.indexOf(id); if (k >= 0) l.splice(k, 1); else l.push(id); store.save(); b.setAttribute('aria-pressed', String(k < 0)); b.querySelector('span').textContent = t(k >= 0 ? 'common.save' : 'common.saved'); toast(t(k >= 0 ? 'common.unsaved' : 'common.savedToast'), { icon: 'bookmark' }); }));
}
