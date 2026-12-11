/* Everything you've saved and watched, in one place. */
import { store, t, html, I, mount, on, content, mono, initials } from '../core.js';
import * as market from '../market.js';

export default async function saved(ctx){
  ctx.title(t('nav.saved'));
  const [L, P, H, G] = await Promise.all(['lessons', 'people', 'history', 'glossary'].map(n => content(n).catch(() => null)));
  await market.universe().catch(() => {});
  if (!ctx.live()) return;
  const s = store.s.saved; const watch = store.s.watch.lists[0].items;
  const group = (title, icon, items, empty) => html`<section class="panel flush"><div class="panel-h"><h2 class="t-h3">${I(icon)}${title}</h2><span class="muted t-small">${items.length}</span></div>${items.length ? html`<div class="rows">${items}</div>` : html`<p class="muted t-small" style="padding:4px 20px 20px">${empty}</p>`}</section>`;
  mount(ctx.el, html`
    <div class="ph"><div class="ph-text"><h1 class="t-h1">${t('saved.title')}</h1><p class="ph-sub">${t('saved.sub')}</p></div></div>
    <div class="grid g2">
      ${group(t('saved.watch'), 'eye', watch.map(id => { const a = market.lookup(id); if (!a) return ''; const isC = market.isCrypto(id); return html`<a class="rowi" href="#/asset/${encodeURIComponent(id)}">${mono(isC ? (a.sym || id.slice(2)) : (a.fh || a.id), market.assetName(a), isC ? 'crypto' : '')}<span class="grow"><span class="title">${market.assetName(a)}</span><span class="sub">${isC ? t('sector.crypto') : (a.fh || a.id)}</span></span></a>`; }), t('saved.watchEmpty'))}
      ${group(t('saved.lessons'), 'learn', s.lessons.filter(id => L?.data.items[id]).map(id => html`<a class="rowi" href="#/lesson/${id}">${I('learn', 'sm')}<span class="grow title">${L.data.items[id].title}</span></a>`), t('saved.empty'))}
      ${group(t('saved.people'), 'people', s.people.filter(id => P?.data.items[id]).map(id => html`<a class="rowi" href="#/people/${id}"><span class="portrait" style="width:34px;height:34px;font-size:.75rem">${initials(P.data.items[id].name)}</span><span class="grow title">${P.data.items[id].name}</span></a>`), t('saved.empty'))}
      ${group(t('saved.events'), 'history', s.events.filter(id => H?.data.items[id]).map(id => html`<a class="rowi" href="#/history/${id}"><span class="tag">${H.data.items[id].date}</span><span class="grow title">${H.data.items[id].title}</span></a>`), t('saved.empty'))}
      ${group(t('saved.terms'), 'bookmark', s.terms.filter(id => G?.data.items[id]).map(id => html`<a class="rowi" href="#/glossary?q=${encodeURIComponent(G.data.items[id].term)}"><span class="grow"><span class="title">${G.data.items[id].term}</span><span class="sub">${G.data.items[id].def}</span></span></a>`), t('saved.empty'))}
    </div>`);
}
