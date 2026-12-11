/* Settings: profile, language, theme, live data, Bofao AI and your saved data. */
import { store, t, html, raw, I, mount, on, LANGS, lang, setLang, toast, confirmBox, fmt, go, applyTheme, VERSION } from '../core.js';
import * as market from '../market.js';
import * as pf from '../portfolio.js';
import * as ai from '../ai.js';

export default async function settings(ctx){
  ctx.title(t('nav.settings'));
  const s = store.s, p = s.profile;
  const st = await ai.aiStatus();
  if (!ctx.live()) return;
  const keyMasked = s.keys.finnhub ? '••••' + s.keys.finnhub.slice(-4) : '';
  const answer = (k, v) => v && (!Array.isArray(v) || v.length) ? (Array.isArray(v) ? v.map(x => t(`ob.o.${k}.${x}`)).join(', ') : t(`ob.o.${k}.${v}`)) : t('settings.notSet');
  mount(ctx.el, html`
    <div class="ph"><div class="ph-text"><h1 class="t-h1">${t('settings.title')}</h1></div></div>
    <div class="stack" style="max-width:860px">
      <section class="panel" id="s-profile"><h2 class="t-h2" style="margin-bottom:6px">${t('settings.profile')}</h2>
        <div class="set-row"><div class="grow"><b>${t('settings.name')}</b><div class="hint">${p.name || t('settings.notSet')}</div></div></div>
        <div class="set-row"><div class="grow"><b>${t('ob.q.level')}</b><div class="hint">${answer('level', p.level)}</div></div></div>
        <div class="set-row"><div class="grow"><b>${t('ob.q.interests')}</b><div class="hint">${answer('interests', p.interests)}</div></div></div>
        <div class="set-row"><div class="grow"><b>${t('ob.q.goal')}</b><div class="hint">${answer('goal', p.goal)}</div></div><a class="btn btn-secondary btn-sm" href="#/start?edit=1">${I('edit', 'sm')}${t('settings.editAnswers')}</a></div>
      </section>
      <section class="panel" id="s-look"><h2 class="t-h2" style="margin-bottom:6px">${t('settings.lookLang')}</h2>
        <div class="set-row"><div class="grow"><label for="s-lang"><b>${t('settings.language')}</b></label><div class="hint">${t('settings.languageHint')}</div></div><select class="select" id="s-lang" style="width:auto;min-width:180px">${LANGS.map(l => html`<option value="${l.code}" ${l.code === lang.code ? raw('selected') : ''}>${l.name}</option>`)}</select></div>
        <div class="set-row"><div class="grow"><b>${t('settings.theme')}</b></div><div class="seg" role="group">${['auto', 'light', 'dark'].map(m => html`<button data-theme-set="${m}" aria-pressed="${s.prefs.theme === m}">${t('settings.theme.' + m)}</button>`)}</div></div>
      </section>
      <section class="panel" id="s-data"><h2 class="t-h2" style="margin-bottom:6px">${t('connect.title')}</h2><p class="muted t-small" style="max-width:68ch">${t('connect.sub')}</p>
        <div class="set-row"><div class="grow"><b>${t('connect.crypto')}</b><div class="hint">${t('connect.cryptoP')}</div></div><span class="tag up">${t('connect.on')}</span></div>
        <div class="set-row"><div class="grow"><b>${t('connect.charts')}</b><div class="hint">${t('connect.chartsP')}</div></div><span class="tag up">${t('connect.on')}</span></div>
        <div class="set-row" style="align-items:flex-start"><div class="grow"><b>${t('connect.stocks')}</b><div class="hint">${t('connect.stocksP')}</div>
          ${s.keys.finnhub ? html`<div class="row-flex" style="margin-top:12px"><span class="tag up">${I('check', 'sm')}${t('connect.connected', { key: keyMasked })}</span><button class="btn btn-ghost btn-sm" data-disconnect>${t('connect.disconnect')}</button></div>`
          : html`<ol style="margin:14px 0 0;padding-inline-start:20px;display:flex;flex-direction:column;gap:10px;color:var(--text-2);font-size:.93rem">
              <li>${t('connect.step1')} <a class="link" href="https://finnhub.io/register" target="_blank" rel="noopener noreferrer">${t('connect.step1a')}</a></li>
              <li>${t('connect.step2')}</li>
              <li>${t('connect.step3')}<form class="row-flex" data-key-form style="margin-top:8px;flex-wrap:nowrap"><label class="sr" for="fh-key">${t('connect.keyLabel')}</label><input class="input" id="fh-key" type="password" autocomplete="off" spellcheck="false" maxlength="80" placeholder="${t('connect.keyPh')}"><button class="btn btn-primary">${t('connect.connect')}</button></form><div id="key-msg" role="status" style="margin-top:8px"></div></li>
            </ol>`}
          <p class="hint" style="margin-top:12px">${I('lock', 'sm')} ${t('connect.private')}</p></div></div>
      </section>
      <section class="panel" id="s-ai"><h2 class="t-h2" style="margin-bottom:6px">${t('nav.ai')}</h2>
        <div class="set-row"><div class="grow"><b>${t('settings.aiStatus')}</b><div class="hint">${st.ok ? t(st.via === 'preview' ? 'ai.viaPreview' : 'ai.connected') : t('ai.offText')}</div></div><span class="tag ${st.ok ? 'up' : ''}">${st.ok ? t('connect.on') : t('connect.off')}</span></div>
        <div class="set-row"><div class="grow"><b>${t('settings.aiUsage')}</b><div class="hint">${t('settings.aiUsageP', { n: ai.usedToday() })}</div></div></div>
        ${!st.ok ? html`<div class="note" style="margin-top:8px">${I('info')}<span>${t('settings.aiOwner')}</span></div>` : ''}
        <div class="set-row"><div class="grow"><b>${t('settings.aiHistory')}</b><div class="hint">${t('settings.aiHistoryP', { n: ai.chats().length })}</div></div><button class="btn btn-secondary btn-sm" data-clear-ai ${ai.chats().length ? '' : raw('disabled')}>${t('settings.clear')}</button></div>
      </section>
      <section class="panel" id="s-yours"><h2 class="t-h2" style="margin-bottom:6px">${t('settings.yourData')}</h2><p class="muted t-small">${t('settings.yourDataP')}</p>
        <div class="set-row"><div class="grow"><b>${t('settings.export')}</b><div class="hint">${t('settings.exportP')}</div></div><button class="btn btn-secondary btn-sm" data-export>${I('download', 'sm')}${t('settings.exportA')}</button></div>
        <div class="set-row"><div class="grow"><b>${t('settings.import')}</b><div class="hint">${t('settings.importP')}</div></div><label class="btn btn-secondary btn-sm">${I('upload', 'sm')}${t('settings.importA')}<input type="file" accept="application/json,.json" data-import hidden></label></div>
        <div class="set-row"><div class="grow"><b>${t('practice.reset')}</b><div class="hint">${t('settings.resetPfP')}</div></div><button class="btn btn-secondary btn-sm" data-reset-pf>${t('practice.resetOk')}</button></div>
        <div class="set-row"><div class="grow"><b>${t('settings.resetAll')}</b><div class="hint">${t('settings.resetAllP')}</div></div><button class="btn btn-danger btn-sm" data-reset-all>${t('settings.resetAllA')}</button></div>
      </section>
      <section class="panel"><div class="set-row"><div class="grow"><b>${t('legal.title')}</b><div class="hint">${t('settings.legalP')}</div></div><a class="btn btn-secondary btn-sm" href="#/legal">${t('common.open')}</a></div>
        <div class="set-row"><div class="grow"><b>${t('settings.about')}</b><div class="hint">${t('settings.aboutP', { v: VERSION })}</div></div><a class="btn btn-ghost btn-sm" href="#/welcome">${t('settings.intro')}</a></div></section>
    </div>`);
  const sec = ctx.query.get('s');
  if (sec) document.getElementById('s-' + sec)?.scrollIntoView({ block: 'start' });

  ctx.add(on(ctx.el, 'change', '#s-lang', async e => { store.s.prefs.lang = e.target.value; store.save(); await setLang(e.target.value); }));
  ctx.add(on(ctx.el, 'click', '[data-theme-set]', (e, b) => { store.s.prefs.theme = b.dataset.themeSet; store.save(); applyTheme(); ctx.el.querySelectorAll('[data-theme-set]').forEach(x => x.setAttribute('aria-pressed', String(x === b))); }));
  ctx.add(on(ctx.el, 'submit', '[data-key-form]', async e => {
    e.preventDefault();
    const inp = ctx.el.querySelector('#fh-key'); const key = inp.value.trim(); const msg = ctx.el.querySelector('#key-msg');
    if (!/^[A-Za-z0-9_-]{8,80}$/.test(key)) { mount(msg, html`<span class="err">${t('connect.badFormat')}</span>`); return; }
    mount(msg, html`<span class="muted t-small">${t('connect.testing')}</span>`);
    const r = await market.testKey(key);
    if (!ctx.live()) return;
    if (r.ok) { store.s.keys.finnhub = key; store.save(); market.resetStockData(); toast(t('connect.success'), { icon: 'check' }); go('settings?s=data'); }
    else mount(msg, html`<span class="err">${t('connect.fail.' + (['bad-key', 'busy', 'no-data'].includes(r.code) ? r.code : 'network'))}</span>`);
  }));
  ctx.add(on(ctx.el, 'click', '[data-disconnect]', async () => { if (await confirmBox(t('connect.disconnect'), t('connect.disconnectP'), t('connect.disconnect'))) { store.s.keys.finnhub = ''; store.save(); market.resetStockData(); go('settings?s=data'); } }));
  ctx.add(on(ctx.el, 'click', '[data-clear-ai]', async () => { if (await confirmBox(t('settings.aiHistory'), t('settings.clearAiP'), t('settings.clear'), true)) { store.s.ai.chats = []; store.save(); go('settings?s=ai'); } }));
  ctx.add(on(ctx.el, 'click', '[data-export]', () => {
    const blob = new Blob([store.exportData()], { type: 'application/json' });
    const a = Object.assign(document.createElement('a'), { href: URL.createObjectURL(blob), download: `bofao-backup-${new Date().toISOString().slice(0, 10)}.json` });
    document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 2000);
  }));
  ctx.add(on(ctx.el, 'change', '[data-import]', async e => {
    const f = e.target.files?.[0]; if (!f) return;
    if (f.size > 2e6) { toast(t('settings.importBig'), { icon: 'alert' }); return; }
    try { store.importData(await f.text()); toast(t('settings.importDone'), { icon: 'check' }); location.reload(); }
    catch { toast(t('settings.importBad'), { icon: 'alert', ms: 4000 }); }
  }));
  ctx.add(on(ctx.el, 'click', '[data-reset-pf]', async () => { if (await confirmBox(t('practice.resetH'), t('practice.resetP'), t('practice.resetOk'), true)) { pf.reset(); toast(t('practice.resetDone'), { icon: 'refresh' }); } }));
  ctx.add(on(ctx.el, 'click', '[data-reset-all]', async () => { if (await confirmBox(t('settings.resetAll'), t('settings.resetAllConfirm'), t('settings.resetAllA'), true)) { store.resetAll(); location.hash = '#/welcome'; location.reload(); } }));
}
