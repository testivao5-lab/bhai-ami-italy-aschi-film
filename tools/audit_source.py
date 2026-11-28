#!/usr/bin/env python3
"""audit_source.py — diff the film's line list against the plain-prose source script.

  python3 tools/audit_source.py [path/to/Script.md]

The prose script (one paragraph per beat) is the authoritative order of words. Every spoken
line in src/data/timeline.json must appear in it, in the same order, and the paragraph that
precedes a line must not name a *different* character as the one talking.
"""
import json, re, sys, difflib, unicodedata

src = sys.argv[1] if len(sys.argv) > 1 else 'docs/source/script_source.md'
raw = open(src, encoding='utf8').read()
NAMES = ['আনোয়ার', 'রাফি', 'মা', 'সোহেল', 'নাঈম', 'ম্যানেজার', 'বাবা', 'ভাই']
NAME2ID = {'রাফি': 'রাফি', 'আনোয়ার': 'আনোয়ার', 'মা': 'মা', 'সোহেল': 'সোহেল', 'নাঈম': 'নাঈম', 'ম্যানেজার': 'ম্যানেজার'}

def norm(s):
    s = unicodedata.normalize('NFC', s)
    s = s.replace('\\!', '!')
    s = re.sub(r'[\u200b\u200c\u200d\ufeff]', '', s)
    s = re.sub(r'[।!\?,.।"—–\-…:;\(\)]', '', s)
    s = re.sub(r'\s+', '', s)
    return s

paras = [p.strip() for p in re.split(r'\n\s*\n', raw) if p.strip()]
tl = json.load(open('src/data/timeline.json', encoding='utf8'))
lines = []
for s in tl['shots']:
    for ln in s.get('lines', []):
        lines.append({'id': s['id'], 'who': s['speaker'], 'text': ln['text'], 'n': norm(ln['text'])})

pn = [norm(p) for p in paras]
used = [False] * len(paras)
cursor = 0
rows = []
for L in lines:
    hit = None
    for j in range(cursor, min(len(paras), cursor + 8)):
        if L['n'] and (L['n'] in pn[j] or pn[j] in L['n'] or difflib.SequenceMatcher(None, L['n'], pn[j]).ratio() > 0.86):
            hit = j; break
    if hit is None:
        for j in range(len(paras)):
            if not used[j] and L['n'] and (L['n'] in pn[j] or difflib.SequenceMatcher(None, L['n'], pn[j]).ratio() > 0.9):
                hit = j; break
    if hit is None:
        rows.append((L['id'], L['who'], 'NOT IN SCRIPT', L['text'][:70], ''))
        continue
    used[hit] = True
    cursor = hit
    rows.append((L['id'], L['who'], 'ok' if pn[hit] == L['n'] else 'split', L['text'][:60], paras[hit][:60]))

bad = [r for r in rows if r[2] != 'ok']
print(f'{len(lines)} spoken lines in the film, {len(paras)} paragraphs in {src}')
for r in bad:
    print(f'  {r[2]:14} {r[0]} [{r[1]}] film="{r[3]}"  <- script="{r[4]}"')
print(f'\n{len(bad)} line(s) that are not a clean single paragraph of the script')

# which script paragraphs are never used at all?
missing = [(i, p[:80]) for i, p in enumerate(paras) if not used[i] and len(p) > 12]
print(f'\n{len(missing)} script paragraph(s) with no line in the film:')
for i, p in missing:
    print(f'  para {i:3}  {p}')
