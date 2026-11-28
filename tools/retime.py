#!/usr/bin/env python3
"""Audit pass 3 - exact speaker/line timing + per-line lip-sync envelope.

1. Corrects dialogue-line edges that were measured wrongly (verified against the real
   voiced-chunk structure of public/audio.wav, see docs/AUDIT.md).
2. Re-cuts the neighbouring shots so the speaker is on screen exactly while he/she talks.
3. Writes src/data/speech.json (who speaks at which frame - used by the renderer, so the mouth
   that moves is ALWAYS the mouth of the person whose voice is on the track).
4. Re-computes src/data/envelope.json with a per-line gain so quiet lines still get visible lip-sync.

Run once from the repo root:  python3 tools/retime.py   (idempotent: it sets absolute values)
"""
import json, wave, unicodedata
import numpy as np

FPS = 30
tl = json.load(open('src/data/timeline.json'))
shots = {s['id']: s for s in tl['shots']}

LINE_FIX = {
    ('01.11', 1): (52.35, 55.21),
    ('01.12', 0): (56.19, 59.26),
    ('01.17', 0): (76.77, 79.51),
    ('02.15', 0): (169.06, 170.76),
    ('04.02', 0): (267.89, 274.09),
    ('04.03', 0): (275.06, 276.44),
    ('05.04', 0): (374.26, 375.04),
    ('05.05', 0): (375.95, 383.83),
    ('07.07', 0): (525.11, 529.93),
    ('07.08', 0): (530.72, 537.84),
    ('08.06', 0): (595.6, 597.44),
}
for (sid, i), (a, b) in LINE_FIX.items():
    shots[sid]['lines'][i]['start'] = a
    shots[sid]['lines'][i]['end'] = b

def cut(prev_id, next_id, frame):
    p, n = shots[prev_id], shots[next_id]
    end_n = n['from'] + n['dur']
    n['from'] = frame
    n['dur'] = end_n - frame
    p['dur'] = frame - p['from']

cut('05.03', '05.04', round((373.72 + 374.26) / 2 * FPS))
cut('05.04', '05.05', round((375.04 + 375.95) / 2 * FPS))
cut('07.07', '07.08', round((529.93 + 530.72) / 2 * FPS))
cut('04.02', '04.03', round((274.09 + 275.06) / 2 * FPS))
cut('01.12', '01.13', round((59.26 + 60.69) / 2 * FPS))
json.dump(tl, open('src/data/timeline.json', 'w'), ensure_ascii=False)

NAMES = {'আনোয়ার': 'anwar', 'রাফি': 'rafi', 'মা': 'maa', 'নাঈম': 'naim', 'সোহেল': 'sohel', 'ম্যানেজার': 'manager'}
speech = []
for s in tl['shots']:
    who = {unicodedata.normalize('NFC', k): v for k, v in NAMES.items()}.get(unicodedata.normalize('NFC', s['speaker']))
    for l in s['lines']:
        speech.append({'a': round(l['start'] * FPS), 'b': round(l['end'] * FPS), 'who': who or ''})
speech.sort(key=lambda x: x['a'])
json.dump(speech, open('src/data/speech.json', 'w'))

w = wave.open('public/audio.wav'); sr = w.getframerate()
x = np.frombuffer(w.readframes(w.getnframes()), dtype=np.int16).astype(float) / 32768
old = json.load(open('src/data/envelope.json'))
n = tl['total']
win = int(sr / FPS)
rms = np.zeros(n)
for f in range(n):
    c = int((f + 0.5) * sr / FPS)
    seg = x[max(0, c - win):c + win]
    rms[f] = np.sqrt((seg ** 2).mean()) if len(seg) > 64 else 0
gnorm = np.percentile(rms, 97)
gain = np.full(n, gnorm)
for l in speech:
    a, b = max(0, l['a'] - 3), min(n, l['b'] + 3)
    if b - a < 4:
        continue
    gain[a:b] = np.clip(np.percentile(rms[a:b], 92), 0.03, gnorm)
o = np.clip((rms - 0.008) / (gain - 0.008), 0, 1) ** 0.8
o = np.convolve(o, [0.25, 0.5, 0.25], mode='same')
env = [[int(round(a * 100)), old[i][1] if i < len(old) else 50] for i, a in enumerate(o)]
json.dump(env, open('src/data/envelope.json', 'w'))
print('ok', n, 'frames,', len(speech), 'speech lines')
