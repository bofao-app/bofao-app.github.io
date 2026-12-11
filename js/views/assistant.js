/* The Bofao AI page: conversations saved on this device, suggested questions, quizzes and learning plans. */
import { store, t, html, raw, I, mount, on, content, fmt, go } from '../core.js';
import * as ai from '../ai.js';
import { ALL_LESSONS } from '../catalog.js';
import * as game from '../game.js';

export default async function assistant(ctx){
  ctx.title(t('nav.ai'));
  const L = await content('lessons').catch(() => null);
  if (!ctx.live()) return;
  const lessons = L?.data.items || {};
  ai.setLessonTitles(Object.fromEntries(Object.entries(lessons).map(([k, v]) => [k, v.title])));
  const catalog = ALL_LESSONS.map(id => `[[${id}]] ${lessons[id]?.title || id}`).join('\n');
  let chat = ctx.params.id ? ai.getChat(ctx.params.id) : null;
  const st = await ai.aiStatus();
  if (!ctx.live()) return;
  const modes = { [t('ai.sug.plan')]: { mode: 'plan' }, [t('ai.sug.quizMe')]: { mode: 'quiz', text: t('ai.quizTopicDefault') } };
  mount(ctx.el, html`
    <div class="ph"><div class="ph-text"><h1 class="t-h1">${t('ai.title')}</h1><p class="ph-sub">${t('ai.sub')}</p></div>
      <div class="ph-actions"><span class="tag ${st.ok ? 'up' : ''}">${st.ok ? html`<span class="live-dot"></span> ${t(st.via === 'preview' ? 'ai.viaPreview' : 'ai.connected')}` : t('ai.notConnected')}</span><a class="btn btn-secondary btn-sm" href="#/ai">${I('plus', 'sm')}${t('ai.newChat')}</a></div></div>
    <div class="ai">
      <aside class="ai-side"><div class="t-small muted" style="padding:0 10px">${t('ai.history')}</div><div class="rows" id="ai-list"></div></aside>
      <section class="ai-main" id="ai-panel" aria-label="${t('ai.title')}"></section>
    </div>`);
  const drawList = () => {
    const list = ai.chats().slice().sort((a, b) => b.at - a.at);
    mount(ctx.el.querySelector('#ai-list'), list.length ? list.map(c => html`<div class="row-flex" style="gap:2px;flex-wrap:nowrap"><a class="rowi" style="flex:1;min-width:0" href="#/ai/${c.id}" ${chat?.id === c.id ? raw('aria-current="true"') : ''}><span class="grow"><span class="title" style="font-weight:560">${c.title || t('ai.untitled')}</span><span class="sub">${fmt.rel(c.at)}</span></span></a><button class="icon-btn" style="width:30px;height:30px" data-del="${c.id}" aria-label="${t('ai.delete')}" title="${t('ai.delete')}">${I('trash', 'sm')}</button></div>`) : html`<p class="muted t-small" style="padding:8px 10px">${t('ai.noHistory')}</p>`);
  };
  drawList();
  const p = store.s.profile;
  const suggestions = [t('ai.sug.plan'), t('ai.sug.quizMe'), ...ai.defaultSuggestions()].slice(0, 6);
  const panel = ai.chatPanel(ctx.el.querySelector('#ai-panel'), {
    chat, catalog, minutes: { light: 5, regular: 10, serious: 20 }[p.pace] || 10, modes,
    context: { label: '', kind: 'general', text: '', suggestions },
    onNew: c => { chat = c; history.replaceState(null, '', '#/ai/' + c.id); drawList(); },
    onChange: () => drawList(),
  });
  ctx.add(() => panel.destroy());
  ctx.add(on(ctx.el, 'click', '[data-del]', (e, b) => { ai.deleteChat(b.dataset.del); if (chat?.id === b.dataset.del) go('ai'); else drawList(); }));
}
