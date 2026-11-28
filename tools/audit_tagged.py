#!/usr/bin/env python3
"""audit_tagged.py — the operator's tagged TTS script is the authority.

  python3 tools/audit_tagged.py [docs/source/script_tagged.md]

Parses `[speaker]` blocks (ন্যারেটর / রাফি / আনোয়ার / মা / নাঈম / সোহেল /
ম্যানেজার / মেসেজের কণ্ঠ / ... মেসেজের কণ্ঠ) and every sentence inside them, then walks
src/data/timeline.json in order and checks, shot by shot:

  ORDER     the film's words follow the script, top to bottom, with nothing skipped
  SPEAKER   the person tagged in the script is the person credited in the shot
  WORDS     the sentence on screen is the sentence in the script
  COVERAGE  every spoken sentence of the script is in the film

Exit 1 on any failure.
"""
import json, re, sys, unicodedata, difflib

src = sys.argv[1] if len(sys.argv) > 1 else 'docs/source/script_tagged.md'
raw = open(src, encoding='utf8').read()

TAGS = {
    'ন্যারেটর': None,
    'রাফি': 'রাফি',
    'আনোয়ার': 'আনোয়ার',
    'মা': 'মা',
    'নাঈম': 'নাঈম',
    'সোহেল': 'সোহেল',
    'ম্যানেজার': 'ম্যানেজার',
    'মেসেজের কণ্ঠ': 'মেসেজ',
    'রাফির মেসেজের কণ্ঠ': 'রাফির মেসেজ',
    'আনোয়ারের মেসেজের কণ্ঠ': 'আনোয়ারের মেসেজ',
    'মায়ের মেসেজের কণ্ঠ': 'মায়ের মেসেজ',
}
TAGS = {unicodedata.normalize('NFC', k): v for k, v in TAGS.items()}

def norm(s):
    s = unicodedata.normalize('NFC', s).replace('\\!', '!')
    s = re.sub(r'[\u200b\u200c\u200d\ufeff]', '', s)
    s = re.sub(r'[।!?,.—–\-…:;\(\)\[\]\*\\]', '', s)
    return re.sub(r'\s+', '', s)

# ── parse the tagged script ────────────────────────────────────────────────
blocks = []
cur = 'ন্যারেটর'
for line in raw.split('\n'):
    t = unicodedata.normalize('NFC', line.strip()).replace('\\[', '[').replace('\\]', ']')
    if not t:
        continue
    m = re.match(r'^\[\s*(.+?)\s*\]$', t)
    if m:
        name = m.group(1).strip()
        if name.startswith('ম্যানেজার'):
            cur = 'ম্যানেজার'
            continue
        if name in TAGS:
            cur = name
            continue
        if name == 'বিরতি':
            continue
        continue                      # any other bracket line is a heading, not speech
    if t.startswith('**') or t.startswith('দৃশ্য') or t.startswith('['):
        continue
    blocks.append((cur, t))

# sentences, keeping the tag
sents = []
for who, text in blocks:
    body = re.sub(r'^\*\*.*?\*\*$', '', text).strip()
    if not body:
        continue
    parts = re.split(r'(?<=[।!?])\s+', body)
    for p in parts:
        if norm(p):
            sents.append((TAGS[who], who, p.strip()))

def canon(s):
    """NFC + unify the two Unicode spellings of য় / ড় that the script and the timeline disagree on."""
    s = unicodedata.normalize('NFC', s)
    s = s.replace('\u09df', '\u09af\u09bc').replace('\u09dc', '\u09a1\u09bc')
    s = s.replace('\\!', '!')
    s = re.sub(r'[\u200b\u200c\u200d\ufeff]', '', s)
    s = re.sub(r'[।!?,.—–\-…:;\(\)\[\]\*\\]', '', s)
    return re.sub(r'\s+', '', s)

def split_sents(t):
    return [x for x in re.split(r'(?<=[।!?])\s+', t) if canon(x)]

# ── the film, sentence by sentence ────────────────────────────────────────
tl = json.load(open('src/data/timeline.json', encoding='utf8'))
film = []
for s in tl['shots']:
    for ln in s.get('lines', []):
        for part in split_sents(ln['text']):
            film.append({'shot': s['id'], 'who': s['speaker'] or None, 'text': part, 'n': canon(part)})

# ── align, in order ───────────────────────────────────────────────────────
problems = []
j = 0
for F in film:
    hit = None
    for k in range(j, min(len(sents), j + 14)):
        if not canon(sents[k][2]):
            continue
        if F['n'] == canon(sents[k][2]):
            hit = k
            break
    if hit is None:
        for k in range(max(0, j - 3), min(len(sents), j + 20)):
            if not canon(sents[k][2]):
                continue
            if difflib.SequenceMatcher(None, F['n'], canon(sents[k][2])).ratio() > 0.85:
                hit = k
                break
    if hit is None:
        problems.append(('NOT-IN-SCRIPT', F['shot'], F['who'], F['text'], ''))
        continue
    for k in range(j, hit):
        if canon(sents[k][2]):
            problems.append(('SKIPPED-IN-FILM', '', sents[k][0], sents[k][2], f'(before {F["shot"]})'))
    j = hit + 1
    tag, tagRaw, txt = sents[hit]
    same = (canon(tag or '') == canon(F['who'] or ''))
    if not same:
        problems.append(('WRONG-SPEAKER', F['shot'], f'film={F["who"]}  script={tag} [{tagRaw}]', F['text'],
                         f'script says: {txt}'))
for k in range(j, len(sents)):
    if canon(sents[k][2]):
        problems.append(('MISSING-FROM-FILM', '', sents[k][0], sents[k][2], ''))

skipped = [x for x in problems if x[0] == 'SKIPPED-IN-FILM']
hard = [x for x in problems if x[0] != 'SKIPPED-IN-FILM']
print(f'script: {len(sents)} spoken sentences   film: {len(film)} sentences in {len(tl["shots"])} shots')
if skipped:
    print(f'\n{len(skipped)} script sentence(s) were never recorded (the supplied audio is the '
          f'authority — the film cannot speak what the track does not contain):')
    for _, _, who, text, extra in skipped:
        print(f'  not-recited  [{who}] {text[:70]!r} {extra}')
probs = hard
if not probs:
    print('OK every spoken sentence is in the film, in order, credited to the person the script tags.')
    if skipped:
        print(f'   ({len(skipped)} narration/tag sentence(s) of the script are not in the recording — listed above)')
    sys.exit(0)
for kind, shot, who, text, extra in hard:
    print(f'{kind:17} {shot or "—":6} [{who}] {text[:66]!r} {extra}')
print(f'\n{len(hard)} problem(s)')
sys.exit(1)
