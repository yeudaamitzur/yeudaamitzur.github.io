"""Build he.js (the Hebrew dictionary lang.js uses) from i18n/he.tsv.

Ids like U12 / A3 in he.tsv point at the numbered blocks in i18n/en-<page>.txt, which this script
also writes from i18n/units.json (the output of i18n/extract.js). Run from the repo root:
    python3 i18n/build.py
"""
import json, re, sys
from html.parser import HTMLParser

ROOT = __file__.rsplit('/', 2)[0] if '/' in __file__ else '.'
units = json.load(open(f'{ROOT}/i18n/units.json', encoding='utf-8'))

def numbered(page):
    v = units[page]; seen = set(); U = {}; A = {}; html = {}
    i = 0
    for u in v['units']:
        if u['key'] in seen: continue
        seen.add(u['key']); i += 1; U[f'U{i}'] = u['key']; html[u['key']] = u['html']
    j = 0; aseen = set()
    for a in v['attrs'] + v['meta']:
        if a['v'] in aseen or a['v'] in seen: continue
        aseen.add(a['v']); j += 1; A[f'A{j}'] = a['v']
    return U, A, html, v

class Kids(HTMLParser):
    def __init__(self): super().__init__(); self.depth = 0; self.n = 0
    def handle_starttag(self, tag, attrs):
        if self.depth == 0: self.n += 1
        if tag not in ('br', 'img', 'input', 'hr', 'meta', 'link', 'source', 'wbr', 'path'): self.depth += 1
    def handle_endtag(self, tag):
        if tag not in ('br', 'img', 'input', 'hr', 'path'): self.depth -= 1
def child_count(h):
    p = Kids(); p.feed(h); return p.n

D = {}; problems = []; allhtml = {}
page = None; maps = {}
for ln, line in enumerate(open(f'{ROOT}/i18n/he.tsv', encoding='utf-8'), 1):
    line = line.rstrip('\n')
    if not line.strip() or line.startswith('#'): continue
    if line.startswith('@'):
        page = line[1:].strip()
        if page != 'common':
            U, A, html, v = numbered(page); maps[page] = (U, A, v)
            for k_, h_ in html.items(): allhtml[k_] = max(allhtml.get(k_, 0), child_count(h_))
            lines = [f"# {page}  TITLE: {v['title']}"] + [f"{k} {html[key]}" for k, key in U.items()] + [f"{k} {val}" for k, val in A.items()]
            open(f'{ROOT}/i18n/en-{page}.txt', 'w', encoding='utf-8').write('\n'.join(lines) + '\n')
        continue
    if '\t' not in line: problems.append(f'line {ln}: no tab'); continue
    ref, val = line.split('\t', 1)
    if ref.startswith('='): key = re.sub(r'\s+', ' ', ref[1:]).strip()
    else:
        U, A, v = maps[page]
        key = U.get(ref) or A.get(ref)
        if not key: problems.append(f'line {ln}: {page} has no {ref}'); continue
    if key in D and D[key] != val: problems.append(f'line {ln}: "{key[:40]}" translated twice differently')
    D[key] = val

# every <kN> must point at an element the English block really has
for key, val in D.items():
    ks = [int(x) for x in re.findall(r'<k(\d+)>', val)]
    # (a block with fewer children than a <kN> asks for just gets the text: that is allowed on purpose)
    if ks and key in allhtml and allhtml[key] and max(ks) >= allhtml[key]:
        problems.append(f'"{key[:50]}": <k{max(ks)}> but only {allhtml[key]} child elements')

# what is still English: blocks and attributes with letters and no translation
for page, (U, A, v) in maps.items():
    left = [k for k in list(U.values()) + list(A.values()) if k not in D]
    print(f'{page}: {len(left)} left in English:', '; '.join(x[:30] for x in left))

js = '/* Built by i18n/build.py from i18n/he.tsv. Do not edit by hand. */\nwindow.HE_DICT = ' + json.dumps(D, ensure_ascii=False, indent=0) + ';\n'
open(f'{ROOT}/he.js', 'w', encoding='utf-8').write(js)
print(len(D), 'entries ->', f'{ROOT}/he.js', len(js.encode()), 'bytes')
if problems: print('PROBLEMS:\n  ' + '\n  '.join(problems)); sys.exit(1)
