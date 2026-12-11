/* One lesson: explanation, illustration, real example, vocabulary, quiz, knowledge check and what's next. */
import { store, t, html, raw, I, mount, on, content, go, toast, lang } from '../core.js';
import { PATHS, pathOf, ALL_LESSONS } from '../catalog.js';
import * as game from '../game.js';
import * as pf from '../portfolio.js';
import * as ai from '../ai.js';
import { figure } from '../figures.js';
import { levelTag } from './learn.js';

export default async function lesson(ctx){
  const id = ctx.params.id;
  const L = await content('lessons');
  if (!ctx.live()) return;
  const lessons = L.data.items, l = lessons[id];
  if (!l) { mount(ctx.el, html`<div class="empty" style="padding-top:60px"><div class="em-ico">${I('learn')}</div><div class="t-h3">${t('learn.notFound')}</div><a class="btn btn-primary" href="#/learn">${t('learn.title')}</a></div>`); return; }
  ai.setLessonTitles(Object.fromEntries(Object.entries(lessons).map(([k, v]) => [k, v.title])));
  const s = store.s, path = pathOf(id), idx = path ? path.lessons.indexOf(id) : 0;
  const translated = lang.code === 'en' || L.tr(id);
  ctx.title(l.title);
  const quizTopic = t('ai.sug.quizLesson');
  ctx.setAI({ label: l.title, kind: 'lesson', text: `Lesson: ${l.title}\n${l.summary || ''}\n${(l.sections || []).map(x => x.h + ': ' + [].concat(x.p).join(' ')).join('\n')}`.slice(0, 2400),
    suggestions: [t('ai.sug.simpler'), t('ai.sug.example'), quizTopic], modes: { [quizTopic]: { mode: 'quiz', text: l.title } } });

  const prevDone = !!s.learn.done[id];
  const answers = { quiz: Array((l.quiz || []).length).fill(null), check: null };
  const nextIds = (l.next && l.next.length ? l.next : [path?.lessons[idx + 1]]).filter(x => x && lessons[x]).slice(0, 3);
  const saved = () => s.saved.lessons.includes(id);
  const qBlock = (q, k, kind) => {
    const ans = kind === 'check' ? answers.check : answers.quiz[k];
    return html`<div class="qblock"><div class="qq">${kind === 'check' ? '' : html`${k + 1}. `}${q.q}</div>
      <div class="opts" style="display:flex;flex-direction:column;gap:8px">${q.a.map((o, oi) => html`<button class="opt ${ans != null ? (oi === q.c ? 'correct' : oi === ans ? 'wrong' : '') : ''}" data-ans="${kind}:${k}:${oi}" ${ans != null ? raw('disabled') : ''}><span class="ol">${String.fromCharCode(65 + oi)}</span><span>${o}</span></button>`)}</div>
      ${ans != null ? html`<div class="explain"><b>${t(ans === q.c ? 'quiz.right' : 'quiz.wrong')}</b> ${q.e}</div>` : ''}</div>`;
  };
  const allAnswered = () => answers.quiz.every(x => x != null) && (!l.check || answers.check != null);
  function render(){
    mount(ctx.el, html`
      <nav class="crumbs" aria-label="${t('common.breadcrumb')}"><a href="#/learn">${t('nav.learn')}</a>${I('chevR', 'flip sm')}<a href="#/learn?path=${path?.id}">${t('path.' + path?.id)}</a></nav>
      <div class="ph"><div class="ph-text"><h1 class="t-h1">${l.title}</h1>
        <div class="row-flex t-small muted">${t('learn.lessonOf', { n: idx + 1, total: path?.lessons.length || 1 })}<span>${t('learn.mins', { n: l.mins || 5 })}</span>${levelTag(l.level)}${prevDone ? html`<span class="tag up">${I('check', 'sm')}${t('learn.completed')}</span>` : ''}</div></div>
        <div class="ph-actions"><button class="btn btn-secondary btn-sm" data-save aria-pressed="${saved()}">${I('bookmark', 'sm')}${t(saved() ? 'common.saved' : 'common.save')}</button><button class="btn btn-secondary btn-sm" data-act="ask">${I('ai', 'sm')}${t('ai.askLesson')}</button></div></div>
      ${!translated ? html`<div class="note info translate-note">${I('translate')}<span>${t('tr.lesson')}</span></div>` : ''}
      <div class="lesson">
        <article class="lesson-body">
          <p class="lead">${l.intro}</p>
          ${(l.sections || []).map((sec, k) => html`<h2 id="sec-${k}">${sec.h}</h2>${[].concat(sec.p).map(p => html`<p>${p}</p>`)}${k === 0 && l.figure ? html`<figure class="figure">${raw(figure(l.figure))}${l.figure.caption ? html`<figcaption>${l.figure.caption}</figcaption>` : ''}</figure>` : ''}`)}
          ${l.example ? html`<div class="example"><h3>${I('bulb', 'sm')} ${l.example.h}</h3><p>${l.example.p}</p></div>` : ''}
          ${l.vocab?.length ? html`<h2 id="sec-vocab">${t('learn.vocab')}</h2><dl class="vocab">${l.vocab.map(([k, v]) => html`<div><dt>${k}</dt><dd>${v}</dd></div>`)}</dl>` : ''}
          ${l.takeaways?.length ? html`<h2 id="sec-take">${t('learn.takeaways')}</h2><ul class="takeaways">${l.takeaways.map(x => html`<li>${I('check', 'sm')}<span>${x}</span></li>`)}</ul>` : ''}
          ${l.quiz?.length ? html`<h2 id="sec-quiz">${t('learn.quiz')}</h2><p>${t('learn.quizP')}</p><div class="quiz">${l.quiz.map((q, k) => qBlock(q, k, 'quiz'))}</div>` : ''}
          ${l.check ? html`<h2 id="sec-check">${t('learn.check')}</h2><p>${t('learn.checkP')}</p><div class="quiz">${qBlock(l.check, 0, 'check')}</div>` : ''}
          ${allAnswered() || prevDone ? html`<div class="done-box">${I('trophy', 'lg')}<div class="grow"><b>${t('learn.doneH')}</b><div style="opacity:.8" class="t-small">${t(prevDone && !allAnswered() ? 'learn.doneBefore' : 'learn.doneP')}</div></div>${nextIds[0] ? html`<a class="btn btn-primary" style="background:var(--on-ink);color:var(--ink)" href="#/lesson/${nextIds[0]}">${t('learn.next')}</a>` : ''}</div>` : ''}
          ${nextIds.length ? html`<h2>${t('learn.recNext')}</h2><div class="rows">${nextIds.map(nid => html`<a class="rowi" href="#/lesson/${nid}">${I(pathOf(nid)?.icon || 'learn')}<span class="grow"><span class="title">${lessons[nid].title}</span><span class="sub">${lessons[nid].summary || ''}</span></span>${I('chevR', 'flip sm')}</a>`)}</div>` : ''}
          <p class="src" style="margin-top:28px">${t('learn.disclaimer')}</p>
        </article>
        <aside class="lesson-side">
          <div class="panel" style="padding:14px"><div class="t-small muted" style="padding:0 10px 6px">${t('learn.inLesson')}</div><nav class="toc">${(l.sections || []).map((sec, k) => html`<a href="#/lesson/${id}?s=${k}" data-jump="sec-${k}">${sec.h}</a>`)}${l.quiz?.length ? html`<a href="#/lesson/${id}?s=q" data-jump="sec-quiz">${t('learn.quiz')}</a>` : ''}</nav></div>
          <div class="panel" style="padding:16px"><div class="t-small muted" style="margin-bottom:8px">${t('learn.askAI')}</div><div class="suggest">${[t('ai.sug.simpler'), t('ai.sug.example'), quizTopic].map(x => html`<button data-ai-sug="${x}">${x}</button>`)}</div></div>
          <div class="panel" style="padding:16px"><div class="t-small muted">${t('path.' + path?.id)}</div><div class="bar thin" style="margin:10px 0"><i style="width:${path ? path.lessons.filter(x => s.learn.done[x]).length / path.lessons.length * 100 : 0}%"></i></div><a class="link t-small" href="#/learn?path=${path?.id}">${t('learn.seePath')}</a></div>
        </aside>
      </div>`);
  }
  render();

  function complete(){
    if (prevDone || s.learn.done[id]) return;
    const score = answers.quiz.filter((a, k) => a === l.quiz[k].c).length;
    s.learn.done[id] = Date.now();
    s.learn.quiz[id] = { score, total: l.quiz.length };
    if (l.check) s.learn.checks[id] = answers.check === l.check.c;
    game.log('lesson', { id });
    const xp = 40 + score * 10 + (l.check && answers.check === l.check.c ? 10 : 0);
    game.addXP(xp, 'xp.r.lesson');
    game.goalDone('lesson');
    if (store.s.pf) pf.checkChallenges();
  }
  ctx.add(on(ctx.el, 'click', '[data-ans]', (e, b) => {
    const [kind, k, oi] = b.dataset.ans.split(':'); const i = +k, o = +oi;
    if (kind === 'check') { if (answers.check != null) return; answers.check = o; }
    else { if (answers.quiz[i] != null) return; answers.quiz[i] = o; }
    const y = window.scrollY;
    if (allAnswered()) complete();
    render(); window.scrollTo(0, y);
  }));
  ctx.add(on(ctx.el, 'click', '[data-save]', () => {
    const list = s.saved.lessons; const k = list.indexOf(id);
    if (k >= 0) list.splice(k, 1); else list.push(id);
    store.save(); toast(t(k >= 0 ? 'common.unsaved' : 'common.savedToast'), { icon: 'bookmark' });
    const y = window.scrollY; render(); window.scrollTo(0, y);
  }));
  ctx.add(on(ctx.el, 'click', '[data-jump]', (e, a) => { e.preventDefault(); document.getElementById(a.dataset.jump)?.scrollIntoView({ behavior: 'smooth', block: 'start' }); }));
  ctx.add(on(ctx.el, 'click', '[data-ai-sug]', (e, b) => { const panel = ai.openDrawer(); const x = b.dataset.aiSug; panel.send(x, x === quizTopic ? 'quiz' : undefined, l.title); }));
}
