# Bofao developer tools (not part of the live site)
- scripts/: tests (smoke.py, flows.py with mocks.py), content builder (build_content.py),
  translation export/build (i18n_export.py, i18n_build.py) and key checker (check_keys.py)
- i18n_src/: interface text per language in translation order (en.txt is the source)
- lesson_src/: lesson and glossary sources used by build_content.py
Next up: Arabic (ar) and Hindi (hi) translations, then re-enable them in js/core.js LANGS.
