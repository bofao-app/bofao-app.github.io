import json, subprocess, sys, time
from playwright.sync_api import sync_playwright
SITE, OUT = sys.argv[1], sys.argv[2]
srv = subprocess.Popen([sys.executable, "-m", "http.server", "8766", "--bind", "127.0.0.1"], cwd=SITE, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
time.sleep(1)
URL = "http://127.0.0.1:8766/index.html"
def mock(route):
    if route.request.method == "GET": route.fulfill(status=200, content_type="application/json", body='{"ok":true}')
    else: route.fulfill(status=200, content_type="application/json", body=json.dumps({"text":"## Quick take\n- Apple earns a lot on what shareholders put in (demo figure: 150% return on equity).\n- The demo P/E of 33 means you pay a premium.\n## Bull case\n- Services keep growing.\n## Bear case\n- iPhone sales are mature.\n## Check before you decide\n- Live P/E\n- Latest results\n- Debt levels"}))
try:
    with sync_playwright() as p:
        b = p.chromium.launch(executable_path="/usr/bin/google-chrome")
        errs=[]
        for scheme, vw, vh, tag in [("light",375,812,"phone"),("dark",1280,900,"desk")]:
            ctx = b.new_context(viewport={"width":vw,"height":vh}, color_scheme=scheme, device_scale_factor=2 if tag=="phone" else 1)
            pg = ctx.new_page(); pg.on("pageerror", lambda e: errs.append(str(e)))
            pg.route("**/api/ai", mock); pg.route("**/fonts.g*/**", lambda r: r.abort())
            pg.goto(URL); pg.wait_for_selector("body[data-ai=ready]"); pg.wait_for_timeout(400)
            pg.locator(".tape").screenshot(path=f"{OUT}/{tag}_{scheme}_tape.png")
            pg.locator("#st").screenshot(path=f"{OUT}/{tag}_{scheme}_stats.png")
            pg.locator("#picks").screenshot(path=f"{OUT}/{tag}_{scheme}_picks.png")
            pg.click("#aB"); pg.wait_for_selector("#aO h4"); pg.locator(".rail").screenshot(path=f"{OUT}/{tag}_{scheme}_rail.png")
            pg.locator("#greats").screenshot(path=f"{OUT}/{tag}_{scheme}_greats.png")
            pg.fill("#msg","Is NVDA expensive?"); pg.click("#sendB"); pg.wait_for_function("document.querySelectorAll('#log .msg').length>=3"); pg.wait_for_timeout(200)
            pg.locator("#ask").screenshot(path=f"{OUT}/{tag}_{scheme}_ask.png")
            if tag=="phone":
                n_before = pg.locator("#pT tr:visible").count(); pg.click("#pM"); n_after = pg.locator("#pT tr:visible").count()
                print("phone rows visible before/after:", n_before, n_after, "button hidden after:", not pg.is_visible("#pM"))
                pg.click("#sC2 button[data-s='bogle']"); print("bogle: pM hidden:", not pg.is_visible("#pM"))
            print("scrollWidth", pg.evaluate("document.documentElement.scrollWidth"))
            ctx.close()
        b.close()
        print("errors:", errs)
finally:
    srv.terminate()
