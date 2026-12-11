import subprocess, sys, time
from playwright.sync_api import sync_playwright
procs = [subprocess.Popen(["node", "/tmp/e2e/adapter.mjs"]),
         subprocess.Popen([sys.executable, "-m", "http.server", "8781", "--bind", "127.0.0.1"], cwd="/tmp/e2e/site_ok", stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL),
         subprocess.Popen([sys.executable, "-m", "http.server", "8783", "--bind", "127.0.0.1"], cwd="/tmp/e2e/site_ok", stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)]
time.sleep(1.5); res = []
def check(n, c, x=""): res.append(c); print(("PASS " if c else "FAIL ") + n + (f" :: {x}" if x != "" else ""))
try:
    with sync_playwright() as p:
        b = p.chromium.launch(executable_path="/usr/bin/google-chrome")
        pg = b.new_page(); errs = []; pg.on("pageerror", lambda e: errs.append(str(e)))
        pg.route("**/fonts.g*/**", lambda r: r.abort())
        pg.goto("http://127.0.0.1:8781/index.html"); pg.wait_for_selector("body[data-ai=ready]", timeout=8000)
        check("allowed site: AI turns on through the helper", True)
        pg.click("#aB"); pg.wait_for_selector("#aO h4", timeout=6000)
        check("analysis answer shown", "Cloudflare helper" in pg.inner_text("#aO"), pg.inner_text("#aO")[:60])
        pg.fill("#msg", "What is a P/E ratio?"); pg.click("#sendB"); pg.wait_for_function("document.querySelectorAll('#log .msg').length>=3", timeout=6000); pg.wait_for_timeout(300)
        check("chat answer shown (preflighted POST works)", "Cloudflare helper" in pg.inner_text("#log"))
        check("no page errors", not errs, errs[:3])
        pg2 = b.new_page(); pg2.route("**/fonts.g*/**", lambda r: r.abort())
        pg2.goto("http://127.0.0.1:8783/index.html"); pg2.wait_for_selector("body[data-ai=off]", timeout=9000)
        check("other site: helper refuses, AI stays off", not pg2.is_visible("#aB"))
        b.close()
finally:
    for pr in procs: pr.terminate()
print(f"\n{sum(res)}/{len(res)} passed")
