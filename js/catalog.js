import { PROFILE_IDS } from './core.js';
/* The structure of Bofao's learning content (ids only; the words live in content/<language>/). */
export const PATHS = [
  { id: 'investing', icon: 'trendUp', lessons: ['what-is-investing', 'stock-market', 'making-money', 'compound-interest', 'dividends', 'diversification', 'risk-management', 'long-term'] },
  { id: 'trading', icon: 'candles', lessons: ['market-orders', 'limit-orders', 'day-trading', 'swing-trading', 'candlesticks', 'technical-analysis', 'support-resistance', 'trading-psychology', 'trading-mistakes'] },
  { id: 'crypto', icon: 'coin', lessons: ['what-is-crypto', 'blockchain', 'bitcoin', 'ethereum', 'wallets', 'exchanges', 'mining', 'crypto-risks'] },
  { id: 'economics', icon: 'bank', lessons: ['how-companies-earn', 'revenue-profit', 'supply-demand', 'inflation', 'interest-rates', 'federal-reserve', 'recessions', 'economic-indicators'] },
];
export const ALL_LESSONS = PATHS.flatMap(p => p.lessons);
export const pathOf = id => PATHS.find(p => p.lessons.includes(id)) || null;

/* Onboarding answers (ids; labels are translated in i18n/<lang>.json) */
export const REASONS = PROFILE_IDS.reasons;
export const LEVELS_K = PROFILE_IDS.level;
export const INTERESTS = PROFILE_IDS.interests;
export const GOALS = PROFILE_IDS.goal;
export const PACES = PROFILE_IDS.pace;

function scores(p){
  const i = p.interests || [], r = p.reasons || [], g = p.goal;
  const s = { investing: 1, trading: 0, crypto: 0, economics: 0 };
  if (i.includes('crypto') || i.includes('bitcoin') || r.includes('crypto')) s.crypto += 3;
  if (i.includes('trading') || r.includes('practice') || g === 'practice') s.trading += 3;
  if (i.includes('economics') || r.includes('money') || g === 'markets') s.economics += 2;
  if (i.includes('business') || g === 'analyze') s.economics += 2;
  if (i.includes('stocks') || i.includes('longterm') || i.includes('personal') || r.includes('wealth') || r.includes('investing') || r.includes('stocks') || g === 'basics' || g === 'educated') s.investing += 3;
  if (g === 'risk') { s.investing += 2; s.trading += 1; }
  if (!p.level || p.level === 'beginner') s.investing += 1;
  return s;
}
export function pathOrder(p){ const s = scores(p); return PATHS.slice().sort((a, b) => s[b.id] - s[a.id]); }
export function nextLessons(p, done, n = 3){
  let order = pathOrder(p).flatMap(x => x.lessons).filter(id => !done[id]);
  if (p.level === 'advanced' || p.level === 'intermediate') {
    const basics = ['what-is-investing', 'stock-market', 'what-is-crypto', 'how-companies-earn'];
    order = order.filter(id => !basics.includes(id)).concat(order.filter(id => basics.includes(id)));
  }
  return order.slice(0, n);
}
export function persona(p){
  const i = p.interests || [], r = p.reasons || [], g = p.goal;
  if (i.includes('trading') || r.includes('practice') || g === 'practice') return 'trader';
  if ((i.includes('crypto') || i.includes('bitcoin') || r.includes('crypto')) && !i.includes('longterm')) return 'crypto';
  if (g === 'analyze' || i.includes('business')) return 'analyst';
  if (i.includes('economics') || r.includes('money') || g === 'markets') return 'economist';
  if (r.includes('wealth') || i.includes('longterm') || i.includes('personal')) return 'builder';
  return 'explorer';
}
export function suggestedPeople(p){
  const i = p.interests || []; const out = [];
  const add = (...ids) => ids.forEach(x => { if (!out.includes(x)) out.push(x); });
  if (i.includes('crypto') || i.includes('bitcoin')) add('nakamoto', 'buterin');
  if (i.includes('trading')) add('livermore', 'simons', 'druckenmiller');
  if (i.includes('economics')) add('keynes', 'friedman', 'volcker');
  if (i.includes('business')) add('lynch', 'fisher');
  if (i.includes('longterm') || i.includes('personal') || i.includes('stocks')) add('buffett', 'bogle', 'graham');
  add('buffett', 'graham', 'bogle', 'lynch');
  return out.slice(0, 3);
}
export const INDEX_FUNDS = ['SPY', 'VOO', 'QQQ', 'VTI', 'DIA', 'IWM', 'VXUS'];
export const SECTORS = ['tech', 'comm', 'cons', 'stap', 'hlth', 'fin', 'indu', 'ener', 'matl', 'util', 'real'];
