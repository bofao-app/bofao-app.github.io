/* Bofao AI: a patient financial teacher.
   It runs on your free Cloudflare helper (see js/config.js), or on Claude when Bofao is previewed inside Claude.
   If neither is available, Bofao says so plainly. It never pretends to answer. */
import { AI_URL, AI_DAILY_LIMIT } from './config.js';
import { store, bus, t, html, raw, esc, I, mount, on, toast, uid, dayKey, lang, fmt, $ } from './core.js';
import * as game from './game.js';

const API = (AI_URL || '').trim().replace(/\/+$/, '');
let statusP = null;

function claudeSampler(){
  const maybe = !!window.claude || /claude|anthropic/i.test(location.hostname);
  if (!maybe) return Promise.resolve(null);
  return new Promise(res => {
    let n = 0;
    (function poll(){
      const c = window.claude;
      if (c && typeof c.use === 'function') {
        Promise.resolve().then(() => c.use('sample')).then(s => res(typeof s === 'function' ? s : null), () => res(null));
      } else if (++n > 25) res(null); else setTimeout(poll, 200);
    })();
  });
}
async function workerOk(){
  if (!/^https:\/\//.test(API)) return { ok: false, reason: API ? 'bad-url' : 'not-set' };
  try {
    const r = await fetch(API, { method: 'GET' });
    const j = await r.json().catch(() => ({}));
    return j && j.ok ? { ok: true } : { ok: false, reason: 'setup' };
  } catch { return { ok: false, reason: 'offline' }; }
}
export function aiStatus(){
  if (!statusP) statusP = (async () => {
    const [sampler, w] = await Promise.all([claudeSampler(), workerOk()]);
    if (w.ok) return { ok: true, via: 'helper' };
    if (sampler) return { ok: true, via: 'preview', run: sampler };
    return { ok: false, reason: w.reason };
  })();
  return statusP;
}
export function recheck(){ statusP = null; return aiStatus(); }

/* What the teacher always follows (the helper on Cloudflare keeps its own copy of these rules). */
export function rules(p){
  return `You are Bofao AI, the teacher inside Bofao, a free website for learning about money, investing, trading, crypto and economics.
How to teach:
- Explain like an excellent, patient teacher. Use plain words, short sentences, a concrete everyday example, and define any jargon the first time you use it.
- Match the learner. Their level: ${p.level || 'not given'}. Interests: ${p.interests || 'not given'}. Goal: ${p.goal || 'not given'}. For beginners, be extra simple. For advanced learners, add depth and precise terms.
- Always reply in ${p.langName}.
Rules you never break:
- Education only. Never tell anyone to buy, sell or hold a specific investment, never say how much to invest, and never promise returns. Give the ideas, the case for and against, the risks, and what to check.
- Bofao's practice account uses virtual money. Never suggest moving real money or sharing passwords, keys or personal details.
- Numbers in "Context from Bofao" come from live data providers at the time shown. Your own knowledge has a cutoff date, so say when something may have changed.
- Never invent quotes or claim to know what a real person thinks today. Describe their publicly known ideas instead.
- Stay on money, investing, business, economics and Bofao. Politely decline other topics.
- Keep answers under 220 words unless asked for more. Format with short "## " headings and "- " bullets when helpful. No tables.`;
}
export function profileForAI(){
  const p = store.s.profile;
  return { level: p.level || '', interests: (p.interests || []).join(', '), goal: p.goal || '', lang: lang.code, langName: langName(lang.code) };
}
const LANG_NAMES = { en: 'English', es: 'Spanish', fr: 'French', de: 'German', pt: 'Portuguese', zh: 'Simplified Chinese', ja: 'Japanese', ko: 'Korean', ar: 'Arabic', hi: 'Hindi' };
const langName = c => LANG_NAMES[c] || 'English';

export class AIError extends Error { constructor(code, msg){ super(msg || code); this.code = code; } }
export function usedToday(){ return store.s.ai.used[dayKey()] || 0; }
export async function ask(msgs, { context = '' } = {}){
  const st = await aiStatus();
  if (!st.ok) throw new AIError('offline');
  const used = store.s.ai.used, k = dayKey();
  if ((used[k] || 0) >= AI_DAILY_LIMIT) throw new AIError('limit');
  const clean = msgs.filter(m => m && (m.role === 'user' || m.role === 'assistant') && typeof m.content === 'string').slice(-10).map(m => ({ role: m.role, content: m.content.slice(0, 6000) }));
  while (clean.length && clean[0].role !== 'user') clean.shift();
  if (!clean.length || clean[clean.length - 1].role !== 'user') throw new AIError('empty');
  const prof = profileForAI();
  const ctx = String(context || '').slice(0, 2500);
  used[k] = (used[k] || 0) + 1;
  Object.keys(used).filter(d => d !== k).forEach(d => delete used[d]);
  store.s.ai.asked = (store.s.ai.asked || 0) + 1;
  store.save();
  let text;
  if (st.via === 'preview') {
    const m = clean.map((x, i) => ({ role: x.role, content: x.content }));
    m[0] = { role: 'user', content: rules(prof) + '\n\n' + m[0].content };
    if (ctx) m[m.length - 1] = { role: 'user', content: m[m.length - 1].content + '\n\n[Context from Bofao, for you only]\n' + ctx };
    const r = await st.run(m);
    text = r && r.text || '';
  } else {
    let r;
    try { r = await fetch(API, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ messages: clean, profile: prof, context: ctx }) }); }
    catch { throw new AIError('network'); }
    const j = await r.json().catch(() => ({}));
    if (!r.ok) throw new AIError(j.code || 'upstream', j.error);
    text = j.text || '';
  }
  if (!text.trim()) throw new AIError('empty-answer');
  game.checkBadges();
  return text.trim();
}

/* Prompts for the special modes. They're written in English for the model; answers come back in the learner's language. */
export const prompts = {
  quiz: topic => `Create a short quiz with exactly 3 multiple-choice questions about: ${topic}.
Reply with ONLY valid JSON, no other text, in this shape:
{"questions":[{"q":"question","options":["A","B","C","D"],"answer":0,"why":"one-sentence explanation"}]}
"answer" is the index of the correct option. Write the questions in ${langName(lang.code)}.`,
  plan: (catalog, minutes) => `Make me a personal 2-week learning plan for Bofao, about ${minutes} minutes a day, based on my level, interests and goal.
Use only these Bofao lessons, and refer to each one exactly as [[lesson-id]]:
${catalog}
Format: "## Week 1" and "## Week 2" headings, with short "- Day X: [[lesson-id]] and one sentence why" bullets.`,
};
export function parseQuiz(text){
  try {
    const m = text.match(/\{[\s\S]*\}/); if (!m) return null;
    const d = JSON.parse(m[0]);
    const qs = (d.questions || []).filter(q => q && typeof q.q === 'string' && Array.isArray(q.options) && q.options.length >= 2 && Number.isInteger(q.answer) && q.answer >= 0 && q.answer < q.options.length)
      .slice(0, 5).map(q => ({ q: String(q.q).slice(0, 300), options: q.options.slice(0, 5).map(o => String(o).slice(0, 160)), answer: q.answer, why: String(q.why || '').slice(0, 400) }));
    return qs.length ? qs : null;
  } catch { return null; }
}

/* ---------- Safe markdown for answers ---------- */
let lessonTitles = {};
export function setLessonTitles(map){ lessonTitles = map || {}; }
export function md(src){
  const inline = s => s
    .replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>')
    .replace(/\[\[([a-z0-9-]+)\]\]/g, (m, id) => lessonTitles[id] ? `<a href="#/lesson/${id}">${esc(lessonTitles[id])}</a>` : '')
    .replace(/\[([^\]]{1,120})\]\((https:\/\/[^\s)"]{1,300})\)/g, '<a href="$2" target="_blank" rel="noopener noreferrer">$1</a>');
  let out = '', list = false;
  const close = () => { if (list) { out += '</ul>'; list = false; } };
  for (const line of esc(src).split(/\r?\n/)) {
    const l = line.trim();
    if (/^#{1,6}\s/.test(l)) { close(); out += `<h3>${inline(l.replace(/^#{1,6}\s+/, ''))}</h3>`; }
    else if (/^([-*•]|\d+[.)])\s+/.test(l)) { if (!list) { out += '<ul>'; list = true; } out += `<li>${inline(l.replace(/^([-*•]|\d+[.)])\s+/, ''))}</li>`; }
    else if (!l) close();
    else { close(); out += `<p>${inline(l)}</p>`; }
  }
  close();
  return raw(out);
}

/* ---------- Conversations (saved only on this device) ---------- */
export function chats(){ return store.s.ai.chats; }
export function getChat(id){ return store.s.ai.chats.find(c => c.id === id) || null; }
export function newChat(ctx){
  const c = { id: uid(), title: '', at: Date.now(), ctx: ctx ? { label: ctx.label, kind: ctx.kind } : null, msgs: [] };
  store.s.ai.chats.push(c);
  if (store.s.ai.chats.length > 30) store.s.ai.chats.shift();
  return c;
}
export function deleteChat(id){ store.s.ai.chats = store.s.ai.chats.filter(c => c.id !== id); store.save(); }

function errorText(e){
  const map = { offline: 'ai.err.offline', limit: 'ai.err.limit', rate_limited: 'ai.err.busy', network: 'ai.err.network', 'empty-answer': 'ai.err.empty', no_binding: 'ai.err.offline' };
  return t(map[e?.code] || 'ai.err.generic', { n: AI_DAILY_LIMIT });
}

/* A chat panel used on the AI page and in the side drawer.
   opts: { chat, context: {label, kind, text, suggestions:[...]}, compact } */
export function chatPanel(el, opts){
  let chat = opts.chat || null;
  let busy = false;
  const ctx = opts.context || null;
  const sugg = () => (ctx?.suggestions?.length ? ctx.suggestions : defaultSuggestions());
  function msgHTML(m, i){
    if (m.r === 'user') return html`<div class="msg me"><div class="who">${I('user', 'sm')}</div><div class="bubble">${m.c}</div></div>`;
    if (m.quiz) return html`<div class="msg bot"><div class="who">B</div><div class="bubble">${quizHTML(m.quiz, i)}</div></div>`;
    return html`<div class="msg bot"><div class="who">B</div><div class="bubble md">${md(m.c)}</div></div>`;
  }
  function quizHTML(qs, mi){
    return html`<div class="stack" style="gap:16px">${qs.map((q, qi) => html`<div><div class="qq">${qi + 1}. ${q.q}</div><div class="opts" style="display:flex;flex-direction:column;gap:6px">${q.options.map((o, oi) => html`<button class="opt" data-aiq="${mi}:${qi}:${oi}"><span class="ol">${String.fromCharCode(65 + oi)}</span><span>${o}</span></button>`)}</div><div class="explain" hidden data-why="${mi}:${qi}">${q.why}</div></div>`)}</div>`;
  }
  async function render(){
    const st = await aiStatus();
    const msgs = chat?.msgs || [];
    mount(el, html`
      <div class="ai-msgs" aria-live="polite">
        ${!st.ok ? offlineHTML(st) : msgs.length ? msgs.map(msgHTML) : html`<div class="empty" style="padding-top:20px"><div class="em-ico">${I('ai')}</div><div class="t-h3">${ctx?.label ? t('ai.aboutX', { x: ctx.label }) : t('ai.hello')}</div><p>${t('ai.helloText')}</p></div>`}
        ${busy ? html`<div class="msg bot"><div class="who">B</div><div class="typing" aria-label="${t('ai.thinking')}"><i></i><i></i><i></i></div></div>` : ''}
      </div>
      ${st.ok ? html`<div class="ai-in">
        ${!msgs.length ? html`<div class="suggest">${sugg().map(s => html`<button data-sug="${s}">${s}</button>`)}</div>` : ''}
        <form data-form><label class="sr" for="ai-q">${t('ai.placeholder')}</label><textarea id="ai-q" rows="1" maxlength="2000" placeholder="${t('ai.placeholder')}" ${busy ? 'disabled' : ''}></textarea><button class="btn btn-primary" ${busy ? 'disabled' : ''} aria-label="${t('ai.send')}">${I('send')}</button></form>
        <div class="row-flex between t-xs faint"><span>${t('ai.disclaimer')}</span><span>${t('ai.left', { n: Math.max(0, AI_DAILY_LIMIT - usedToday()) })}</span></div>
      </div>` : ''}`);
    const box = el.querySelector('.ai-msgs'); if (box) box.scrollTop = box.scrollHeight;
    if (!opts.noFocus) el.querySelector('textarea')?.focus({ preventScroll: true });
  }
  async function send(text, mode, topic){
    text = String(text || '').trim();
    if (!text || busy) return;
    if (!chat) { chat = newChat(ctx); opts.onNew?.(chat); }
    if (!chat.title) chat.title = text.slice(0, 70);
    chat.msgs.push({ r: 'user', c: text.slice(0, 2000) });
    chat.at = Date.now();
    store.save();
    busy = true; await render();
    try {
      const history = chat.msgs.filter(m => !m.quiz).map(m => ({ role: m.r === 'user' ? 'user' : 'assistant', content: m.c }));
      if (mode === 'quiz') history[history.length - 1].content = prompts.quiz(topic || text);
      if (mode === 'plan') history[history.length - 1].content = prompts.plan(opts.catalog || '', opts.minutes || 10);
      const answer = await ask(history, { context: ctx?.text || '' });
      const quiz = mode === 'quiz' ? parseQuiz(answer) : null;
      chat.msgs.push(quiz ? { r: 'assistant', c: answer, quiz } : { r: 'assistant', c: answer });
      if ((store.s.ai.asked || 0) <= 10 || store.s.ai.asked % 5 === 0) game.addXP(2, 'xp.r.ai', { silent: true, learning: false });
    } catch (e) {
      chat.msgs.push({ r: 'assistant', c: errorText(e) });
    }
    if (chat.msgs.length > 40) chat.msgs.splice(0, chat.msgs.length - 40);
    busy = false; store.save(); await render();
    opts.onChange?.(chat);
  }
  const offs = [
    on(el, 'submit', '[data-form]', e => { e.preventDefault(); const ta = el.querySelector('textarea'); send(ta.value); }),
    on(el, 'keydown', 'textarea', e => { if (e.key === 'Enter' && !e.shiftKey && !e.isComposing) { e.preventDefault(); send(e.target.value); } }),
    on(el, 'input', 'textarea', e => { e.target.style.height = 'auto'; e.target.style.height = Math.min(180, e.target.scrollHeight) + 'px'; }),
    on(el, 'click', '[data-sug]', (e, b) => { const s = b.dataset.sug; const m = ctx?.modes?.[s] || opts.modes?.[s]; send(s, m?.mode, m?.text); }),
    on(el, 'click', '[data-aiq]', (e, b) => {
      const [mi, qi, oi] = b.dataset.aiq.split(':').map(Number);
      const q = chat?.msgs[mi]?.quiz?.[qi]; if (!q) return;
      const group = b.parentElement; if (group.dataset.done) return; group.dataset.done = '1';
      [...group.children].forEach((x, i) => { x.disabled = true; if (i === q.answer) x.classList.add('correct'); else if (i === oi) x.classList.add('wrong'); });
      el.querySelector(`[data-why="${mi}:${qi}"]`)?.removeAttribute('hidden');
    }),
  ];
  render();
  return { send, render, destroy(){ offs.forEach(f => f()); }, get chat(){ return chat; } };
}
function offlineHTML(st){
  return html`<div class="empty"><div class="em-ico">${I('ai')}</div><div class="t-h3">${t('ai.offTitle')}</div><p>${t(st.reason === 'offline' ? 'ai.offTextDown' : 'ai.offText')}</p><a class="btn btn-secondary btn-sm" href="#/settings?s=ai">${t('ai.offAction')}</a></div>`;
}
export function defaultSuggestions(){
  const p = store.s.profile; const i = p.interests || [];
  const list = [];
  if (i.includes('crypto') || i.includes('bitcoin')) list.push(t('ai.sug.bitcoin'));
  if (i.includes('trading')) list.push(t('ai.sug.trading'));
  if (i.includes('economics')) list.push(t('ai.sug.rates'));
  list.push(t('ai.sug.stocks'), t('ai.sug.saveInvest'), t('ai.sug.index'));
  return [...new Set(list)].slice(0, 4);
}

/* ---------- Side drawer (the "Ask Bofao AI" button on every page) ---------- */
let drawer = null, pageCtx = null;
export function setPageContext(ctx){ pageCtx = ctx; }
export function openDrawer(ctx = pageCtx){
  closeDrawer();
  drawer = document.createElement('aside');
  drawer.className = 'drawer'; drawer.setAttribute('role', 'dialog'); drawer.setAttribute('aria-label', t('nav.ai'));
  mount(drawer, html`<div class="drawer-h"><div class="row-flex">${I('ai')}<b>${t('nav.ai')}</b>${ctx?.label ? html`<span class="tag">${ctx.label}</span>` : ''}</div><div class="row-flex"><a class="icon-btn" href="#/ai" title="${t('ai.openFull')}" aria-label="${t('ai.openFull')}">${I('ext')}</a><button class="icon-btn" data-close-drawer aria-label="${t('common.close')}">${I('x')}</button></div></div><div class="drawer-chat" style="flex:1;display:flex;flex-direction:column;min-height:0"></div>`);
  document.body.append(drawer);
  const panelEl = drawer.querySelector('.drawer-chat');
  const panel = chatPanel(panelEl, { context: ctx, compact: true });
  drawer._panel = panel;
  drawer.addEventListener('click', e => { if (e.target.closest('[data-close-drawer]') || e.target.closest('a[href^="#/"]')) closeDrawer(); });
  drawer.addEventListener('keydown', e => { if (e.key === 'Escape') closeDrawer(); });
  return panel;
}
export function closeDrawer(){ if (drawer) { drawer._panel?.destroy(); drawer.remove(); drawer = null; } }
bus.on('route', closeDrawer);
