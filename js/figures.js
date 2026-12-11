/* Lesson illustrations, drawn in code so they stay sharp, match the theme and can be translated.
   Labels come from each lesson's content file, so every language gets its own words. */
import { esc, fmt } from './core.js';

const T = (x, y, s, o = {}) => `<text x="${x}" y="${y}" ${o.a ? `text-anchor="${o.a}"` : ''} ${o.w ? `font-weight="${o.w}"` : ''} ${o.s ? `font-size="${o.s}"` : ''} ${o.c ? `class="${o.c}"` : ''}>${esc(s ?? '')}</text>`;
const wrap = (x, y, s, max = 26, lh = 15, o = {}) => {
  const words = String(s ?? '').split(/\s+/); const lines = []; let cur = '';
  for (const w of words) { if ((cur + ' ' + w).trim().length > max && cur) { lines.push(cur); cur = w; } else cur = (cur + ' ' + w).trim(); }
  if (cur) lines.push(cur);
  return lines.map((l, i) => T(x, y + i * lh, l, o)).join('');
};
const svg = (w, h, body) => `<svg viewBox="0 0 ${w} ${h}" role="img" xmlns="http://www.w3.org/2000/svg">${body}</svg>`;
const arrow = (x1, y1, x2, y2, cls = 'f-ink') => { const a = Math.atan2(y2 - y1, x2 - x1), L = 8; return `<path class="${cls}" fill="none" stroke-width="1.8" stroke-linecap="round" d="M${x1} ${y1}L${x2} ${y2}M${x2} ${y2}L${(x2 - L * Math.cos(a - .45)).toFixed(1)} ${(y2 - L * Math.sin(a - .45)).toFixed(1)}M${x2} ${y2}L${(x2 - L * Math.cos(a + .45)).toFixed(1)} ${(y2 - L * Math.sin(a + .45)).toFixed(1)}"/>`; };
const box = (x, y, w, h, cls = 'f-ink', fill = 'fill-surface', r = 10) => `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${r}" class="${cls} ${fill}" stroke-width="1.5"/>`;
const line = (pts, cls = 'f-ink', w = 2.2, dash = '') => `<path fill="none" class="${cls}" stroke-width="${w}" stroke-linejoin="round" stroke-linecap="round" ${dash ? `stroke-dasharray="${dash}"` : ''} d="${pts.map((p, i) => (i ? 'L' : 'M') + p[0].toFixed(1) + ' ' + p[1].toFixed(1)).join('')}"/>`;

const F = {
  growth(L){
    const W = 560, H = 250, x0 = 44, x1 = 430, y0 = 210, y1 = 20, years = 30, rates = [0, 0.04, 0.08], max = 1000 * 1.08 ** years;
    const X = y => x0 + y / years * (x1 - x0), Y = v => y0 - v / max * (y0 - y1);
    const cls = ['f-muted', 'f-gold', 'f-ink'];
    return svg(W, H, `<path class="f-muted" stroke-width="1" d="M${x0} ${y0}H${x1}M${x0} ${y0}V${y1}"/>` +
      [0, 10, 20, 30].map(y => T(X(y), y0 + 18, y === 0 ? (L[4] || '0') : String(y), { a: 'middle', c: 'fill-text' })).join('') + T(x1, y0 + 34, L[3], { a: 'end' }) +
      rates.map((r, i) => { const pts = Array.from({ length: years + 1 }, (_, y) => [X(y), Y(1000 * (1 + r) ** y)]); const end = 1000 * (1 + r) ** years; return line(pts, cls[i], i === 2 ? 2.6 : 2) + `<circle cx="${X(years)}" cy="${Y(end)}" r="4" class="${i === 2 ? 'fill-gold' : 'fill-ink'}"/>` + T(X(years) + 10, Y(end) + 4, fmt.money(end, { d: 0 }), { w: 700, c: 'fill-text' }) + T(X(years) + 10, Y(end) + 19, L[i], { s: 11 }); }).join(''));
  },
  market(L){
    return svg(560, 200, box(10, 60, 140, 70) + T(80, 100, L[0], { a: 'middle', w: 700 }) + box(210, 50, 140, 90, 'f-gold', 'fill-soft') + wrap(280, 92, L[1], 16, 16, { a: 'middle', w: 700 }) + box(410, 60, 140, 70) + T(480, 100, L[2], { a: 'middle', w: 700 }) +
      arrow(152, 85, 206, 85) + arrow(408, 105, 354, 105) + arrow(206, 108, 152, 108, 'f-muted') + arrow(354, 82, 408, 82, 'f-muted') + wrap(280, 172, L[3], 60, 15, { a: 'middle' }));
  },
  returns(L){
    const b = (x, h, cls, lab) => `<rect x="${x}" y="${190 - h}" width="80" height="${h}" rx="6" class="${cls}"/>` + wrap(x + 40, 210, lab, 16, 14, { a: 'middle', s: 12 });
    return svg(560, 240, b(40, 100, 'fill-line', L[0]) + b(170, 110, 'fill-ink', L[1]) + `<rect x="300" y="80" width="80" height="110" rx="6" class="fill-ink"/><rect x="300" y="50" width="80" height="30" rx="6" class="fill-gold"/>` + wrap(340, 210, L[2], 16, 14, { a: 'middle', s: 12 }) + arrow(390, 64, 430, 64, 'f-gold') + wrap(440, 60, L[3], 16, 15, { w: 700 }));
  },
  pie(L){
    const slices = 6, cx = 410, cy = 95, r = 62, c = 2 * Math.PI * (r - 14);
    const ring = Array.from({ length: slices }, (_, i) => `<circle cx="${cx}" cy="${cy}" r="${r - 14}" fill="none" stroke-width="26" class="${['f-ink', 'f-gold', 'f-muted', 'f-ink', 'f-gold', 'f-muted'][i]}" stroke-opacity="${[1, 1, 1, .55, .55, .55][i]}" stroke-dasharray="${c / slices - 3} ${c}" stroke-dashoffset="${-i * c / slices}" transform="rotate(-90 ${cx} ${cy})"/>`).join('');
    return svg(560, 230, `<circle cx="140" cy="95" r="${r}" class="fill-ink"/>` + T(140, 180, L[0], { a: 'middle', w: 700 }) + wrap(140, 200, L[2], 30, 14, { a: 'middle', s: 12 }) + ring + T(cx, 180, L[1], { a: 'middle', w: 700 }) + wrap(cx, 200, L[3], 30, 14, { a: 'middle', s: 12 }));
  },
  riskreturn(L){
    const pts = [[80, 185, L[2]], [170, 160, L[3]], [280, 120, L[4]], [380, 80, L[5]], [470, 40, L[6]]];
    return svg(560, 240, `<path class="f-muted" stroke-width="1" d="M40 205H530M40 205V15"/>` + arrow(40, 205, 530, 205, 'f-muted') + arrow(40, 205, 40, 15, 'f-muted') + T(530, 228, L[0], { a: 'end' }) + `<text x="20" y="110" transform="rotate(-90 20 110)" text-anchor="middle">${esc(L[1])}</text>` +
      line(pts.map(p => [p[0], p[1]]), 'f-muted', 1.2, '4 4') + pts.map(([x, y, s], i) => `<circle cx="${x}" cy="${y}" r="${7 + i * 2}" class="${i === 4 ? 'fill-gold' : 'fill-ink'}" fill-opacity="${.35 + i * .15}"/>` + T(x, y - 14 - i * 2, s, { a: 'middle', w: 650, s: 12 })).join(''));
  },
  orders(L){
    const asks = [101.2, 101.1, 101.0], bids = [100.9, 100.8, 100.7];
    const row = (y, p, cls, w) => `<rect x="150" y="${y}" width="${w}" height="20" rx="4" class="${cls}" fill-opacity=".22"/>` + T(140, y + 15, fmt.money(p), { a: 'end', s: 12, c: 'fill-text' });
    return svg(560, 240, asks.map((p, i) => row(20 + i * 26, p, 'fill-down', 70 + i * 30)).join('') + bids.map((p, i) => row(110 + i * 26, p, 'fill-up', 150 - i * 30)).join('') +
      `<path class="f-gold" stroke-width="2" stroke-dasharray="5 4" d="M150 98H330"/>` + T(340, 47, L[0], { w: 650 }) + T(340, 137, L[1], { w: 650 }) +
      `<rect x="150" y="162" width="90" height="20" rx="4" class="f-gold" fill="none" stroke-width="2"/>` + arrow(330, 172, 248, 172, 'f-gold') + wrap(340, 168, L[2], 26, 14, { s: 12 }) + arrow(330, 92, 238, 74, 'f-ink') + wrap(340, 88, L[3], 30, 14, { s: 12 }));
  },
  candle(L){
    const c = (x, up) => { const [o, cl] = up ? [150, 80] : [80, 150]; return `<path class="f-ink" stroke-width="2" d="M${x} 40V${Math.min(o, cl)}M${x} ${Math.max(o, cl)}V190"/><rect x="${x - 22}" y="${Math.min(o, cl)}" width="44" height="${Math.abs(o - cl)}" rx="4" class="${up ? 'fill-up' : 'fill-down'}"/>`; };
    return svg(560, 240, c(150, true) + c(400, false) +
      T(200, 44, L[0], { s: 12 }) + T(200, 84, L[1], { s: 12, w: 650 }) + T(200, 154, L[2], { s: 12, w: 650 }) + T(200, 194, L[3], { s: 12 }) + T(350, 84, L[2], { s: 12, a: 'end', w: 650 }) + T(350, 154, L[1], { s: 12, a: 'end', w: 650 }) +
      wrap(150, 218, L[4], 26, 14, { a: 'middle', s: 12 }) + wrap(400, 218, L[5], 26, 14, { a: 'middle', s: 12 }) + T(275, 118, L[6] || '', { a: 'middle', s: 11, c: 'fill-text' }));
  },
  trend(L){
    const p = [[30, 190], [90, 140], [130, 165], [200, 105], [240, 130], [310, 75], [350, 100], [430, 45], [470, 65], [530, 30]];
    const ma = p.map(([x, y], i) => [x, y + 25 - i * 1.2]);
    return svg(560, 230, line(p) + line(ma, 'f-gold', 2, '6 5') + [[90, 140], [200, 105], [310, 75], [430, 45]].map(([x, y]) => `<circle cx="${x}" cy="${y}" r="4" class="fill-up"/>`).join('') + [[130, 165], [240, 130], [350, 100]].map(([x, y]) => `<circle cx="${x}" cy="${y}" r="4" class="fill-ink"/>`).join('') +
      T(200, 92, L[0], { a: 'middle', s: 12, w: 650 }) + T(240, 155, L[1], { a: 'middle', s: 12, w: 650 }) + T(470, 100, L[2], { a: 'middle', s: 12 }));
  },
  supres(L){
    const p = [[30, 150], [70, 70], [110, 150], [150, 75], [200, 148], [250, 72], [300, 150], [350, 74], [400, 146], [440, 70], [480, 40], [530, 22]];
    return svg(560, 220, `<rect x="20" y="60" width="430" height="18" class="fill-down" fill-opacity=".14"/><rect x="20" y="140" width="430" height="18" class="fill-up" fill-opacity=".16"/>` + line(p) +
      T(25, 52, L[0], { s: 12, w: 650 }) + T(25, 180, L[1], { s: 12, w: 650 }) + `<circle cx="480" cy="40" r="5" class="fill-gold"/>` + T(492, 54, L[2], { s: 12, w: 650 }));
  },
  intraday(L){
    let y = 120; const p = Array.from({ length: 60 }, (_, i) => { y += Math.sin(i * 1.7) * 9 + Math.cos(i * .7) * 5; return [40 + i * 8, Math.max(30, Math.min(190, y))]; });
    return svg(560, 240, `<path class="f-muted" stroke-width="1" d="M40 200H520"/>` + line(p) + `<path class="f-gold" stroke-width="1.5" stroke-dasharray="4 4" d="M40 25V200M512 25V200"/>` + T(40, 218, L[0], { s: 12 }) + T(520, 218, L[1], { s: 12, a: 'end' }) + wrap(280, 18, L[2], 60, 14, { a: 'middle', s: 12 }));
  },
  emotions(L){
    const pts = [[30, 160], [90, 120], [150, 70], [200, 40], [250, 70], [300, 120], [350, 175], [400, 195], [450, 165], [520, 120]];
    const at = [1, 2, 3, 4, 5, 6, 8, 9];
    return svg(560, 230, line(pts.map(([x, y]) => [x, y]), 'f-ink', 2.4) + at.map((k, i) => `<circle cx="${pts[k][0]}" cy="${pts[k][1]}" r="4" class="${i === 2 ? 'fill-gold' : i === 5 ? 'fill-down' : 'fill-ink'}"/>` + T(pts[k][0], pts[k][1] + (pts[k][1] < 100 ? -12 : 20), L[i], { a: 'middle', s: 12, w: 650 })).join(''));
  },
  chain(L){
    const b = i => { const x = 20 + i * 185; return box(x, 40, 150, 120, i === 2 ? 'f-gold' : 'f-ink') + T(x + 14, 66, `${L[0]} ${i + 1}`, { w: 760 }) + `<rect x="${x + 14}" y="78" width="122" height="22" rx="5" class="fill-soft"/>` + T(x + 22, 93, L[1], { s: 11 }) + `<rect x="${x + 14}" y="108" width="122" height="38" rx="5" class="fill-soft"/>` + wrap(x + 22, 122, L[2], 20, 13, { s: 10 }) + (i < 2 ? arrow(x + 152, 100, x + 183, 100) : ''); };
    return svg(560, 210, b(0) + b(1) + b(2) + wrap(280, 190, L[3], 70, 15, { a: 'middle', s: 12 }));
  },
  halving(L){
    const steps = [[2009, 50], [2012, 25], [2016, 12.5], [2020, 6.25], [2024, 3.125]];
    const X = y => 50 + (y - 2009) / 19 * 460, Y = v => 200 - v / 50 * 160;
    let d = ''; steps.forEach(([yr, v], i) => { const nx = i < steps.length - 1 ? X(steps[i + 1][0]) : X(2028); d += (i ? `L${X(yr)} ${Y(v)}` : `M${X(yr)} ${Y(v)}`) + `L${nx} ${Y(v)}`; });
    return svg(560, 240, `<path class="f-muted" stroke-width="1" d="M50 200H520"/>` + `<path fill="none" class="f-ink" stroke-width="2.4" d="${d}"/>` + steps.map(([yr, v], i) => `<circle cx="${X(yr)}" cy="${Y(v)}" r="4" class="${i ? 'fill-gold' : 'fill-ink'}"/>` + T(X(yr) + 6, Y(v) - 8, String(v), { s: 12, w: 700, c: 'fill-text' }) + T(X(yr), 218, String(yr), { a: 'middle', s: 12 })).join('') + T(50, 22, L[0], { w: 650, s: 12 }) + T(X(2016), Y(12.5) - 26, L[1], { s: 11 }));
  },
  wallet(L){
    return svg(560, 200, box(20, 30, 240, 140) + `<path class="f-ink" stroke-width="1.8" fill="none" d="M50 70h40M50 82h60M50 94h30"/>` + T(40, 130, L[0], { w: 760 }) + wrap(40, 150, L[1], 30, 14, { s: 12 }) +
      box(300, 30, 240, 140, 'f-gold', 'fill-soft') + `<rect x="330" y="66" width="34" height="26" rx="5" class="f-ink fill-surface" stroke-width="1.8"/><path class="f-ink" stroke-width="1.8" fill="none" d="M337 66v-7a10 10 0 0 1 20 0v7"/>` + T(320, 130, L[2], { w: 760 }) + wrap(320, 150, L[3], 30, 14, { s: 12 }));
  },
  exchange(L){
    return svg(560, 210, box(20, 20, 245, 160) + `<circle cx="70" cy="70" r="22" class="f-ink fill-soft" stroke-width="1.6"/>` + arrow(96, 70, 150, 70) + box(156, 48, 90, 44, 'f-gold', 'fill-soft', 8) + T(40, 130, L[0], { w: 700 }) + wrap(40, 150, L[1], 30, 14, { s: 12 }) +
      box(295, 20, 245, 160) + `<circle cx="345" cy="70" r="22" class="f-ink fill-soft" stroke-width="1.6"/><rect x="380" y="56" width="34" height="28" rx="5" class="f-gold fill-surface" stroke-width="2"/>` + T(315, 130, L[2], { w: 700 }) + wrap(315, 150, L[3], 30, 14, { s: 12 }));
  },
  scam(L){
    return svg(560, 40 + L.length * 34, L.map((s, i) => `<circle cx="34" cy="${30 + i * 34}" r="12" class="fill-down" fill-opacity=".15"/><path class="f-down" stroke-width="2" d="M29 ${25 + i * 34}l10 10M39 ${25 + i * 34}l-10 10"/>` + T(58, 35 + i * 34, s, { w: 560 })).join(''));
  },
  waterfall(L){
    const Y = x => 200 - x * 1.6;
    const bars = [[100, 0, 'fill-ink', '$100'], [100, 30, 'fill-down', '\u2212$70'], [30, 24, 'fill-down', '\u2212$6'], [24, 0, 'fill-gold', '$24']];
    return svg(560, 240, bars.map(([top, bot, cls, lab], i) => `<rect x="${40 + i * 125}" y="${Y(top)}" width="90" height="${(top - bot) * 1.6}" rx="6" class="${cls}" fill-opacity="${i === 1 || i === 2 ? .75 : 1}"/>` + T(85 + i * 125, Y(top) - 8, lab, { a: 'middle', w: 700, c: 'fill-text' }) + T(85 + i * 125, 222, L[i], { a: 'middle', s: 12 })).join('') + `<path class="f-muted" stroke-width="1" d="M30 200H530"/>` + (i => '')(0));
  },
  supplydemand(L){
    return svg(560, 240, `<path class="f-muted" stroke-width="1" d="M60 200H520M60 200V20"/>` + line([[90, 40], [480, 180]], 'f-ink', 2.6) + line([[90, 180], [480, 40]], 'f-gold', 2.6) + `<circle cx="285" cy="110" r="6" class="fill-text"/><path class="f-muted" stroke-dasharray="4 4" stroke-width="1" d="M60 110H285V200"/>` +
      T(290, 222, L[1], { a: 'middle', s: 12 }) + `<text x="30" y="110" transform="rotate(-90 30 110)" text-anchor="middle">${esc(L[0])}</text>` + T(486, 186, L[2], { w: 700 }) + T(486, 42, L[3], { w: 700 }) + T(300, 104, L[4], { s: 12, w: 650 }));
  },
  inflation(L){
    const vals = [0, 10, 20, 30].map(y => 100 / 1.03 ** y);
    return svg(560, 240, vals.map((v, i) => `<rect x="${50 + i * 120}" y="${200 - v * 1.6}" width="80" height="${v * 1.6}" rx="6" class="${i ? 'fill-ink' : 'fill-gold'}" fill-opacity="${1 - i * .2}"/>` + T(90 + i * 120, 192 - v * 1.6, fmt.money(v, { d: 0 }), { a: 'middle', w: 700, c: 'fill-text' }) + T(90 + i * 120, 222, L[i], { a: 'middle', s: 12 })).join('') + T(500, 20, L[4], { a: 'end', s: 12, w: 650 }));
  },
  rates(L){
    const rows = L.slice(1, 5).map((s, i) => box(250, 20 + i * 48, 290, 38, 'f-muted', 'fill-surface', 8) + T(266, 44 + i * 48, s, { s: 13 }) + arrow(200, 70, 246, 39 + i * 48, 'f-muted')).join('');
    return svg(560, 220, box(20, 40, 170, 60, 'f-gold', 'fill-soft') + wrap(105, 66, L[0], 18, 16, { a: 'middle', w: 760 }) + rows);
  },
  cycle(L){
    const pts = Array.from({ length: 101 }, (_, i) => [40 + i * 4.8, 120 - Math.sin(i / 100 * Math.PI * 2.4 - .6) * 60 - i * .35]);
    const mark = (k, s, dy) => `<circle cx="${pts[k][0]}" cy="${pts[k][1]}" r="4" class="fill-gold"/>` + T(pts[k][0], pts[k][1] + dy, s, { a: 'middle', s: 12, w: 700 });
    return svg(560, 240, `<path class="f-muted" stroke-width="1" d="M40 215H530M40 215V20"/>` + line(pts) + mark(13, L[0], 22) + mark(31, L[1], -12) + mark(50, L[2], -12) + mark(73, L[3], 24) + T(530, 234, L[4], { a: 'end', s: 12 }) + T(46, 16, L[5], { s: 12 }));
  },
  fed(L){
    const steps = L.slice(0, 5); const w = 100;
    return svg(560, 140, steps.map((s, i) => box(6 + i * 111, 30, w, 76, i === 0 ? 'f-gold' : 'f-ink', i === 0 ? 'fill-soft' : 'fill-surface') + wrap(56 + i * 111, 58, s, 13, 14, { a: 'middle', s: 12, w: i === 0 ? 760 : 560 }) + (i < 4 ? arrow(8 + i * 111 + w, 68, 4 + (i + 1) * 111, 68) : '')).join(''));
  },
  gauges(L){
    const g = (cx, lab, f) => { const a = Math.PI * (1 - f), x = cx + Math.cos(a) * 52, y = 130 - Math.sin(a) * 52; return `<path class="f-muted" stroke-width="10" fill="none" stroke-linecap="round" d="M${cx - 62} 130A62 62 0 0 1 ${cx + 62} 130"/><path class="f-gold" stroke-width="10" fill="none" stroke-linecap="round" d="M${cx - 62} 130A62 62 0 0 1 ${(cx + Math.cos(a) * 62).toFixed(1)} ${(130 - Math.sin(a) * 62).toFixed(1)}"/><path class="f-ink" stroke-width="3" stroke-linecap="round" d="M${cx} 130L${x.toFixed(1)} ${y.toFixed(1)}"/><circle cx="${cx}" cy="130" r="5" class="fill-ink"/>` + T(cx, 165, lab, { a: 'middle', w: 700 }); };
    return svg(560, 190, g(100, L[0], .62) + g(280, L[1], .3) + g(460, L[2], .45));
  },
  ethereum(L){
    return svg(560, 180, box(10, 50, 150, 70) + wrap(85, 80, L[0], 17, 15, { a: 'middle', w: 650 }) + arrow(162, 85, 200, 85) + box(205, 30, 150, 110, 'f-gold', 'fill-soft') + wrap(280, 70, L[1], 17, 15, { a: 'middle', w: 760 }) + arrow(357, 85, 395, 85) + box(400, 50, 150, 70) + wrap(475, 80, L[2], 17, 15, { a: 'middle', w: 650 }) + wrap(280, 168, L[3], 70, 14, { a: 'middle', s: 12 }));
  },
};
export function figure(fig){
  try { return (F[fig?.type] || (() => ''))(fig.labels || []); }
  catch (e) { console.warn('figure', e); return ''; }
}
