import json, re, sys
keys = json.load(open('/home/claude/i18n_src/keys.json'))
en = json.load(open('/home/claude/bofao/v2/i18n/en.json'))
PH = re.compile(r'\{(\w+)\}')
def build(code):
    lines = open(f'/home/claude/i18n_src/{code}.txt', encoding='utf-8').read().split('\n')
    secs, cur = {}, None
    for ln in lines:
        if ln.startswith('@'):
            name = ln[1:].split()[0]; cur = secs.setdefault(name, [])
        elif cur is not None and ln.strip():
            cur.append(ln.strip())
    out, errs = {}, []
    for s, ks in keys.items():
        got = secs.get(s)
        if got is None: errs.append(f'missing section @{s}'); continue
        if len(got) != len(ks): errs.append(f'@{s}: {len(got)} lines, expected {len(ks)}'); 
        for k, v in zip(ks, got):
            if sorted(PH.findall(v)) != sorted(PH.findall(en[k])):
                errs.append(f'{k}: placeholders {PH.findall(v)} vs {PH.findall(en[k])} :: {v[:60]}')
            out[k] = v
    extra = set(secs) - set(keys)
    if extra: errs.append(f'unknown sections {extra}')
    if errs:
        print(code, 'ERRORS:'); [print('  ', e) for e in errs[:25]]; return False
    json.dump(out, open(f'/home/claude/bofao/v2/i18n/{code}.json', 'w', encoding='utf-8'), ensure_ascii=False, indent=0)
    print(code, 'ok', len(out), 'keys'); return True
ok = all([build(c) for c in sys.argv[1:]])
sys.exit(0 if ok else 1)
