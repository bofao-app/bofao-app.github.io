/* Your progress: level, experience, streaks, badges and learning over time. */
import { store, t, tp, html, raw, I, mount, fmt, content, dayKey } from '../core.js';
import * as game from '../game.js';
import { PATHS, ALL_LESSONS } from '../catalog.js';
import { actText } from './dashboard.js';

export default async function progress(ctx){
  ctx.title(t('nav.progress'));
  const L = await content('lessons').catch(() => null);
  if (!ctx.live()) return;
  const s = store.s, lv = game.level(), st = game.streak();
  const days = Array.from({ length: 28 }, (_, i) => { const d = new Date(); d.setDate(d.getDate() - (27 - i)); const k = dayKey(d); return { k, xp: s.xp.days[k] || 0, d }; });
  const maxDay = Math.max(1, ...days.map(d => d.xp));
  const got = game.BADGES.filter(b => s.badges[b.id]).length;
  mount(ctx.el, html`
    <div class="ph"><div class="ph-text"><h1 class="t-h1">${t('prog.title')}</h1><p class="ph-sub">${t('prog.sub')}</p></div></div>
    <div class="grid g3">
      <div class="panel"><div class="t-small muted">${t('level.short', { n: lv.n })}</div><div class="t-h2" style="margin:4px 0 12px">${lv.name}</div><div class="bar gold"><i style="width:${lv.pct}%"></i></div><p class="hint" style="margin-top:8px">${lv.next ? t('xp.toNext', { n: fmt.num(lv.next - lv.xp) }) : t('xp.max')}</p></div>
      <div class="panel"><div class="t-small muted">${t('prog.xp')}</div><div class="money money-lg" style="margin:6px 0">${fmt.num(s.xp.total)}</div><p class="hint">${t(game.todayXP() >= game.dailyTarget() ? 'dash.goalMet' : 'dash.todayXP', { n: game.todayXP(), goal: game.dailyTarget() })}</p></div>
      <div class="panel"><div class="t-small muted">${t('prog.streak')}</div><div class="money money-lg" style="margin:6px 0;display:flex;gap:8px;align-items:center">${I('flame', 'lg')}${tp('streak.days', st)}</div><p class="hint">${t('prog.best', { n: s.streak.best || 0 })}</p></div>
    </div>
    <section class="panel section"><div class="panel-h"><h2 class="t-h3">${I('calendar')}${t('prog.last28')}</h2></div>
      <div style="display:grid;grid-template-columns:repeat(28,1fr);gap:4px;align-items:end;height:90px">${days.map(d => html`<div title="${fmt.date(d.d)}: ${d.xp} XP" style="height:${Math.max(4, d.xp / maxDay * 90)}px;border-radius:4px;background:${d.xp ? 'var(--gold)' : 'var(--line)'};opacity:${d.k === dayKey() ? 1 : .85}"></div>`)}</div>
      <div class="row-flex between t-xs faint" style="margin-top:6px"><span>${fmt.date(days[0].d, { month: 'short', day: 'numeric' })}</span><span>${t('prog.today')}</span></div></section>
    <section class="section"><h2 class="t-h2">${t('prog.paths')}</h2><div class="grid g4">${PATHS.map(p => { const k = p.lessons.filter(id => s.learn.done[id]).length; return html`<a class="panel" href="#/learn?path=${p.id}" style="text-decoration:none"><div class="row-flex">${I(p.icon)}<b>${t('path.' + p.id)}</b></div><div class="money money-md" style="margin:10px 0">${k}/${p.lessons.length}</div><div class="bar thin"><i style="width:${k / p.lessons.length * 100}%"></i></div></a>`; })}</div></section>
    <section class="section"><div class="row-flex between" style="margin-bottom:14px"><h2 class="t-h2">${t('prog.badges')}</h2><span class="tag gold">${got}/${game.BADGES.length}</span></div>
      <div class="badges">${game.BADGES.map(b => html`<div class="badge ${s.badges[b.id] ? 'got' : ''}"><span class="bi">${I(s.badges[b.id] ? b.icon : 'lock')}</span><span class="bn">${t('badge.' + b.id)}</span><span class="bd">${s.badges[b.id] ? fmt.date(s.badges[b.id]) : t('badge.' + b.id + '.d')}</span></div>`)}</div></section>
    <section class="panel section"><div class="panel-h"><h2 class="t-h3">${I('clock')}${t('dash.activity')}</h2></div>${s.activity.length ? html`<div class="rows">${s.activity.slice().reverse().slice(0, 20).map(a => html`<div class="rowi" style="padding-inline:0"><span class="grow title" style="font-weight:520">${actText(a, L?.data.items)}</span><span class="t-xs faint">${fmt.dateTime(a.t)}</span></div>`)}</div>` : html`<p class="muted t-small">${t('dash.noActivity')}</p>`}</section>
    <section class="panel section tint"><h2 class="t-h3" style="margin-bottom:8px">${t('prog.howH')}</h2><p class="muted t-small">${t('prog.howP')}</p></section>`);
}
