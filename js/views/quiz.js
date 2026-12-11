/* Quick quiz and friendly challenges: five questions, then a link a friend can use to try the same five.
   No prizes, no money: just bragging rights. */
import { store, t, html, raw, I, mount, on, content, toast, copyText, seeded, cleanText, dayKey } from '../core.js';
import * as game from '../game.js';
import { dailyBank } from './learn.js';

export default async function quiz(ctx){
  ctx.title(t('quiz.title'));
  const L = await content('lessons');
  if (!ctx.live()) return;
  const bank = dailyBank(L.data.items);
  const seedQ = parseInt(ctx.query.get('seed') || '', 10);
  const seed = Number.isFinite(seedQ) && seedQ > 0 ? seedQ % 1e9 : Math.floor(Math.random() * 1e9);
  const rival = { score: Math.min(5, Math.max(0, parseInt(ctx.query.get('score') || '-1', 10))), name: cleanText(ctx.query.get('n') || '', 30) };
  const hasRival = ctx.query.has('score') && rival.score >= 0;
  const rnd = seeded(seed); const pool = bank.slice(); const qs = [];
  while (qs.length < 5 && pool.length) qs.push(pool.splice(Math.floor(rnd() * pool.length), 1)[0]);
  let i = 0, score = 0, picked = null;
  function render(){
    if (i >= qs.length) return result();
    const q = qs[i];
    mount(ctx.el, html`<div class="view narrow" style="padding:0">
      <nav class="crumbs"><a href="#/learn">${t('nav.learn')}</a>${I('chevR', 'flip sm')}<span>${t('quiz.title')}</span></nav>
      ${hasRival ? html`<div class="note gold" style="margin-bottom:16px">${I('trophy')}<span>${t('quiz.rival', { name: rival.name || t('quiz.aFriend'), n: rival.score })}</span></div>` : ''}
      <div class="row-flex between" style="margin-bottom:10px"><span class="muted t-small">${t('quiz.qOf', { n: i + 1, total: qs.length })}</span><span class="tag">${t('quiz.score', { n: score })}</span></div>
      <div class="bar gold" style="margin-bottom:22px"><i style="width:${i / qs.length * 100}%"></i></div>
      <div class="panel"><h1 class="t-h2" style="margin-bottom:16px">${q.q}</h1>
        <div style="display:flex;flex-direction:column;gap:8px">${q.a.map((o, k) => html`<button class="opt ${picked != null ? (k === q.c ? 'correct' : k === picked ? 'wrong' : '') : ''}" data-pick="${k}" ${picked != null ? raw('disabled') : ''}><span class="ol">${String.fromCharCode(65 + k)}</span><span>${o}</span></button>`)}</div>
        ${picked != null ? html`<div class="explain"><b>${t(picked === q.c ? 'quiz.right' : 'quiz.wrong')}</b> ${q.e}</div><div class="row-flex between" style="margin-top:16px"><a class="link t-small" href="#/lesson/${q.lesson}">${t('quiz.fromLesson', { title: L.data.items[q.lesson]?.title || '' })}</a><button class="btn btn-primary" data-next autofocus>${t(i === qs.length - 1 ? 'quiz.finish' : 'common.continue')}</button></div>` : ''}
      </div></div>`);
    ctx.el.querySelector('[data-next]')?.focus();
  }
  function result(){
    const d = game.today(); d.quizzes = (d.quizzes || 0) + 1;
    if (d.quizzes <= 3 && score > 0) game.addXP(score * 5, 'xp.r.quiz'); else store.save();
    const beat = hasRival ? (score > rival.score ? 'win' : score === rival.score ? 'tie' : 'lose') : null;
    mount(ctx.el, html`<div class="view narrow" style="padding:0">
      <div class="panel" style="text-align:center;padding:36px 24px">
        <div class="money money-xl">${score}/${qs.length}</div>
        <h1 class="t-h2" style="margin:12px 0 6px">${t(score === 5 ? 'quiz.perfect' : score >= 3 ? 'quiz.good' : 'quiz.keepGoing')}</h1>
        ${beat ? html`<p class="muted">${t('quiz.vs.' + beat, { name: rival.name || t('quiz.aFriend'), n: rival.score })}</p>` : html`<p class="muted">${t('quiz.challengeP')}</p>`}
        <div class="field" style="max-width:320px;margin:20px auto 0;text-align:start"><label for="q-name">${t('quiz.yourName')}</label><input class="input" id="q-name" maxlength="30" value="${store.s.profile.name || ''}"></div>
        <div class="row-flex" style="justify-content:center;margin-top:18px"><button class="btn btn-primary" data-challenge>${I('share', 'sm')}${t('quiz.challenge')}</button><a class="btn btn-secondary" href="#/quiz">${t('quiz.again')}</a></div>
        <p class="hint" style="margin-top:16px">${t('quiz.noPrizes')}</p>
      </div></div>`);
  }
  ctx.add(on(ctx.el, 'click', '[data-pick]', (e, b) => { if (picked != null) return; picked = +b.dataset.pick; if (picked === qs[i].c) score++; render(); }));
  ctx.add(on(ctx.el, 'click', '[data-next]', () => { i++; picked = null; render(); }));
  ctx.add(on(ctx.el, 'click', '[data-challenge]', async () => {
    const name = cleanText(ctx.el.querySelector('#q-name')?.value || '', 30);
    const url = `${location.origin}${location.pathname}#/quiz?seed=${seed}&score=${score}${name ? '&n=' + encodeURIComponent(name) : ''}`;
    const text = t('quiz.shareText', { n: score, url });
    if (navigator.share) { try { await navigator.share({ text }); return; } catch {} }
    toast(t(await copyText(text) ? 'quiz.linkCopied' : 'common.copyFail'), { icon: 'copy' });
  }));
  render();
}
