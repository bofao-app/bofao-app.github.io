# Bofao developer tools (not part of the live site)
- scripts/: tests (smoke.py, flows.py with mocks.py), content builder (build_content.py),
  translation export/build (i18n_export.py, i18n_build.py) and key checker (check_keys.py)
- i18n_src/: interface text per language in translation order (en.txt is the source)
- lesson_src/: lesson and glossary sources used by build_content.py
Next up: Arabic (ar) and Hindi (hi) translations, then re-enable them in js/core.js LANGS.

## Where we left off (December 11, 2026)
- Bofao 2.0 is live at https://bofao-app.github.io/ (merged to main; checked in a real browser, 12 pages, no errors).
- Planned for Dec 13-14: rename the app away from "Bofao" (too close to Bank of America's "BofA").
  Name ideas: Owlvest (favorite), Stockling, PennyPath, Tickerly, Learnfolio, Moneyhive.
  Owner must check github.com/NAME, tmsearch.uspto.gov and Google before choosing.
  When renaming: change visible text in all i18n/*.json, index.html title/meta, manifest, README;
  keep the localStorage key 'bofao.v2' so visitors keep their progress.
  A new GitHub account name changes the site link; old links may stop working.
- Still to do: Arabic + Hindi translations, Bofao AI (free Cloudflare helper, steps in README).
