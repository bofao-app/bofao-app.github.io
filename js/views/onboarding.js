/* Personalized onboarding: a few quick questions, each one skippable and editable later. */
import { store, t, html, raw, I, mount, on, go, cleanText, lang, content, fmt, START_CASH } from '../core.js';
import { brandMark } from '../icons.js';
import { REASONS, LEVELS_K, INTERESTS, GOALS, PACES, persona, nextLessons, suggestedPeople, pathOrder } from '../catalog.js';
import * as pf from '../portfolio.js';
import * as game from '../game.js';

const STEPS = [
  { id: 'reasons', multi: true, opts: REASONS, icons: { investing: 'trendUp', stocks: 'markets', crypto: 'coin', practice: 'wallet', money: 'bank', wealth: 'layers', exploring: 'compass' } },
  { id: 'level', opts: LEVELS_K, desc: true, icons: { beginner: 'learn', little: 'bulb', intermediate: 'markets', advanced: 'grad' } },
  { id: 'interests', multi: true, opts: INTERESTS, icons: { stocks: 'markets', crypto: 'coin', bitcoin: 'coin', trading: 'candles', longterm: 'clock', business: 'building', economics: 'bank', personal: 'wallet' } },
  { id: 'goal', opts: GOALS, icons: { basics: 'learn', markets: 'globe', analyze: 'search', risk: 'shield', practice: 'swap', educated: 'grad' } },
  { id: 'pace', opts: PACES, desc: true, icons: { light: 'clock', regular: 'calendar', serious: 'flame' } },
  { id: 'name', input: true },
];
const PERSONA_ICON = { builder: 'layers', explorer: 'compass', trader: 'candles', crypto: 'coin', analyst: 'search', economist: 'bank' };

export default async function onboarding(ctx){
  ctx.title(t('ob.title'));
  const editing = ctx.query.get('edit') === '1';
  const p = store.s.profile;
  const a = editing
    ? { reasons: [...(p.reasons || [])], level: p.level, interests: [...(p.interests || [])], goal: p.goal, pace: p.pace, name: p.name }
    : { reasons: [], level: '', interests: [], goal: '', pace: '', name: p.name || '' };
  let i = 0, timer = 0;
  ctx.add(() => clearTimeout(timer));

  function render(){
    if (i >= STEPS.length) return finish();
    const st = STEPS[i];
    const val = a[st.id];
    const chosen = o => st.multi ? val.includes(o) : val === o;
    mount(ctx.el, html`<div class="ob">
      <div class="ob-top">
        <a class="brand" href="#/welcome" aria-label="Bofao">${raw(brandMark(28))}</a>
        <div class="bar gold" role="progressbar" aria-valuemin="0" aria-valuemax="${STEPS.length}" aria-valuenow="${i}"><i style="width:${(i / STEPS.length) * 100}%"></i></div>
        <button class="btn btn-ghost btn-sm" data-act="lang">${I('globe')}<span>${lang.name}</span></button>
      </div>
      <div class="ob-body">
        <div class="ob-q">
          <div class="step">${t('ob.step', { n: i + 1, total: STEPS.length })}</div>
          <h1 class="t-h1" id="ob-h">${t('ob.q.' + st.id)}</h1>
          <p class="muted">${t('ob.h.' + st.id)}</p>
        </div>
        ${st.input
          ? html`<div class="field" style="max-width:420px"><label for="ob-name">${t('ob.nameLabel')}</label><input class="input" id="ob-name" maxlength="40" autocomplete="given-name" value="${a.name || ''}" placeholder="${t('ob.namePh')}"><span class="hint">${t('ob.nameHint')}</span></div>`
          : html`<div class="ob-opts" role="${st.multi ? 'group' : 'radiogroup'}" aria-labelledby="ob-h">${st.opts.map(o => html`
            <button class="ob-opt ${st.multi ? '' : 'radio'}" role="${st.multi ? 'checkbox' : 'radio'}" aria-checked="${chosen(o)}" data-opt="${o}">
              <span class="oi">${I(st.icons[o] || 'info')}</span>
              <span><span class="ot">${t(`ob.o.${st.id}.${o}`)}</span>${st.desc ? html`<span class="od" style="display:block">${t(`ob.d.${st.id}.${o}`)}</span>` : ''}</span>
              <span class="ck">${I('check', 'sm')}</span>
            </button>`)}</div>`}
      </div>
      <div class="ob-foot"><div class="in">
        <button class="btn btn-ghost" data-back ${i === 0 ? raw('disabled') : ''}>${I('chevL', 'flip sm')}${t('common.back')}</button>
        <span class="spacer"></span>
        <button class="btn btn-ghost" data-skip>${t('ob.skip')}</button>
        <button class="btn btn-primary" data-next>${t(i === STEPS.length - 1 ? 'ob.finish' : 'common.continue')}</button>
      </div></div>
    </div>`);
    const first = ctx.el.querySelector('[aria-checked="true"]') || ctx.el.querySelector('.ob-opt, #ob-name');
    first?.focus({ preventScroll: true });
  }

  ctx.add(on(ctx.el, 'click', '[data-opt]', (e, b) => {
    const st = STEPS[i], o = b.dataset.opt;
    if (st.multi) {
      const arr = a[st.id]; const k = arr.indexOf(o);
      if (k >= 0) arr.splice(k, 1); else arr.push(o);
      b.setAttribute('aria-checked', String(k < 0));
    } else {
      a[st.id] = o;
      ctx.el.querySelectorAll('[data-opt]').forEach(x => x.setAttribute('aria-checked', String(x === b)));
      clearTimeout(timer); timer = setTimeout(() => { i++; render(); }, 260);
    }
  }));
  ctx.add(on(ctx.el, 'click', '[data-next]', () => { save(); i++; render(); }));
  ctx.add(on(ctx.el, 'click', '[data-skip]', () => { const st = STEPS[i]; a[st.id] = st.multi ? [] : ''; i++; render(); }));
  ctx.add(on(ctx.el, 'click', '[data-back]', () => { save(); i = Math.max(0, i - 1); render(); }));
  ctx.add(on(ctx.el, 'keydown', '#ob-name', e => { if (e.key === 'Enter') { save(); i++; render(); } }));
  function save(){ const inp = ctx.el.querySelector('#ob-name'); if (inp) a.name = cleanText(inp.value, 40); }

  async function finish(){
    Object.assign(p, { reasons: a.reasons, level: a.level, interests: a.interests, goal: a.goal, pace: a.pace, name: cleanText(a.name, 40), onboarded: true, skipped: false });
    const fresh = !pf.hasAccount();
    pf.account();
    if (!editing) game.log('joined', {});
    store.save();
    const per = persona(p);
    let L = null, P = null;
    try { [L, P] = await Promise.all([content('lessons'), content('people')]); } catch {}
    if (!ctx.live()) return;
    const path = pathOrder(p)[0];
    const next = nextLessons(p, store.s.learn.done, 3);
    const ppl = suggestedPeople(p);
    const lesson = id => L?.data.items[id];
    mount(ctx.el, html`<div class="ob">
      <div class="ob-top"><a class="brand" href="#/" aria-label="Bofao">${raw(brandMark(28))}</a><div class="bar gold"><i style="width:100%"></i></div></div>
      <div class="ob-body">
        <div class="ob-q"><div class="step">${t('ob.doneStep')}</div><h1 class="t-h1">${p.name ? t('ob.readyName', { name: p.name }) : t('ob.ready')}</h1></div>
        <div class="persona"><div class="pi">${I(PERSONA_ICON[per] || 'compass', 'lg')}</div><div><div class="t-small" style="opacity:.7">${t('ob.yourStyle')}</div><h2 class="t-h2">${t('persona.' + per + '.h')}</h2><p style="margin-top:6px">${t('persona.' + per + '.p')}</p></div></div>
        <div class="ob-result">
          <div class="panel"><h3 class="t-h3">${t('ob.startHere', { path: t('path.' + path.id) })}</h3>
            <div class="rows">${next.map(id => html`<a class="rowi" href="#/lesson/${id}">${I('learn')}<span class="grow"><span class="title">${lesson(id)?.title || id}</span><span class="sub">${t('learn.mins', { n: lesson(id)?.mins || 5 })}</span></span>${I('chevR', 'flip sm')}</a>`)}</div></div>
          <div class="panel"><h3 class="t-h3">${t('ob.peopleH')}</h3>
            <div class="rows">${ppl.map(id => html`<a class="rowi" href="#/people/${id}"><span class="portrait" style="width:38px;height:38px;font-size:.8rem">${(P?.data.items[id]?.name || id).split(' ').map(w => w[0]).slice(0, 2).join('')}</span><span class="grow"><span class="title">${P?.data.items[id]?.name || id}</span><span class="sub">${P?.data.items[id]?.tagline || ''}</span></span></a>`)}</div></div>
          <div class="panel"><h3 class="t-h3">${t('ob.acctH')}</h3><div class="money money-lg" style="margin:6px 0 8px">${fmt.money(START_CASH)}</div><p class="muted t-small">${t(fresh ? 'ob.acctP' : 'ob.acctKeep')}</p><span class="virtual-badge" style="margin-top:10px">${I('lock', 'sm')}${t('practice.virtual')}</span></div>
          <div class="panel"><h3 class="t-h3">${t('ob.dailyH')}</h3><p class="muted t-small" style="margin-top:6px">${t('ob.dailyP', { xp: game.dailyTarget() })}</p><div class="divider"></div><p class="muted t-small">${t('ob.aiP')}</p></div>
        </div>
        <p class="hint" style="margin-top:18px">${t('ob.changeLater')}</p>
      </div>
      <div class="ob-foot"><div class="in"><a class="btn btn-ghost" href="#/lesson/${next[0] || 'what-is-investing'}">${t('ob.firstLesson')}</a><span class="spacer"></span><a class="btn btn-primary" href="#/">${t('ob.toDash')}</a></div></div>
    </div>`);
  }
  render();
}
