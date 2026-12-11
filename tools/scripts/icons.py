import sys
from playwright.sync_api import sync_playwright
out = sys.argv[1]
glyph = '<path d="M14 44l11-12 9 7.5 16-18" fill="none" stroke="#ffffff" stroke-width="6" stroke-linecap="round" stroke-linejoin="round"/><circle cx="50" cy="21.5" r="4.5" fill="#ffd84a"/>'
rounded = f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64"><rect width="64" height="64" rx="16" fill="#101418"/>{glyph}</svg>'
def full(scale):
    return f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64"><rect width="64" height="64" fill="#101418"/><g transform="translate(32 32) scale({scale}) translate(-32 -32)">{glyph}</g></svg>'
jobs = [("icon-192.png", 192, rounded, True), ("icon-512.png", 512, rounded, True),
        ("icon-maskable-512.png", 512, full(0.72), False), ("apple-touch-icon.png", 180, full(0.86), False)]
with sync_playwright() as p:
    b = p.chromium.launch(executable_path="/usr/bin/google-chrome")
    pg = b.new_page()
    for name, size, svg, transparent in jobs:
        pg.set_viewport_size({"width": size, "height": size})
        pg.set_content(f'<html><body style="margin:0;background:transparent">{svg.replace("<svg ", f"<svg width=\"{size}\" height=\"{size}\" ", 1)}</body></html>')
        pg.screenshot(path=f"{out}/{name}", omit_background=transparent, clip={"x":0,"y":0,"width":size,"height":size})
        print("wrote", name)
    b.close()
