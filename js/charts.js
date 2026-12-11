/* Bofao charts: hand-drawn SVG for real data (crypto prices, your practice account, company figures).
   Lines are ink; the latest point is the gold dot from Bofao's logo. */
import { fmt } from './core.js';

function thin(pts, max){ if (pts.length <= max) return pts; const step = pts.length / max; const out = []; for (let i = 0; i < max; i++) out.push(pts[Math.floor(i * step)]); out[out.length - 1] = pts[pts.length - 1]; return out; }
function niceTicks(min, max, n = 4){
  const span = max - min || Math.abs(max) || 1; const raw = span / n; const mag = 10 ** Math.floor(Math.log10(raw)); const f = raw / mag;
  const step = (f >= 5 ? 10 : f >= 2 ? 5 : f >= 1 ? 2 : 1) * mag / (f >= 5 ? 1 : 1);
  const lo = Math.ceil(min / step) * step; const out = []; for (let v = lo; v <= max + 1e-9; v += step) out.push(+v.toPrecision(12)); return out;
}

export function sparkline(vals, w = 90, h = 30){
  vals = (vals || []).filter(Number.isFinite);
  if (vals.length < 2) return '';
  vals = thin(vals.map((v, i) => ({ v, i })), 60).map(p => p.v);
  const min = Math.min(...vals), max = Math.max(...vals), r = max - min || 1, step = w / (vals.length - 1);
  const d = vals.map((v, i) => (i ? 'L' : 'M') + (i * step).toFixed(1) + ' ' + (h - 2 - (v - min) / r * (h - 4)).toFixed(1)).join('');
  return `<svg class="spark ${vals[vals.length - 1] >= vals[0] ? 'up' : 'down'}" viewBox="0 0 ${w} ${h}" preserveAspectRatio="none" aria-hidden="true"><path d="${d}"/></svg>`;
}

/* Interactive line chart. pts: [{t, v}] (t = ms). Returns { destroy }. */
export function lineChart(el, pts, o = {}){
  pts = thin((pts || []).filter(p => Number.isFinite(p.t) && Number.isFinite(p.v)), o.max || 400);
  if (pts.length < 2) { el.innerHTML = ''; return { destroy(){} }; }
  const H = o.height || 280;
  const pad = { l: 4, r: o.noY ? 6 : 64, t: 14, b: o.noX ? 6 : 26 };
  const fy = o.fmtY || (v => fmt.money(v));
  const fx = o.fmtX || (t => fmt.date(t, o.days && o.days <= 2 ? { timeStyle: 'short' } : { month: 'short', day: 'numeric', ...(o.days > 200 ? { year: '2-digit' } : {}) }));
  el.classList.add('chart');
  let W = 0, geo = null;
  function draw(){
    W = Math.max(240, el.clientWidth || 600);
    const iw = W - pad.l - pad.r, ih = H - pad.t - pad.b;
    let min = Math.min(...pts.map(p => p.v)), max = Math.max(...pts.map(p => p.v));
    if (o.baseline != null) { min = Math.min(min, o.baseline); max = Math.max(max, o.baseline); }
    const span = max - min || Math.abs(max) * 0.02 || 1; min -= span * 0.08; max += span * 0.08;
    const t0 = pts[0].t, t1 = pts[pts.length - 1].t, ts = t1 - t0 || 1;
    const X = t => pad.l + (t - t0) / ts * iw, Y = v => pad.t + (1 - (v - min) / (max - min)) * ih;
    geo = { X, Y, iw, ih };
    const line = pts.map((p, i) => (i ? 'L' : 'M') + X(p.t).toFixed(1) + ' ' + Y(p.v).toFixed(1)).join('');
    const area = line + `L${X(t1).toFixed(1)} ${pad.t + ih}L${X(t0).toFixed(1)} ${pad.t + ih}Z`;
    const yt = o.noY ? [] : niceTicks(min, max, 4);
    const xt = o.noX ? [] : [0, 0.25, 0.5, 0.75, 1].map(f => t0 + f * ts);
    const last = pts[pts.length - 1];
    const len = pts.reduce((s, p, i) => i ? s + Math.hypot(X(p.t) - X(pts[i - 1].t), Y(p.v) - Y(pts[i - 1].v)) : 0, 0);
    el.innerHTML = `<svg viewBox="0 0 ${W} ${H}" height="${H}" role="img" aria-label="${o.label || ''}">
      ${yt.map(v => `<line class="grid-l" x1="${pad.l}" x2="${pad.l + iw}" y1="${Y(v).toFixed(1)}" y2="${Y(v).toFixed(1)}"/><text class="axis-t" x="${W - pad.r + 8}" y="${(Y(v) + 4).toFixed(1)}">${fy(v)}</text>`).join('')}
      ${xt.map((tt, i) => `<text class="axis-t" x="${X(tt).toFixed(1)}" y="${H - 6}" text-anchor="${i === 0 ? 'start' : i === 4 ? 'end' : 'middle'}">${fx(tt)}</text>`).join('')}
      ${o.baseline != null ? `<line x1="${pad.l}" x2="${pad.l + iw}" y1="${Y(o.baseline).toFixed(1)}" y2="${Y(o.baseline).toFixed(1)}" stroke="var(--gold)" stroke-dasharray="4 4" stroke-width="1"/>` : ''}
      <path d="${area}" fill="var(--ink)" fill-opacity=".055" stroke="none"/>
      <path class="ln ${o.animate ? 'draw' : ''}" style="--len:${Math.ceil(len)}" d="${line}"/>
      <line class="xh" x1="0" x2="0" y1="${pad.t}" y2="${pad.t + ih}" visibility="hidden"/>
      <circle class="tip-dot" r="5" cx="${X(last.t).toFixed(1)}" cy="${Y(last.v).toFixed(1)}"/>
    </svg><div class="chart-tip" hidden></div>`;
  }
  draw();
  const svgPt = e => { const r = el.getBoundingClientRect(); return (e.clientX - r.left) / r.width * W; };
  function move(e){
    if (!geo || o.interactive === false) return;
    const x = svgPt(e); let best = 0, bd = Infinity;
    for (let i = 0; i < pts.length; i++) { const d = Math.abs(geo.X(pts[i].t) - x); if (d < bd) { bd = d; best = i; } }
    const p = pts[best], cx = geo.X(p.t), cy = geo.Y(p.v);
    const xh = el.querySelector('.xh'), dot = el.querySelector('.tip-dot'), tip = el.querySelector('.chart-tip');
    xh.setAttribute('x1', cx); xh.setAttribute('x2', cx); xh.setAttribute('visibility', 'visible');
    dot.setAttribute('cx', cx); dot.setAttribute('cy', cy);
    tip.hidden = false;
    tip.innerHTML = `${fy(p.v)} <span class="d">${fmt.date(p.t, o.days && o.days <= 2 ? { dateStyle: 'medium', timeStyle: 'short' } : { dateStyle: 'medium' })}</span>`;
    const left = Math.min(W - 70, Math.max(70, cx)) / W * el.clientWidth;
    tip.style.left = left + 'px';
    o.onHover?.(p);
  }
  function leave(){
    if (!geo) return;
    const last = pts[pts.length - 1];
    el.querySelector('.xh')?.setAttribute('visibility', 'hidden');
    const dot = el.querySelector('.tip-dot'); dot?.setAttribute('cx', geo.X(last.t)); dot?.setAttribute('cy', geo.Y(last.v));
    const tip = el.querySelector('.chart-tip'); if (tip) tip.hidden = true;
    o.onHover?.(null);
  }
  el.addEventListener('pointermove', move); el.addEventListener('pointerleave', leave);
  const ro = new ResizeObserver(() => { if (Math.abs((el.clientWidth || 0) - W) > 4) draw(); });
  ro.observe(el);
  return { destroy(){ ro.disconnect(); el.removeEventListener('pointermove', move); el.removeEventListener('pointerleave', leave); } };
}

/* Donut for allocations: slices [{label, value, color}] */
export function donut(slices, size = 132){
  const total = slices.reduce((s, x) => s + x.value, 0) || 1; const r = size / 2 - 10, c = 2 * Math.PI * r; let acc = 0;
  return `<svg width="${size}" height="${size}" viewBox="0 0 ${size} ${size}" role="img" aria-hidden="true"><g transform="rotate(-90 ${size / 2} ${size / 2})">${
    slices.map(sl => { const len = sl.value / total * c; const seg = `<circle cx="${size / 2}" cy="${size / 2}" r="${r}" fill="none" stroke="${sl.color}" stroke-width="16" stroke-dasharray="${Math.max(0, len - 1.5)} ${c}" stroke-dashoffset="${-acc}"/>`; acc += len; return seg; }).join('')
  }</g></svg>`;
}

/* Simple bars for yearly company figures */
export function bars(items, o = {}){
  items = items.filter(x => Number.isFinite(x.v)); if (!items.length) return '';
  const W = 320, H = o.height || 150, pb = 22, pt = 18, max = Math.max(...items.map(x => Math.abs(x.v))) || 1, bw = W / items.length;
  return `<svg viewBox="0 0 ${W} ${H}" width="100%" role="img" aria-label="${o.label || ''}">${items.map((x, i) => {
    const h = Math.abs(x.v) / max * (H - pb - pt); const y = H - pb - h;
    return `<rect x="${i * bw + bw * 0.2}" y="${y}" width="${bw * 0.6}" height="${Math.max(1, h)}" rx="4" fill="${x.v < 0 ? 'var(--down)' : 'var(--ink)'}" fill-opacity="${i === items.length - 1 ? 1 : 0.55}"/><text x="${i * bw + bw / 2}" y="${y - 5}" text-anchor="middle" class="axis-t" style="fill:var(--text-2);font-size:11px">${o.fmt ? o.fmt(x.v) : x.v}</text><text x="${i * bw + bw / 2}" y="${H - 6}" text-anchor="middle" class="axis-t" style="fill:var(--faint);font-size:11px">${x.label}</text>`;
  }).join('')}</svg>`;
}
export const PALETTE = ['var(--ink)', 'var(--gold)', 'var(--info)', 'var(--up)', '#9A6A34', '#7B5AA6', '#2E8299', 'var(--down)', 'var(--muted)', '#5E8C46'];
