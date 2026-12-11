import json, collections
en = json.load(open('/home/claude/bofao/v2/i18n/en.json'))
sec = collections.OrderedDict()
for k, v in en.items():
    sec.setdefault(k.split('.')[0], []).append((k, v))
out = []
for s, items in sec.items():
    out.append(f'@{s} {len(items)}')
    out += [v for k, v in items]
open('/home/claude/i18n_src/en.txt', 'w').write('\n'.join(out) + '\n')
json.dump({s: [k for k, v in items] for s, items in sec.items()}, open('/home/claude/i18n_src/keys.json', 'w'))
print(len(sec), 'sections', len(en), 'keys')
