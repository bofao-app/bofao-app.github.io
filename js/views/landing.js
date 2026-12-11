/* First visit: a calm, professional introduction before anything else. */
import { store, t, html, raw, esc, I, mount, on, fmt, lang, LANGS } from '../core.js';
import { brandMark } from '../icons.js';
import * as market from '../market.js';
import { lineChart } from '../charts.js';
import { ALL_LESSONS } from '../catalog.js';

const ill = {
  learn: `<svg viewBox="0 0 280 92" fill="none" aria-hidden="true">${[0, 1, 2, 3].map(i => `<circle cx="14" cy="${12 + i * 22}" r="6" stroke="currentColor" stroke-width="1.6" ${i < 2 ? 'fill="currentColor"' : ''}/><rect x="30" y="${8 + i * 22}" width="${[150, 120, 170, 96][i]}" height="8" rx="4" fill="currentColor" opacity="${i < 2 ? .9 : .18}"/>`).join('')}<path d="M14 18v8M14 40v8M14 62v8" stroke="currentColor" stroke-width="1.6"/><circle cx="14" cy="34" r="3" fill="var(--gold)" stroke="none"/></svg>`,
  practice: () => `<svg viewBox="0 0 220 92" fill="none" aria-hidden="true"><rect x="1" y="6" width="218" height="34" rx="10" stroke="currentColor" opacity=".35"/><rect x="5" y="10" width="105" height="26" rx="7" fill="var(--up)"/><text x="57" y="28" text-anchor="middle" font-size="12" font-weight="700" fill="#fff">${esc(t('trade.buy'))}</text><text x="164" y="28" text-anchor="middle" font-size="12" font-weight="700" fill="currentColor" opacity=".6">${esc(t('trade.sell'))}</text><rect x="1" y="50" width="218" height="38" rx="10" stroke="currentColor" opacity=".35"/><text x="14" y="74" font-size="17" font-weight="700" fill="currentColor">$ 1,000</text><circle cx="200" cy="69" r="5" fill="var(--gold)"/></svg>`,
  markets: `<svg viewBox="0 0 240 92" fill="none" aria-hidden="true">${[[20, 30, 60, 1], [48, 40, 70, 0], [76, 22, 52, 1], [104, 28, 50, 1], [132, 14, 44, 0], [160, 20, 40, 1], [188, 8, 30, 1], [216, 4, 26, 1]].map(([x, a, b, u]) => `<path d="M${x} ${a - 6}v${b - a + 12}" stroke="currentColor" stroke-width="1.4" opacity=".55"/><rect x="${x - 6}" y="${a}" width="12" height="${b - a}" rx="2" fill="${u ? 'var(--up)' : 'var(--down)'}"/>`).join('')}</svg>`,
  history: () => `<svg viewBox="0 0 260 92" fill="none" aria-hidden="true"><path d="M8 46h244" stroke="currentColor" stroke-width="1.6" opacity=".4"/>${[[24, esc(t('time.bc', { y: 3000 }))], [104, '1602'], [176, '1929'], [240, '2009']].map(([x, y], i) => `<circle cx="${x}" cy="46" r="${i === 3 ? 7 : 5}" fill="${i === 3 ? 'var(--gold)' : 'currentColor'}"/><text x="${x}" y="${i % 2 ? 76 : 26}" text-anchor="middle" font-size="12" font-weight="650" fill="currentColor">${y}</text>`).join('')}</svg>`,
  people: `<svg viewBox="0 0 260 92" fill="none" aria-hidden="true">${['WB', 'BG', 'JB', 'SN'].map((s, i) => `<circle cx="${36 + i * 62}" cy="46" r="27" stroke="currentColor" opacity=".35"/><circle cx="${36 + i * 62}" cy="46" r="22" stroke="currentColor" stroke-dasharray="3 3" opacity=".3"/><text x="${36 + i * 62}" y="52" text-anchor="middle" font-size="16" font-weight="760" fill="currentColor">${s}</text>`).join('')}</svg>`,
  ai: `<svg viewBox="0 0 260 92" fill="none" aria-hidden="true"><rect x="96" y="4" width="160" height="30" rx="12" fill="currentColor" opacity=".14"/><rect x="4" y="44" width="200" height="44" rx="12" stroke="currentColor" opacity=".35"/><rect x="16" y="56" width="140" height="7" rx="3.5" fill="currentColor" opacity=".7"/><rect x="16" y="70" width="96" height="7" rx="3.5" fill="currentColor" opacity=".35"/><circle cx="186" cy="66" r="5" fill="var(--gold)"/></svg>`,
};

export default async function landing(ctx){
  ctx.title(t('land.title'));
  const s = store.s;
  mount(ctx.el, html`<div class="landing">
    <header class="l-nav">
      <a class="brand" href="#/welcome">${raw(brandMark())}<span>Bofao</span></a>
      <div class="row-flex">
        <button class="btn btn-ghost btn-sm" data-act="lang">${I('globe')}<span>${lang.name}</span></button>
        ${s.profile.onboarded ? html`<a class="btn btn-secondary btn-sm" href="#/">${t('land.open')}</a>` : html`<a class="btn btn-secondary btn-sm hide-sm" href="#/" data-explore>${t('land.explore')}</a>`}
        <a class="btn btn-primary btn-sm" href="#/start">${t('land.start')}</a>
      </div>
    </header>

    <section class="l-hero">
      <div>
        <h1 class="t-display">${t('land.h1')}</h1>
        <p class="t-lead">${t('land.lead')}</p>
        <div class="l-cta"><a class="btn btn-primary btn-lg" href="#/start">${t('land.start')}</a><a class="btn btn-secondary btn-lg" href="#/" data-explore>${t('land.explore')}</a></div>
        <div class="l-points"><span>${I('lock', 'sm')}${t('land.p1')}</span><span>${I('markets', 'sm')}${t('land.p2')}</span><span>${I('translate', 'sm')}${t('land.p3')}</span></div>
      </div>
      <div class="l-live">
        <div class="lv-top">
          <div><div class="t-small muted">${t('land.liveCoin')}</div><div class="money money-lg" id="lv-price">—</div><div id="lv-chg" class="t-small" style="margin-top:4px"></div></div>
          <span class="tag">${t('land.thirtyDays')}</span>
        </div>
        <div class="hero-line" id="lv-chart" style="margin-top:14px;min-height:170px"><div class="skel" style="height:170px"></div></div>
        <div class="src" id="lv-src"></div>
        <div class="lv-acct">
          <div>${t('land.acct')}<b>${fmt.money(10000)}</b></div>
          <div>${t('land.lessons')}<b>${ALL_LESSONS.length}</b></div>
          <div>${t('land.langs')}<b>${LANGS.length}</b></div>
        </div>
      </div>
    </section>

    <section class="l-section">
      <h2 class="t-h1">${t('land.featH')}</h2>
      <div class="l-feat">
        <div class="f span7"><h3 class="t-h2">${t('land.f.learn.h')}</h3><p>${t('land.f.learn.p', { n: ALL_LESSONS.length })}</p><div class="ill">${raw(ill.learn)}</div></div>
        <div class="f span5 dark"><h3 class="t-h2">${t('land.f.practice.h')}</h3><p>${t('land.f.practice.p')}</p><div class="ill">${raw(ill.practice())}</div></div>
        <div class="f span4"><h3 class="t-h2">${t('land.f.markets.h')}</h3><p>${t('land.f.markets.p')}</p><div class="ill">${raw(ill.markets)}</div></div>
        <div class="f span4"><h3 class="t-h2">${t('land.f.history.h')}</h3><p>${t('land.f.history.p')}</p><div class="ill">${raw(ill.history())}</div></div>
        <div class="f span4"><h3 class="t-h2">${t('land.f.people.h')}</h3><p>${t('land.f.people.p')}</p><div class="ill">${raw(ill.people)}</div></div>
        <div class="f span7"><h3 class="t-h2">${t('land.f.ai.h')}</h3><p>${t('land.f.ai.p')}</p><div class="ill">${raw(ill.ai)}</div></div>
        <div class="f span5"><h3 class="t-h2">${t('land.f.lang.h')}</h3><p>${t('land.f.lang.p')}</p><div class="l-langs">${LANGS.map(l => html`<span class="tag">${l.name}</span>`)}</div></div>
      </div>
    </section>

    <section class="l-section">
      <h2 class="t-h1">${t('land.howH')}</h2>
      <ol class="l-steps">
        <li><h3 class="t-h3">${t('land.how1.h')}</h3><p>${t('land.how1.p')}</p></li>
        <li><h3 class="t-h3">${t('land.how2.h')}</h3><p>${t('land.how2.p')}</p></li>
        <li><h3 class="t-h3">${t('land.how3.h')}</h3><p>${t('land.how3.p')}</p></li>
      </ol>
    </section>

    <section class="l-section">
      <h2 class="t-h1">${t('land.trustH')}</h2>
      <div class="l-legal">
        <div>${I('lock')}<div><h3 class="t-h3">${t('land.t1.h')}</h3><p>${t('land.t1.p')}</p></div></div>
        <div>${I('scale')}<div><h3 class="t-h3">${t('land.t2.h')}</h3><p>${t('land.t2.p')}</p></div></div>
        <div>${I('shield')}<div><h3 class="t-h3">${t('land.t3.h')}</h3><p>${t('land.t3.p')}</p></div></div>
      </div>
    </section>

    <section class="l-final"><div class="box"><div><h2 class="t-h1">${t('land.finalH')}</h2><p style="opacity:.8;margin-top:8px">${t('land.finalP')}</p></div><a class="btn btn-primary btn-lg" href="#/start">${t('land.start')}</a></div></section>

    <footer class="l-foot"><span>${t('land.foot')}</span><nav><a href="#/legal">${t('legal.title')}</a><a href="#/legal">${t('legal.sources')}</a><a href="#/" data-explore>${t('land.explore')}</a></nav></footer>
  </div>`);

  ctx.add(on(ctx.el, 'click', '[data-explore]', () => {
    if (!store.s.profile.onboarded) { store.s.profile.onboarded = true; store.s.profile.skipped = true; store.save(); }
  }));

  // A real chart: Bitcoin's last 30 days from CoinGecko
  let chart = null;
  ctx.add(() => chart?.destroy());
  try {
    const [pts, coin] = await Promise.all([market.cryptoChart('bitcoin', 30), market.cryptoOne('bitcoin')]);
    if (!ctx.live()) return;
    mount(document.getElementById('lv-price'), fmt.money(coin.price));
    const first = pts[0].v, pct = (coin.price - first) / first * 100;
    mount(document.getElementById('lv-chg'), html`<span class="chg ${pct >= 0 ? 'up' : 'down'}">${fmt.pct(pct)}</span> <span class="muted">${t('land.in30')}</span>`);
    chart = lineChart(document.getElementById('lv-chart'), pts, { height: 170, noY: true, noX: true, animate: !matchMedia('(prefers-reduced-motion: reduce)').matches, days: 30, label: t('land.liveCoin') });
    mount(document.getElementById('lv-src'), html`${t('src.coingecko')}, ${fmt.dateTime(coin.t)}`);
  } catch {
    if (!ctx.live()) return;
    mount(document.getElementById('lv-chart'), html`<div class="note" style="margin-top:6px">${I('info')}<span>${t('land.offline')}</span></div>`);
  }
}
