/* The learning center: four structured paths from first steps to advanced. */
import { store, t, html, raw, I, mount, content, fmt } from '../core.js';
import { PATHS, ALL_LESSONS, nextLessons, pathOrder } from '../catalog.js';

export function dailyBank(lessons){
  const out = [];
  for (const id of ALL_LESSONS) {
    const l = lessons?.[id]; if (!l) continue;
    (l.quiz || []).forEach((q, i) => out.push({ id: `${id}:${i}`, lesson: id, ...q }));
    if (l.check) out.push({ id: `${id}:c`, lesson: id, ...l.check });
  }
  return out;
}
export const levelTag = n => html`<span class="tag ${n >= 3 ? 'warn' : n === 2 ? 'info' : ''}">${t('learn.lvl.' + (n || 1))}</span>`;

export default async function learn(ctx){
  ctx.title(t('nav.learn'));
  mount(ctx.el, html`<div class="ph"><div class="ph-text"><h1 class="t-h1">${t('learn.title')}</h1><p class="ph-sub">${t('learn.sub')}</p></div></div>${raw('<div class="skel" style="height:220px"></div>')}`);
  const L = await content('lessons');
  if (!ctx.live()) return;
  const lessons = L.data.items, s = store.s, done = s.learn.done;
  const n = ALL_LESSONS.filter(id => done[id]).length, total = ALL_LESSONS.length;
  const next = nextLessons(s.profile, done, 1)[0];
  const saved = s.saved.lessons.length;
  const pathCard = p => {
    const k = p.lessons.filter(id => done[id]).length;
    const firstOpen = p.lessons.find(id => !done[id]);
    return html`<section class="panel path" id="path-${p.id}" aria-labelledby="ph-${p.id}">
      <div class="path-h"><span class="pi">${I(p.icon)}</span><div class="grow"><h2 class="t-h2" id="ph-${p.id}">${t('path.' + p.id)}</h2><p class="muted t-small">${t('path.' + p.id + '.d')}</p></div><span class="tag ${k === p.lessons.length ? 'gold' : ''}">${k}/${p.lessons.length}</span></div>
      <div class="bar thin"><i style="width:${k / p.lessons.length * 100}%"></i></div>
      <ol class="path-steps" style="list-style:none">${p.lessons.map((id, i) => { const l = lessons[id]; const st = done[id] ? 'done' : id === firstOpen ? 'next' : ''; return html`<li><a class="pstep ${st}" href="#/lesson/${id}"><span class="dot">${done[id] ? I('check', 'sm') : i + 1}</span><span style="min-width:0"><span class="pt" style="display:block">${l?.title || id}</span><span class="pm">${t('learn.mins', { n: l?.mins || 5 })}${l?.level ? ', ' + t('learn.lvl.' + l.level) : ''}</span></span>${st === 'next' ? html`<span class="tag gold">${t('learn.upNext')}</span>` : raw('')}</a></li>`; })}</ol>
    </section>`;
  };
  mount(ctx.el, html`
    <div class="ph"><div class="ph-text"><h1 class="t-h1">${t('learn.title')}</h1><p class="ph-sub">${t('learn.sub')}</p></div>
      <div class="ph-actions">${next ? html`<a class="btn btn-primary" href="#/lesson/${next}">${t(n ? 'learn.continue' : 'learn.start')}</a>` : ''}<a class="btn btn-secondary" href="#/quiz">${I('target', 'sm')}${t('learn.quizMe')}</a></div></div>
    ${!L.full && lang0() ? html`<div class="note info translate-note">${I('translate')}<span>${t('tr.partial')}</span></div>` : ''}
    <div class="grid g3" style="margin-bottom:22px">
      <div class="panel"><div class="t-small muted">${t('learn.progress')}</div><div class="money money-lg" style="margin:6px 0 12px">${n}<span class="muted" style="font-size:1rem;font-stretch:100%"> ${t('learn.of', { total })}</span></div><div class="bar"><i style="width:${n / total * 100}%"></i></div></div>
      <a class="panel" href="#/glossary" style="text-decoration:none;display:flex;gap:14px;align-items:center">${I('bookmark', 'lg')}<span><b style="display:block">${t('learn.glossary')}</b><span class="muted t-small">${t('learn.glossaryP')}</span></span></a>
      <a class="panel" href="#/saved" style="text-decoration:none;display:flex;gap:14px;align-items:center">${I('learn', 'lg')}<span><b style="display:block">${t('learn.saved')}</b><span class="muted t-small">${t('learn.savedP', { n: saved })}</span></span></a>
    </div>
    <div class="paths">${pathOrder(s.profile).map(pathCard)}</div>`);
  const hash = ctx.query.get('path');
  if (hash) document.getElementById('path-' + hash)?.scrollIntoView({ behavior: 'smooth', block: 'start' });
}
const lang0 = () => document.documentElement.lang !== 'en';
