/* Progress: experience points, levels, streaks, badges, daily goals and the daily question.
   Kept professional: points reward learning and good habits, never risky trading. */
import { store, t, toast, dayKey, daysBetween, hashStr } from './core.js';
import { PATHS, ALL_LESSONS } from './catalog.js';

export const LEVELS = [0, 100, 250, 500, 900, 1400, 2000, 2800, 3800, 5000, 6500, 8500, 11000];
export function level(xp = store.s.xp.total){
  let n = 1;
  for (let i = 0; i < LEVELS.length; i++) if (xp >= LEVELS[i]) n = i + 1;
  const cur = LEVELS[n - 1], next = LEVELS[n] ?? null;
  return { n, name: t('level.' + n), xp, cur, next, pct: next ? (xp - cur) / (next - cur) * 100 : 100 };
}
const PACE = { light: 30, regular: 60, serious: 120 };
export const dailyTarget = () => PACE[store.s.profile.pace] || 50;
export const todayXP = () => store.s.xp.days[dayKey()] || 0;
export function streak(){
  const s = store.s.streak;
  if (!s.last) return 0;
  return daysBetween(s.last, dayKey()) <= 1 ? s.count : 0;
}
function bumpStreak(){
  const s = store.s.streak, today = dayKey();
  if (s.last === today) return;
  s.count = s.last && daysBetween(s.last, today) === 1 ? s.count + 1 : 1;
  s.last = today; s.best = Math.max(s.best || 0, s.count);
}
export function log(type, data = {}){
  const a = store.s.activity;
  a.push({ t: Date.now(), type, ...data });
  if (a.length > 60) a.splice(0, a.length - 60);
}
export function addXP(amount, reasonKey, opts = {}){
  amount = Math.round(amount);
  if (!(amount > 0)) return 0;
  const s = store.s, k = dayKey(), before = level().n;
  s.xp.total += amount;
  s.xp.days[k] = (s.xp.days[k] || 0) + amount;
  const keys = Object.keys(s.xp.days); if (keys.length > 120) keys.sort().slice(0, keys.length - 120).forEach(d => delete s.xp.days[d]);
  if (opts.learning !== false) bumpStreak();
  if (!opts.silent) toast(t('xp.toast', { n: amount, what: t(reasonKey) }), { icon: 'star', xp: true });
  const after = level().n;
  if (after > before) { log('level', { n: after }); setTimeout(() => toast(t('xp.levelUp', { n: after, name: t('level.' + after) }), { icon: 'trophy', ms: 4200 }), 700); }
  store.save();
  checkBadges();
  return amount;
}

/* ---------- Badges ---------- */
const doneCount = s => Object.keys(s.learn.done).filter(id => ALL_LESSONS.includes(id)).length;
const pathDone = (s, id) => PATHS.find(p => p.id === id).lessons.every(l => s.learn.done[l]);
export const BADGES = [
  { id: 'first-lesson', icon: 'learn', test: s => doneCount(s) >= 1 },
  { id: 'lessons-5', icon: 'learn', test: s => doneCount(s) >= 5 },
  { id: 'lessons-15', icon: 'grad', test: s => doneCount(s) >= 15 },
  { id: 'lessons-all', icon: 'grad', test: s => doneCount(s) >= ALL_LESSONS.length },
  { id: 'path-investing', icon: 'trendUp', test: s => pathDone(s, 'investing') },
  { id: 'path-trading', icon: 'candles', test: s => pathDone(s, 'trading') },
  { id: 'path-crypto', icon: 'coin', test: s => pathDone(s, 'crypto') },
  { id: 'path-economics', icon: 'bank', test: s => pathDone(s, 'economics') },
  { id: 'perfect', icon: 'star', test: s => Object.values(s.learn.quiz).some(q => q && q.total >= 3 && q.score === q.total) },
  { id: 'streak-3', icon: 'flame', test: s => (s.streak.best || 0) >= 3 },
  { id: 'streak-7', icon: 'flame', test: s => (s.streak.best || 0) >= 7 },
  { id: 'streak-30', icon: 'flame', test: s => (s.streak.best || 0) >= 30 },
  { id: 'daily-7', icon: 'calendar', test: s => Object.keys(s.dailyLog).length >= 7 },
  { id: 'first-trade', icon: 'swap', test: s => (s.pf?.trades?.length || 0) >= 1 },
  { id: 'diversified', icon: 'pie' },
  { id: 'historian', icon: 'history', test: s => s.seen.events.length >= 15 },
  { id: 'biographer', icon: 'people', test: s => s.seen.people.length >= 10 },
  { id: 'curious', icon: 'ai', test: s => (s.ai.asked || 0) >= 10 },
  { id: 'explorer', icon: 'compass', test: s => s.seen.assets.length >= 20 },
  { id: 'level-5', icon: 'medal', test: s => level(s.xp.total).n >= 5 },
  { id: 'level-10', icon: 'trophy', test: s => level(s.xp.total).n >= 10 },
  { id: 'billion', icon: 'trophy' },
];
export function award(id){
  const s = store.s;
  if (s.badges[id] || !BADGES.some(b => b.id === id)) return false;
  s.badges[id] = Date.now();
  log('badge', { id });
  store.save();
  toast(t('badge.toast', { name: t('badge.' + id) }), { icon: 'medal', ms: 4200 });
  addXP(25, 'xp.r.badge', { silent: true, learning: false });
  return true;
}
export function checkBadges(){
  const s = store.s;
  for (const b of BADGES) {
    if (s.badges[b.id] || !b.test) continue;
    let ok = false; try { ok = b.test(s); } catch {}
    if (ok) award(b.id);
  }
}

/* ---------- Seen items (for badges and small first-time rewards) ---------- */
export function seen(kind, id){
  const list = store.s.seen[kind];
  if (!list || list.includes(id)) return false;
  list.push(id); if (list.length > 400) list.shift();
  const reward = { events: 5, people: 5 }[kind];
  if (reward && (store.s.xp.days[dayKey()] || 0) < 400) addXP(reward, 'xp.r.' + kind, { silent: true });
  else { store.save(); checkBadges(); }
  return true;
}

/* ---------- Daily goals ---------- */
export function today(){
  const s = store.s, k = dayKey();
  if (s.daily.date !== k) s.daily = { date: k, goals: {}, q: null };
  return s.daily;
}
export function goals(){
  const p = store.s.profile, d = today();
  const list = [{ id: 'lesson', href: 'learn' }, { id: 'daily', href: '' }];
  if ((p.interests || []).includes('trading') || (p.reasons || []).includes('practice') || p.goal === 'practice') list.push({ id: 'trade', href: 'practice' });
  else if ((p.interests || []).includes('economics') || (p.reasons || []).includes('money')) list.push({ id: 'history', href: 'history' });
  else list.push({ id: 'people', href: 'people' });
  return list.map(g => ({ ...g, done: !!d.goals[g.id] }));
}
export function goalDone(id){
  const d = today();
  if (d.goals[id]) return;
  d.goals[id] = true;
  store.save();
  const g = goals();
  if (g.every(x => x.done)) { toast(t('goals.allDone'), { icon: 'target', ms: 3600 }); addXP(20, 'xp.r.goals', { silent: true }); }
}

/* ---------- Daily question (same for everyone each day, so friends can compare) ---------- */
export function dailyPick(bank){
  if (!bank.length) return null;
  return bank[hashStr('bofao-daily-' + dayKey()) % bank.length];
}
export function answerDaily(qid, pick, ok){
  const d = today();
  if (d.q) return;
  d.q = { id: qid, pick, ok };
  store.s.dailyLog[d.date] = ok ? 1 : 0;
  log('daily', { ok });
  addXP(ok ? 25 : 5, ok ? 'xp.r.dailyRight' : 'xp.r.dailyTried');
  goalDone('daily');
}
