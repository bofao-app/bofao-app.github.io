import json, hashlib, re, os
root = '/home/claude/bofao'
order = {'investing': ['what-is-investing','stock-market','making-money','compound-interest','dividends','diversification','risk-management','long-term'],
 'trading': ['market-orders','limit-orders','day-trading','swing-trading','candlesticks','technical-analysis','support-resistance','trading-psychology','trading-mistakes'],
 'crypto': ['what-is-crypto','blockchain','bitcoin','ethereum','wallets','exchanges','mining','crypto-risks'],
 'economics': ['how-companies-earn','revenue-profit','supply-demand','inflation','interest-rates','federal-reserve','recessions','economic-indicators']}
def h(s): return int(hashlib.md5(s.encode()).hexdigest(), 16)
def shuffle(q, key):
    n = len(q['a']); k = h(key) % n
    q['a'] = [q['a'][(i - k) % n] for i in range(n)]
    q['c'] = (q['c'] + k) % n
    return q
def build(lang='en', src=None):
    items = {}
    for path, ids in order.items():
        d = json.load(open(f'{root}/src/lessons/{path}.json' if lang == 'en' else src[path]))
        for i, lid in enumerate(ids):
            if lid not in d: continue
            l = d[lid]
            for qi, q in enumerate(l.get('quiz', [])): shuffle(q, f'{lid}:{qi}')
            if l.get('check'): shuffle(l['check'], f'{lid}:c')
            if lang == 'en':
                assert all(0 <= q['c'] < len(q['a']) for q in l['quiz']), lid
                if 'next' not in l: l['next'] = [ids[i+1]] if i+1 < len(ids) else []
            items[lid] = l
    return items
items = build()
missing = [x for ids in order.values() for x in ids if x not in items]
assert not missing, missing
os.makedirs(f'{root}/v2/content/en', exist_ok=True)
json.dump({'items': items}, open(f'{root}/v2/content/en/lessons.json', 'w'), ensure_ascii=False, separators=(',', ':'))
# glossary: lesson vocabulary + extra terms
extra = json.load(open(f'{root}/src/glossary-extra.json'))
gl = {}
def slug(s): return re.sub(r'[^a-z0-9]+', '-', s.lower()).strip('-')
for path, ids in order.items():
    for lid in ids:
        for term, d in items[lid].get('vocab', []):
            k = slug(re.sub(r'\s*\(.*?\)', '', term))
            if k not in gl: gl[k] = {'term': term, 'def': d, 'lesson': lid}
for term, d in extra.items():
    k = slug(re.sub(r'\s*\(.*?\)', '', term))
    if k not in gl: gl[k] = {'term': term, 'def': d}
json.dump({'items': gl}, open(f'{root}/v2/content/en/glossary.json', 'w'), ensure_ascii=False, separators=(',', ':'))
print('lessons', len(items), 'glossary', len(gl))
from collections import Counter
print('answer positions', Counter(q['c'] for l in items.values() for q in l['quiz'] + [l['check']]))
