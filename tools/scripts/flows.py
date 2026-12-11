import sys, re, json
sys.path.insert(0, '/home/claude/scripts')
from mocks import handle
from playwright.sync_api import sync_playwright
BASE = 'http://127.0.0.1:8790/'
res = []
def ok(name, cond, extra=''):
    res.append(cond); print(('PASS ' if cond else 'FAIL ') + name + (' :: ' + str(extra)[:160] if extra else ''))
SEED = {"v":2,"prefs":{"theme":"light","lang":"en"},"profile":{"onboarded":True,"name":"Sam","reasons":["investing"],"level":"beginner","interests":["stocks","crypto"],"goal":"basics","pace":"regular"}}
def newpage(b, vp=(1366, 900), seed=SEED, mobile=False):
    ctx = b.new_context(viewport={'width': vp[0], 'height': vp[1]}, is_mobile=mobile, has_touch=mobile, device_scale_factor=1)
    ctx.route(re.compile(r'^https?://(?!127\.0\.0\.1)'), handle)
    ctx.route_web_socket(re.compile(r'^wss?://'), lambda ws: None)
    ctx.add_init_script("if(!localStorage.getItem('bofao.v2'))localStorage.setItem('bofao.v2', %s)" % json.dumps(json.dumps(seed)))
    pg = ctx.new_page(); errs = []
    pg.on('pageerror', lambda e: errs.append(str(e)))
    pg.on('console', lambda m: m.type == 'error' and not re.search(r'Failed to load resource|net::ERR|WebSocket', m.text) and errs.append('console: ' + m.text))
    return ctx, pg, errs
with sync_playwright() as p:
    b = p.chromium.launch()
    ctx, pg, errs = newpage(b)
    # --- practice trade (crypto) ---
    pg.goto(BASE + '#/asset/c%3Abitcoin'); pg.wait_for_timeout(1200)
    pg.screenshot(path='/tmp/shots/v_coin.png')
    pg.locator('[data-trade="buy"]').first.click(); pg.wait_for_timeout(500)
    ok('ticket opens', pg.locator('.modal').count() == 1)
    pg.fill('#tk-amt', '2500'); pg.wait_for_timeout(300)
    ok('ticket preview shows units', 'BTC' in pg.inner_text('.modal'), pg.inner_text('.modal .tk-sum') if pg.locator('.modal .tk-sum').count() else '')
    pg.screenshot(path='/tmp/shots/v_ticket.png')
    pg.locator('.modal [data-go]').click(); pg.wait_for_timeout(1500)
    acc = pg.evaluate("JSON.parse(localStorage.getItem('bofao.v2')).pf")
    ok('trade recorded', acc and abs(acc['cash'] - 7500) < 0.01 and len(acc['trades']) == 1, {k: acc[k] for k in ('cash',)} if acc else acc)
    # overspend
    pg.locator('[data-trade="buy"]').first.click(); pg.wait_for_timeout(400)
    pg.fill('#tk-amt', '999999'); pg.wait_for_timeout(300)
    dis = pg.locator('.modal [data-go]').is_disabled()
    ok('cannot spend more than cash', dis, pg.inner_text('.modal')[:300])
    pg.keyboard.press('Escape'); pg.wait_for_timeout(300)
    # sell half
    pg.locator('[data-trade="sell"]').first.click(); pg.wait_for_timeout(400)
    pg.locator('.modal [data-pctq="50"]').click(); pg.wait_for_timeout(300)
    pg.locator('.modal [data-go]').click(); pg.wait_for_timeout(1500)
    acc = pg.evaluate("JSON.parse(localStorage.getItem('bofao.v2')).pf")
    ok('sell recorded', acc and len(acc['trades']) == 2 and acc['cash'] > 7500, acc['cash'] if acc else None)
    pg.goto(BASE + '#/practice'); pg.wait_for_timeout(1200)
    t = pg.inner_text('#view')
    ok('practice shows holding', 'Bitcoin' in t, t[:200])
    pg.screenshot(path='/tmp/shots/v_practice.png', full_page=True)
    # --- stock trade blocked without key ---
    pg.goto(BASE + '#/asset/MSFT'); pg.wait_for_timeout(900)
    ok('stock trade needs key', 'Connect live prices' in pg.inner_text('#view'))
    # --- connect a key (bad then good) ---
    pg.goto(BASE + '#/settings?s=data'); pg.wait_for_timeout(900)
    pg.fill('#fh-key', 'BADKEY12345'); pg.locator('[data-key-form] button').click(); pg.wait_for_timeout(2500)
    ok('bad key rejected', 'BADKEY' not in (pg.evaluate("localStorage.getItem('bofao.v2')") or ''), pg.inner_text('#view')[:120])
    pg.fill('#fh-key', 'goodkey123456'); pg.locator('[data-key-form] button').click(); pg.wait_for_timeout(3000)
    ok('good key saved', 'goodkey123456' in (pg.evaluate("localStorage.getItem('bofao.v2')") or ''))
    pg.goto(BASE + '#/asset/MSFT'); pg.wait_for_timeout(5000)
    t = pg.inner_text('#view')
    ok('stock live price shows', re.search(r'\$\d{3}\.\d\d', t) is not None, t[:200])
    pg.screenshot(path='/tmp/shots/v_msft_live.png', full_page=True)
    pg.locator('[data-trade="buy"]').first.click(); pg.wait_for_timeout(600)
    pg.fill('#tk-amt', '1000'); pg.wait_for_timeout(300)
    pg.locator('.modal [data-go]').click(); pg.wait_for_timeout(3500)
    acc = pg.evaluate("JSON.parse(localStorage.getItem('bofao.v2')).pf")
    closed = 'closed' in pg.inner_text('body').lower()
    ok('stock trade recorded', acc and len(acc['trades']) == 3, (len(acc['trades']) if acc else None, 'market-closed text' if closed else ''))
    exp = pg.evaluate("(async()=>{const m=await import('./js/core.js?v=2.0.0');return JSON.stringify(m.store.exportData())})()")
    ok('export strips key', 'goodkey123456' not in exp)
    # --- lesson complete ---
    pg.goto(BASE + '#/lesson/compound-interest'); pg.wait_for_timeout(1000)
    n = pg.evaluate("new Set([...document.querySelectorAll('[data-ans^=\"quiz:\"]')].map(b=>b.dataset.ans.split(':')[1])).size")
    for i in range(n):
        pg.locator(f'[data-ans^="quiz:{i}:"]').first.click(); pg.wait_for_timeout(150)
    if pg.locator('[data-ans^="check:"]').count(): pg.locator('[data-ans^="check:"]').first.click()
    pg.wait_for_timeout(800)
    t = pg.inner_text('#view')
    done = pg.evaluate("JSON.parse(localStorage.getItem('bofao.v2')).learn")
    ok('lesson completes', done and 'compound-interest' in json.dumps(done), json.dumps(done)[:200])
    # --- search palette ---
    pg.keyboard.press('/'); pg.wait_for_timeout(300)
    pg.keyboard.type('buff'); pg.wait_for_timeout(700)
    ok('search finds Buffett', 'Warren Buffett' in pg.inner_text('.palette'))
    pg.keyboard.press('Escape')
    # --- theme ---
    pg.locator('[data-act="theme"]').first.click(); pg.wait_for_timeout(300)
    ok('dark theme applied', pg.evaluate("document.documentElement.dataset.theme") == 'dark')
    pg.goto(BASE + '#/'); pg.wait_for_timeout(1200)
    pg.screenshot(path='/tmp/shots/v_dark_dash.png')
    pg.goto(BASE + '#/people/graham'); pg.wait_for_timeout(900)
    pg.screenshot(path='/tmp/shots/v_dark_person.png')
    ok('no errors (desktop)', not errs, errs[:4])
    ctx.close()
    # --- mobile ---
    ctx, pg, errs = newpage(b, (390, 844), mobile=True)
    for r in ['', 'markets', 'practice', 'learn', 'history', 'ai', 'asset/NVDA']:
        pg.goto(BASE + '#/' + r); pg.wait_for_timeout(1100)
        sw = pg.evaluate("document.documentElement.scrollWidth")
        ok('mobile no sideways scroll ' + (r or 'home'), sw <= 391, sw)
        pg.screenshot(path='/tmp/shots/m_' + (r.replace('/', '_') or 'home') + '.png')
    pg.locator('.tabbar [data-act="more"]').click(); pg.wait_for_timeout(400)
    ok('mobile more menu', pg.locator('.modal').count() == 1)
    pg.screenshot(path='/tmp/shots/m_more.png')
    ok('no errors (mobile)', not errs, errs[:4])
    ctx.close()
    b.close()
print(f"{sum(res)}/{len(res)} passed")
