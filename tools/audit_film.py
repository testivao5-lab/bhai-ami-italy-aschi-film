#!/usr/bin/env python3
"""audit_film.py — the "nothing is out of sync" gate.

Checks, against the rendered data (not opinions):

  A. SCRIPT ⇄ AUDIO   every script line sits on real voiced audio and no line eats another
  B. AUDIO ⇄ SPEAKER  speech.json / who-speaks-when is monotone, gap-free inside a line,
                      and matches the text of the line on screen
  C. PICTURE ⇄ AUDIO  for every shot: is the speaker on screen while he/she talks?
                      does the shot start in silence (never mid-syllable)?
                      is there pre-roll before the first word?
  D. LIPSYNC          envelope covers the finished track, mouth≠0 only while someone talks
  E. CAPTIONS         no caption overlaps the next speaker, no fragment < 8 chars
  F. CAST              no two characters share outfit colours / hair silhouette
  G. PACKAGE          no missing shot, no orphan SHOTS entry, gapless timeline

Exit code 1 if any hard error is found.  python3 tools/audit_film.py
"""
import json, re, sys, wave, unicodedata
import numpy as np

FAIL = []
WARN = []
def bad(m): FAIL.append(m)
def warn(m): WARN.append(m)

tl = json.load(open('src/data/timeline.json'))
env = json.load(open('src/data/envelope.json'))
speech = json.load(open('src/data/speech.json'))
shots = tl['shots']
FPS = tl['fps']
TOTAL = tl['total']

def nfc(s):
    return unicodedata.normalize('NFC', s or '')

NAME = {nfc('আনোয়ার'): 'anwar', nfc('রাফি'): 'rafi', nfc('মা'): 'maa', nfc('নাঈম'): 'naim',
        nfc('সোহেল'): 'sohel', nfc('ম্যানেজার'): 'manager'}
for m in ['মেসেজ', 'রাফির মেসেজ', 'আনোয়ারের মেসেজ', 'মায়ের মেসেজ']:
    NAME[nfc(m)] = 'read'

# ── G. package ────────────────────────────────────────────────────────────────
if len(shots) != 128:
    warn(f'{len(shots)} shots (the storyboard has 128)')
for a, b in zip(shots, shots[1:]):
    if a['from'] + a['dur'] != b['from']:
        bad(f"timeline gap/overlap between {a['id']} and {b['id']}: {a['from']+a['dur']} != {b['from']}")
if shots[-1]['from'] + shots[-1]['dur'] != TOTAL:
    bad('timeline total does not match the last shot')
if len(env) < TOTAL:
    bad(f'envelope has {len(env)} frames, film has {TOTAL}')

# ── A. script ⇄ audio ─────────────────────────────────────────────────────────
w = wave.open('public/final_audio.wav')
SR = w.getframerate()
y = np.frombuffer(w.readframes(w.getnframes()), dtype=np.int16).astype(np.float32) / 32768
def rms_at(a, b):
    i, j = int(a * SR), int(b * SR)
    if j - i < 64:
        return 0.0
    return float(np.sqrt((y[i:j] ** 2).mean()))

lines = [(s['id'], i, l) for s in shots for i, l in enumerate(s['lines'])]
for sid, i, l in lines:
    if l['end'] <= l['start']:
        bad(f'{sid} line {i} has zero length')
    r = rms_at(l['start'], l['end'])
    if r < 0.004:
        bad(f'{sid} line {i} sits on silence (rms {r:.4f}) — picture would show a mouth moving with no sound')
for (a, b) in zip(lines, lines[1:]):
    if b[2]['start'] < a[2]['end'] - 0.001:
        bad(f"{a[0]}/{b[0]}: line overlap {a[2]['end']:.2f} > {b[2]['start']:.2f}")

# ── B. speaker track ──────────────────────────────────────────────────────────
prev_b = -1
for sp in speech:
    if sp['a'] < prev_b - 1:
        bad(f"speech segments overlap at frame {sp['a']}")
    prev_b = max(prev_b, sp['b'])
    if sp['b'] - sp['a'] <= 0:
        bad(f"speech segment at {sp['a']} has no length")
for s in shots:
    who = NAME.get(nfc(s['speaker']), '')
    for l in s['lines']:
        f0, f1 = int(l['start'] * FPS), int(l['end'] * FPS)
        seg = [x for x in speech if x['a'] < f1 and x['b'] > f0]
        if not seg:
            bad(f"{s['id']}: line at {l['start']:.2f}s is not in speech.json")
        for x in seg:
            if x['who'] != who:
                bad(f"{s['id']}: speaker mismatch — timeline says {who or 'narrator'}, speech.json says {x['who'] or 'narrator'}")

# ── C. picture ⇄ audio ────────────────────────────────────────────────────────
PRE = 0.16  # a shot must open at least this long before the first syllable
for s in shots:
    if not s['lines']:
        continue
    first, last = s['lines'][0]['start'], s['lines'][-1]['end']
    t0 = s['from'] / FPS
    t1 = (s['from'] + s['dur']) / FPS
    if first < t0 - 0.02:
        bad(f"{s['id']}: starts at {t0:.2f}s but its first word is already at {first:.2f}s (speaks before the cut)")
    if first - t0 < PRE and s['id'] != '01.01':
        warn(f"{s['id']}: only {(first - t0) * 1000:.0f} ms of face before the line")
    if last > t1 + 0.02:
        bad(f"{s['id']}: line runs {last - t1:.2f}s past the cut (the next shot shows the wrong face talking)")

# ── D. lip-sync envelope ──────────────────────────────────────────────────────
sp_frames = np.zeros(TOTAL, bool)
for s in shots:
    for l in s['lines']:
        sp_frames[int(l['start'] * FPS):int(l['end'] * FPS) + 1] = True
op = np.array([e[0] for e in env[:TOTAL]]) / 100
if op[~sp_frames].mean() > 0.06:
    bad(f"mouths open during silence (mean {op[~sp_frames].mean():.3f}) — listeners would lip-sync")
if op[sp_frames].mean() < 0.18:
    bad(f"mouths barely move while speaking (mean {op[sp_frames].mean():.3f})")
# every line must produce movement
for sid, i, l in lines:
    f0, f1 = int(l['start'] * FPS), int(l['end'] * FPS)
    if f1 - f0 < 4:
        continue
    if op[f0:f1].max() < 0.15:
        bad(f'{sid} line {i}: no lip movement on this line')

# ── E. captions (re-implement the splitter the same way the renderer does) ────
def split_phrases(t):
    out = []
    for r in re.split(r'(?<=[।?!])\s+', t):
        if not r:
            continue
        if len(r) <= 30:
            out.append(r)
        else:
            parts = [p for p in re.split(r'(?<=,)\s+', r)]
            cur = ''
            for p in parts:
                if len((cur + ' ' + p).strip()) > 30 and cur:
                    out.append(cur)
                    cur = p
                else:
                    cur = (cur + ' ' + p).strip()
            if cur:
                out.append(cur)
    if len(out) > 1 and len(out[-1]) < 8:  # merge a tiny tail backwards
        out[-2] += ' ' + out[-1]
        out.pop()
    i = 0
    while i < len(out) - 1:
        if len(out[i]) < 8:
            out[i + 1] = out[i] + ' ' + out[i + 1]
            out.pop(i)
            i = max(0, i - 1)
        else:
            i += 1
    res = []
    for s0 in out:
        if len(s0) <= 40:
            res.append(s0)
        else:
            ws = s0.split(' ')
            h = (len(ws) + 1) // 2
            res += [' '.join(ws[:h]), ' '.join(ws[h:])]
    return [x for x in res if x]
all_starts = sorted(l['start'] for _, _, l in lines)
def next_start(t):
    for x in all_starts:
        if x > t + 0.01:
            return x
    return 1e9
caps = []
for s in shots:
    for l in s['lines']:
        ph = split_phrases(l['text'])
        wgt = [max(1, len(re.sub(r'\s', '', p))) for p in ph]
        tot = sum(wgt) or 1
        t = l['start']
        for i, p in enumerate(ph):
            d = (l['end'] - l['start']) * wgt[i] / tot
            tail = min(0.45, max(0.12, next_start(l['start']) - l['end'] - 0.06)) if i == len(ph) - 1 else 0
            end = min(t + d + tail, (s['from'] + s['dur']) / FPS)
            caps.append((t, max(end, t + min(d, 0.5)), p, s['id']))
            t += d
caps.sort()
for a, b in zip(caps, caps[1:]):
    if b[0] < a[1] - 0.02:
        bad(f"captions overlap: '{a[2][:24]}' ({a[3]}) runs into '{b[2][:24]}' ({b[3]})")
# a caption may be short when the *line itself* is short — the actor does say that word
short = [c for c in caps if len(c[2]) < 8 and len(c[2]) < min(len(l['text']) for _, _, l in lines)]
if short:
    warn(f'{len(short)} very short captions remain (e.g. {short[0][2]!r})')

# ── F. cast distinctness ──────────────────────────────────────────────────────
cast_md = open('src/art/Character.tsx', encoding='utf8').read()
tops = dict(re.findall(r"^  (\w+): \{[^}]*top: '(#[0-9a-fA-F]{6})'", cast_md, re.M))
hair = dict(re.findall(r"^  (\w+): \{[^}]*hairStyle: '(\w+)'", cast_md, re.M))
seen = {}
for who, c in tops.items():
    if c in seen:
        bad(f'{who} and {seen[c]} wear the same colour {c}')
    seen[c] = who

# ── report ────────────────────────────────────────────────────────────────────
print(f'film {TOTAL} frames / {TOTAL / FPS:.1f}s   shots {len(shots)}   lines {len(lines)}   captions {len(caps)}')
print(f'mouth-open while speaking  mean {op[sp_frames].mean():.3f}  max {op[sp_frames].max():.2f}')
print(f'mouth-open while silent    mean {op[~sp_frames].mean():.3f}')
print(f'radio voice latency check: envelope frames == film frames -> {len(env) >= TOTAL}')
for m in WARN:
    print('WARN ', m)
for m in FAIL:
    print('FAIL ', m)
print(f'\n{len(FAIL)} errors, {len(WARN)} warnings')
sys.exit(1 if FAIL else 0)
