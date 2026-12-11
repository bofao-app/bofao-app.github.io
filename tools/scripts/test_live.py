import json, subprocess, sys, time, math
from urllib.parse import urlparse, parse_qs
from playwright.sync_api import sync_playwright
SITE, OUT = sys.argv[1], sys.argv[2]
srv = subprocess.Popen([sys.executable, "-m", "http.server", "8770", "--bind", "127.0.0.1"], cwd=SITE, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL); time.sleep(1)
URL = "http://127.0.0.1:8770/index.html"
res = []
def check(n, c, x=""): res.append(c); print(("PASS " if c else "FAIL ") + n + (f" :: {x}" if x != "" else ""))
def make_mock(history=True, quotes_fail=False, seen=None):
    def h(route):
        u = urlparse(route.request.url); q = {k: v[0] for k, v in parse_qs(u.query).items()}; t = q.get("type", "status")
        if seen is not None: seen.append(t)
        J = lambda b, s=200: route.fulfill(status=s, content_type="application/json", body=json.dumps(b))
        now = int(time.time()) - 60
        if t == "status": return J({"ok": True, "quotes": True, "history": history})
        if t == "quotes":
            if quotes_fail: return J({"error": "The price service is busy. Try again in a minute.", "code": "rate_limited"}, 429)
            out = {s: {"price": 100 + (sum(map(ord, s)) % 50), "change": 1, "changePct": 1.25 if s != "TSLA" else -2.5, "high": 160, "low": 90, "prevClose": 99, "time": now} for s in q["symbols"].split(",")}
            return J({"asOf": now * 1000, "quotes": out})
        if t == "metrics":
            out = {s: {"pe": 20 + i, "growth": 5 + i % 9, "salesGrowth": 3 + i % 7, "margin": 10 + i % 20, "roe": 15 + i % 30, "debtEquity": 0.2 + (i % 5) / 4, "yield": (i % 4) * 0.8, "beta": 0.6 + (i % 8) / 5, "return1y": -10 + i * 2, "cap": 100000 + i * 50000, "hi52": 170, "lo52": 80} for i, s in enumerate(q["symbols"].split(","))}
            return J({"metrics": out})
        if t == "history":
            pts = []; base = time.mktime((2025, 12, 10, 12, 0, 0, 0, 0, -1))
            d = 0; i = 0
            while len(pts) < 260:
                tm = time.localtime(base + d * 86400); d += 1
                if tm.tm_wday >= 5: continue
                pts.append([time.strftime("%Y-%m-%d", tm), round(80 + 30 * (1 + math.sin(i / 20)) + i * 0.1, 2)]); i += 1
            return J({"symbol": q["symbol"], "points": pts})
        if t == "stock":
            s = q["symbol"]
            if s == "NOPE": return J({"error": "No price found for NOPE.", "code": "not_found"}, 404)
            return J({"symbol": s, "quote": {"price": 123.45, "change": 2, "changePct": 1.6, "high": 125, "low": 120, "prevClose": 121.5, "time": now}, "profile": {"name": "Shopify Inc", "industry": "Technology"}, "metrics": {"pe": 70, "growth": 30, "salesGrowth": 25, "margin": 15, "roe": 12, "debtEquity": 0.1, "yield": 0, "beta": 2.1, "return1y": 40, "cap": 150000, "hi52": 130, "lo52": 70}})
        if t == "search": return J({"results": [{"symbol": "SHOP", "name": "SHOPIFY INC", "type": "Common Stock"}]})
        return J({"error": "Unknown"}, 400)
    return h
def ai_mock(route):
    if route.request.method == "GET": route.fulfill(status=200, content_type="application/json", body='{"ok":true}')
    else: route.fulfill(status=200, content_type="application/json", body=json.dumps({"text": "## Quick take\n- ok"}))
try:
    with sync_playwright() as p:
        b = p.chromium.launch(executable_path="/usr/bin/google-chrome")
        def page(mock, w=1280, h=900, ctx_opts={}):
            ctx = b.new_context(viewport={"width": w, "height": h}, **ctx_opts); pg = ctx.new_page(); errs = []
            pg.on("pageerror", lambda e: errs.append(str(e)))
            pg.route("**/api/market**", mock); pg.route("**/api/ai", ai_mock); pg.route("**/fonts.g*/**", lambda r: r.abort())
            return ctx, pg, errs
        # ---- full live mode ----
        seen = []
        ctx, pg, errs = page(make_mock(seen=seen))
        pg.goto(URL); pg.wait_for_function("document.querySelector('#tapeLbl').textContent==='Live prices'", timeout=8000)
        pg.wait_for_function("document.querySelector('#pSrc').textContent.includes('Finnhub')", timeout=8000); pg.wait_for_timeout(400)
        check("tape says Live prices", pg.inner_text("#tapeLbl") == "Live prices")
        check("header live line", pg.inner_text("#sSrc").startswith("Live price ·") and pg.get_attribute("#sSrc", "class") == "lv", pg.inner_text("#sSrc"))
        exp = 100 + (sum(map(ord, "AAPL")) % 50)
        check("live price shown", pg.inner_text("#sP") == f"${exp:.2f}", pg.inner_text("#sP"))
        check("real chart drawn", pg.locator("#chart path").count() >= 2 and "Twelve Data" in pg.inner_text("#cN"), pg.inner_text("#cN"))
        check("no demo tags on AAPL stats", "demo" not in pg.inner_text("#st"), pg.inner_text("#st")[:80])
        check("live P/E from metrics", "20" in pg.inner_text("#st"))
        check("picks source", pg.inner_text("#pSrc") == "Company figures from Finnhub.")
        check("footer source", "Finnhub" in pg.inner_text("#fSrc") and "Twelve Data" in pg.inner_text("#fSrc"))
        check("requests: status, quotes, metrics, history", all(t in seen for t in ["status", "quotes", "metrics", "history"]), seen[:8])
        pg.screenshot(path=f"{OUT}/live_top.png")
        # ETF demo tags
        pg.click("#wl [data-t='SPY']"); pg.wait_for_timeout(500)
        st = pg.inner_text("#st")
        check("SPY: fee untagged, P/E tagged demo", "Yearly fee\n" in st and "P/E of holdingsdemo" in st and "Fund sizedemo" in st, st.replace("\n", " | ")[:200])
        # search remote
        pg.fill("#q", "sho"); pg.wait_for_selector("#sugg li[data-t='SHOP']", timeout=4000)
        check("remote search suggestion", pg.locator("#sugg li[data-t='SHOP']").count() == 1)
        pg.dispatch_event("#sugg li[data-t='SHOP']", "pointerdown"); pg.wait_for_function("document.querySelector('#sT').textContent==='SHOP'", timeout=5000)
        check("SHOP loaded", pg.inner_text("#sN") == "Shopify Inc" and pg.inner_text("#sP") == "$123.45")
        check("SHOP finding ranks vs list", "ranking" in pg.inner_text("#fd"), pg.inner_text("#fd")[:90])
        check("SHOP not in picks", pg.locator("#pT [data-t='SHOP']").count() == 0)
        check("SHOP not in tape", "SHOP" not in pg.inner_text("#tape"))
        pg.click("#wB"); check("SHOP saved", pg.locator("#wl [data-t='SHOP']").count() == 1)
        # typed ticker not found
        pg.fill("#q", "NOPE"); pg.press("#q", "Enter"); pg.wait_for_timeout(600)
        check("unknown ticker message", "Couldn’t find a price for NOPE" in pg.inner_text("#sugg"), pg.inner_text("#sugg"))
        # AI brief marks live
        pg.click("#aB"); pg.wait_for_selector("#aO h4", timeout=4000)
        check("no JS errors (live)", not errs, errs[:3])
        ctx.close()
        # ---- reload keeps extra watchlist ticker + deep link ----
        ctx, pg, errs = page(make_mock())
        pg.goto(URL); pg.evaluate("localStorage.setItem('bofao.watch', JSON.stringify(['SHOP','NVDA']))")
        pg.goto("about:blank"); pg.goto(URL + "#stock-shop"); pg.wait_for_function("document.querySelector('#sT').textContent==='SHOP'", timeout=8000)
        check("deep link to extra ticker", pg.inner_text("#sN") == "Shopify Inc")
        pg.wait_for_selector("#wl [data-t='SHOP']", timeout=4000); check("extra ticker restored in watchlist", True)
        check("no JS errors (reload)", not errs, errs[:3])
        ctx.close()
        # ---- live without Twelve Data key: range view ----
        ctx, pg, errs = page(make_mock(history=False))
        pg.goto(URL); pg.wait_for_function("document.querySelector('#pSrc').textContent.includes('Finnhub')", timeout=8000); pg.wait_for_timeout(300)
        check("range view instead of chart", pg.is_hidden("#rng") and "52-week range" in pg.inner_html("#chart") and "Today’s range" in pg.inner_html("#chart"))
        check("note asks for Twelve Data key", "Twelve Data key" in pg.inner_text("#cN"), pg.inner_text("#cN"))
        check("1-year return shown", "over 1 year" in pg.inner_text("#rC"), pg.inner_text("#rC"))
        pg.screenshot(path=f"{OUT}/live_range.png")
        check("no JS errors (no history)", not errs, errs[:3])
        ctx.close()
        # ---- price service busy ----
        ctx, pg, errs = page(make_mock(quotes_fail=True))
        pg.goto(URL); pg.wait_for_function("document.querySelector('#tapeLbl').textContent==='Live prices'", timeout=8000); pg.wait_for_timeout(600)
        check("busy: page still works, says waiting", "Waiting for the live price" in pg.inner_text("#sSrc"), pg.inner_text("#sSrc"))
        check("busy: picks still render", pg.locator("#pT tr").count() >= 5)
        check("no JS errors (busy)", not errs, errs[:3])
        ctx.close()
        # ---- phone, live ----
        ctx, pg, errs = page(make_mock(history=False), 375, 812, {"device_scale_factor": 2})
        pg.goto(URL); pg.wait_for_function("document.querySelector('#pSrc').textContent.includes('Finnhub')", timeout=8000); pg.wait_for_timeout(300)
        check("phone: no sideways scroll", pg.evaluate("document.documentElement.scrollWidth") <= 375)
        pg.locator("#check").screenshot(path=f"{OUT}/live_phone_check.png")
        check("no JS errors (phone)", not errs, errs[:3])
        ctx.close(); b.close()
finally:
    srv.terminate()
print(f"\n{sum(res)}/{len(res)} passed")
