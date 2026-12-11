import json, subprocess, sys, time, os
from playwright.sync_api import sync_playwright
SITE = sys.argv[1]; OUT = sys.argv[2]
os.makedirs(OUT, exist_ok=True)
srv = subprocess.Popen([sys.executable, "-m", "http.server", "8765", "--bind", "127.0.0.1"], cwd=SITE, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
time.sleep(1)
URL = "http://127.0.0.1:8765/index.html"
results = []
def check(name, cond, extra=""):
    results.append((name, bool(cond), extra)); print(("PASS " if cond else "FAIL ") + name + (" :: " + str(extra) if extra else ""))
posted = []
def mock_ai(route):
    req = route.request
    if req.method == "GET":
        route.fulfill(status=200, content_type="application/json", body=json.dumps({"ok": True}))
    else:
        posted.append(json.loads(req.post_data or "{}"))
        route.fulfill(status=200, content_type="application/json", body=json.dumps({"text": "## Quick take\n- A **demo** answer.\n- Second point.\n## Bear case\nSome risk text."}))
try:
    with sync_playwright() as p:
        b = p.chromium.launch(executable_path="/usr/bin/google-chrome")
        # ---------- A: own site with a working /api/ai ----------
        ctx = b.new_context(viewport={"width": 1280, "height": 900})
        pg = ctx.new_page(); errs = []
        pg.on("pageerror", lambda e: errs.append("pageerror: " + str(e)))
        pg.on("console", lambda m: errs.append("console: " + m.text) if m.type == "error" and "fonts.g" not in m.text and "Failed to load resource" not in m.text else None)
        pg.route("**/api/ai", mock_ai)
        pg.route("**/fonts.googleapis.com/**", lambda r: r.abort())
        pg.route("**/fonts.gstatic.com/**", lambda r: r.abort())
        pg.goto(URL); pg.wait_for_selector("body[data-ai=ready]", timeout=8000)
        check("A: AI ready via server", pg.get_attribute("body", "data-ai") == "ready")
        check("A: chart drawn", pg.locator("#chart path").count() >= 2)
        check("A: tape rendered", pg.locator("#tape span").count() >= 31*2, pg.locator("#tape span").count())
        check("A: finding text", "scores" in pg.inner_text("#fd"), pg.inner_text("#fd"))
        check("A: fit rows (8 stock strategies)", pg.locator("#fit button").count() == 8, pg.locator("#fit button").count())
        check("A: picks rows", pg.locator("#pT tr").count() == 10)
        pg.screenshot(path=f"{OUT}/desktop_top.png")
        pg.screenshot(path=f"{OUT}/desktop_full.png", full_page=True)
        # hover chart
        bb = pg.locator("#chart").bounding_box(); pg.mouse.move(bb["x"]+bb["width"]*0.5, bb["y"]+bb["height"]*0.5)
        check("A: tooltip shows", "$" in pg.inner_text("#tip"), pg.inner_text("#tip"))
        # range
        pg.click("#rng button[data-n='21']"); check("A: range label", "1 month" in pg.inner_text("#rC"), pg.inner_text("#rC"))
        # analyze
        pg.click("#aB"); pg.wait_for_selector("#aO h4", timeout=5000)
        check("A: analysis rendered", pg.locator("#aO h4").count() == 2 and pg.locator("#aO strong").count() == 1)
        check("A: analysis request has 1 user message", len(posted) == 1 and posted[0]["messages"][0]["role"] == "user" and "Analyze Apple" in posted[0]["messages"][0]["content"])
        # search
        pg.fill("#q", "tes"); pg.wait_for_selector("#sugg li[data-t]"); pg.press("#q", "Enter"); pg.wait_for_timeout(300)
        check("A: search loads TSLA", pg.inner_text("#sT") == "TSLA" and "stock-tsla" in pg.url, pg.url)
        pg.fill("#q", "zzzz"); pg.wait_for_timeout(100); check("A: no-match hint", "Not in Bofao" in pg.inner_text("#sugg"))
        pg.fill("#q", "")
        # strategy chips
        pg.click("#sC2 button[data-s='bogle']"); pg.wait_for_timeout(200)
        rows = pg.locator("#pT tr").count(); first = pg.inner_text("#pT tr:first-child .tk b")
        check("A: bogle shows 4 funds", rows == 4, f"{rows} first={first}")
        check("A: risk disabled for funds", pg.locator("#rk button[disabled]").count() == 3)
        check("A: hash picks-bogle", pg.url.endswith("#picks-bogle"), pg.url)
        pg.click("#sC2 button[data-s='lynch']"); pg.click("#rk button[data-r='low']"); pg.wait_for_timeout(100)
        check("A: low risk filter", pg.locator("#pT tr").count() >= 1, pg.locator("#pT tr").count())
        pg.click("#pT tr:first-child .tk"); pg.wait_for_timeout(300)
        check("A: pick click loads stock", "stock-" in pg.url, pg.url)
        # picks AI
        pg.click("#pA"); pg.wait_for_selector("#pO h4", timeout=5000); check("A: picks AI", pg.locator("#pO h4").count() >= 1)
        # chat
        pg.fill("#msg", "Is NVDA expensive compared with AMD?"); pg.click("#sendB"); pg.wait_for_function("document.querySelectorAll('#log .msg').length>=3", timeout=5000)
        pg.wait_for_timeout(300)
        last = posted[-1]["messages"][-1]["content"]
        check("A: chat context includes NVDA and AMD", '"ticker":"NVDA"' in last and '"ticker":"AMD"' in last)
        check("A: chat reply rendered", pg.locator("#log .msg").count() == 3 and pg.locator("#log .msg h4").count() >= 1)
        pg.fill("#msg", "What about the best picks for a beginner?"); pg.click("#sendB"); pg.wait_for_function("document.querySelectorAll('#log .msg').length>=5", timeout=5000)
        pg.wait_for_timeout(200)
        m = posted[-1]["messages"]
        check("A: chat history alternates", [x["role"] for x in m] == ["user","assistant","user"], [x["role"] for x in m])
        check("A: picks context added", "top_picks" in m[-1]["content"])
        # greats
        pg.click("#gg button[data-i='lynch']"); pg.wait_for_timeout(100)
        check("A: investor detail", "Peter Lynch" in pg.inner_text("#inv h3") and "29.2%" in pg.inner_text("#inv"))
        pg.click("#gf button[data-f='macro']"); check("A: filter macro", pg.locator("#gg button").count() == 2, pg.locator("#gg button").count())
        pg.click("#gf button[data-f='all']")
        pg.select_option("#cS", "KO"); pg.click("#cB"); pg.wait_for_selector("#cO h4", timeout=5000)
        check("A: coach request mentions Lynch + Coca-Cola", "Peter Lynch" in posted[-1]["messages"][0]["content"] and "Coca-Cola" in posted[-1]["messages"][0]["content"])
        pg.click("#inv [data-run]"); pg.wait_for_timeout(200); check("A: run screen from investor", pg.url.endswith("#picks-lynch"), pg.url)
        # quiz
        for i in range(5): pg.click(f"#qz fieldset:nth-of-type({i+1}) label:nth-child(1) span")
        check("A: quiz result", "Your match:" in pg.inner_text("#qr"), pg.inner_text("#qr")[:80])
        # watchlist
        pg.goto(URL + "#stock-pep"); pg.wait_for_timeout(300)
        check("A: deep link #stock-pep", pg.inner_text("#sT") == "PEP")
        pg.click("#wB"); check("A: watch add", pg.locator("#wl [data-t='PEP']").count() == 1)
        pg.reload(); pg.wait_for_timeout(500); check("A: watch persists", pg.locator("#wl [data-t='PEP']").count() == 1)
        pg.click("#wl [data-x='PEP']"); check("A: watch remove", pg.locator("#wl [data-t='PEP']").count() == 0)
        # ETF page
        pg.goto(URL + "#stock-spy"); pg.wait_for_timeout(300)
        check("A: ETF shows fee stat", "Yearly fee" in pg.inner_text("#st") and pg.locator("#fit button").count() == 1)
        # MCD n/m
        pg.goto(URL + "#stock-mcd"); pg.wait_for_timeout(300)
        check("A: MCD n/m", "n/m" in pg.inner_text("#st"))
        # CSV
        pg.click("#own summary"); pg.fill("#csv", "ticker,name,price,pe,growth,yield,return_1y\nAAPL,Apple,300,30,10,0.5,20\nZZZ,Test Co,10,12,8,2,5\nBAD,,abc"); pg.click("#cG"); pg.wait_for_timeout(200)
        check("A: CSV message", "Updated 1 and added 1" in pg.inner_text("#cM"), pg.inner_text("#cM"))
        pg.goto(URL + "#stock-zzz"); pg.wait_for_timeout(200)
        check("A: CSV stock gone after reload (expected)", pg.inner_text("#sT") != "ZZZ")
        check("A: no JS errors", not errs, errs[:5])
        ctx.close()
        # ---------- B: inside Claude (sample capability stub) ----------
        ctx = b.new_context(viewport={"width": 1280, "height": 900})
        ctx.add_init_script("""
          window.__calls=[];
          const s=async(input,opts)=>{window.__calls.push({input,opts:Object.keys(opts||{})});const t='## Quick take\\n- From Claude.';if(opts&&opts.onText){opts.onText({text:'## Quick',delta:''});await new Promise(r=>setTimeout(r,50));opts.onText({text:t,delta:''})}return{text:t,truncated:false}};
          window.claude={use:async(n)=>n==='sample'?s:null};
        """)
        pg = ctx.new_page(); errs = []
        pg.on("pageerror", lambda e: errs.append(str(e)))
        pg.route("**/api/ai", lambda r: r.fulfill(status=404, body="nope"))
        pg.route("**/fonts.googleapis.com/**", lambda r: r.abort()); pg.route("**/fonts.gstatic.com/**", lambda r: r.abort())
        pg.goto(URL); pg.wait_for_selector("body[data-ai=ready]", timeout=8000)
        pg.click("#aB"); pg.wait_for_selector("#aO h4", timeout=5000)
        calls = pg.evaluate("window.__calls")
        check("B: sample used with RULES prefix", calls and calls[0]["input"][0]["content"].startswith("You are Bofao AI"))
        pg.click("#sg2 button:first-child"); pg.wait_for_function("document.querySelectorAll('#log .msg').length>=3", timeout=5000)
        calls = pg.evaluate("window.__calls")
        check("B: chat passes cache option", "cache" in calls[-1]["opts"], calls[-1]["opts"])
        check("B: no errors", not errs, errs[:3])
        ctx.close()
        # ---------- C: no AI anywhere ----------
        ctx = b.new_context(viewport={"width": 1280, "height": 900})
        pg = ctx.new_page(); errs = []
        pg.on("pageerror", lambda e: errs.append(str(e)))
        pg.route("**/api/ai", lambda r: r.fulfill(status=404, body="nope"))
        pg.route("**/fonts.googleapis.com/**", lambda r: r.abort()); pg.route("**/fonts.gstatic.com/**", lambda r: r.abort())
        pg.goto(URL); pg.wait_for_selector("body[data-ai=off]", timeout=9000)
        check("C: AI button hidden", not pg.is_visible("#aB"))
        check("C: off note visible", pg.is_visible("#check .ai-off"))
        check("C: no errors", not errs, errs[:3])
        ctx.close()
        # ---------- D: phone + dark ----------
        for scheme in ["light", "dark"]:
            ctx = b.new_context(viewport={"width": 375, "height": 812}, color_scheme=scheme, device_scale_factor=2)
            pg = ctx.new_page(); errs = []
            pg.on("pageerror", lambda e: errs.append(str(e)))
            pg.route("**/api/ai", mock_ai)
            pg.route("**/fonts.googleapis.com/**", lambda r: r.abort()); pg.route("**/fonts.gstatic.com/**", lambda r: r.abort())
            pg.goto(URL); pg.wait_for_selector("body[data-ai=ready]", timeout=8000); pg.wait_for_timeout(300)
            sw = pg.evaluate("document.documentElement.scrollWidth")
            check(f"D-{scheme}: no sideways scroll", sw <= 375, sw)
            wide = pg.evaluate("""[...document.querySelectorAll('main *')].filter(e=>{const r=e.getBoundingClientRect();return r.right>376&&getComputedStyle(e).position!=='fixed'&&!e.closest('.tape,.scroll,.log')}).slice(0,5).map(e=>e.tagName+'.'+e.className+'#'+e.id+' '+Math.round(e.getBoundingClientRect().right))""")
            check(f"D-{scheme}: nothing past the edge", not wide, wide)
            pg.screenshot(path=f"{OUT}/phone_{scheme}_top.png")
            pg.screenshot(path=f"{OUT}/phone_{scheme}_full.png", full_page=True)
            check(f"D-{scheme}: no errors", not errs, errs[:3])
            ctx.close()
        ctx = b.new_context(viewport={"width": 1280, "height": 900}, color_scheme="dark")
        pg = ctx.new_page(); pg.route("**/api/ai", mock_ai)
        pg.route("**/fonts.googleapis.com/**", lambda r: r.abort()); pg.route("**/fonts.gstatic.com/**", lambda r: r.abort())
        pg.goto(URL); pg.wait_for_timeout(800); pg.screenshot(path=f"{OUT}/desktop_dark_top.png")
        ctx.close(); b.close()
finally:
    srv.terminate()
fails = [r for r in results if not r[1]]
print(f"\n{len(results)-len(fails)}/{len(results)} passed")
