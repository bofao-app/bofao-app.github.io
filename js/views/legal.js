/* Plain-language legal notes, privacy and data sources. */
import { t, html, I, mount } from '../core.js';

export default async function legal(ctx){
  ctx.title(t('legal.title'));
  const sec = k => html`<h2 id="l-${k}">${t('legal.' + k + '.h')}</h2><p>${t('legal.' + k + '.p')}</p>`;
  mount(ctx.el, html`<div class="legal-doc prose" style="max-width:760px">
    <div class="ph"><div class="ph-text"><h1 class="t-h1">${t('legal.title')}</h1><p class="ph-sub">${t('legal.sub')}</p></div></div>
    <div class="note gold">${I('scale')}<span>${t('legal.summary')}</span></div>
    ${sec('edu')}${sec('virtual')}${sec('advice')}
    <h2 id="l-data">${t('legal.sources')}</h2><p>${t('legal.data.p')}</p>
    <ul>
      <li>${t('legal.data.coingecko')} <a class="link" href="https://www.coingecko.com/" target="_blank" rel="noopener noreferrer">CoinGecko</a></li>
      <li>${t('legal.data.tradingview')} <a class="link" href="https://www.tradingview.com/" target="_blank" rel="noopener nofollow">TradingView</a></li>
      <li>${t('legal.data.finnhub')} <a class="link" href="https://finnhub.io/" target="_blank" rel="noopener noreferrer">Finnhub</a></li>
      <li>${t('legal.data.ai')}</li>
    </ul>
    <p>${t('legal.data.delay')}</p>
    ${sec('privacy')}${sec('ai')}${sec('age')}${sec('content')}
    <p class="src" style="margin-top:28px">${t('legal.updated')}</p>
  </div>`);
  const h = ctx.query.get('s'); if (h) document.getElementById('l-' + h)?.scrollIntoView();
}
