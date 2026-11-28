#!/usr/bin/env python3
"""measure_pause.py — for every dialogue line, find the real pauses inside it.

The supplied screenplay (docs/source/screenplay.md) breaks a long speech into several
speaker-tagged shots (01.10 is one paragraph of Rafi's, but the film cuts it into shots).
If we cut exactly on the measured gaps *inside* each line, every shot gets one speaker and
nobody "asks and answers himself". This prints those gaps so timeline/speech can be split.

Run: python3 tools/measure_pause.py [--apply] [--min 0.22]
"""
import json, sys, wave
import numpy as np

SR = 24000
w = wave.open('public/audio.wav')
n = w.getnframes()
a = np.frombuffer(w.readframes(n), dtype='<i2').astype(np.float32) / 32768.0

tl = json.load(open('src/data/timeline.json', encoding='utf8'))
win, hop = int(0.02 * SR), int(0.01 * SR)
frames = (len(a) - win) // hop
rms = np.array([np.sqrt(np.mean(a[i*hop:i*hop+win]**2)) for i in range(frames)])

# adaptive gate: voiced if above ~ -38 dBFS relative to the line's own level
def spans(t0, t1, gate_ratio=0.10):
    i0, i1 = int(t0 * SR / hop), int(t1 * SR / hop)
    seg = rms[max(0, i0):i1]
    if len(seg) == 0: return []
    lvl = np.percentile(seg[seg > 0.002], 85) if np.any(seg > 0.002) else 0.01
    gate = max(0.006, lvl * gate_ratio)
    on = seg > gate
    out, i = [], 0
    while i < len(on):
        if on[i]:
            j = i
            while j < len(on) and on[j]: j += 1
            out.append((max(0, i0 + i) * hop / SR, (i0 + j) * hop / SR))
            i = j
        else:
            i += 1
    return out

MIN = float(sys.argv[sys.argv.index('--min') + 1]) if '--min' in sys.argv else 0.22
rows = []
for s in tl['shots']:
    for ln in s.get('lines', []):
        sp = spans(ln['start'], ln['end'])
        # merge chunks separated by < 0.09 s (clicks), then report the remaining gaps
        merged = []
        for c in sp:
            if merged and c[0] - merged[-1][1] < 0.09:
                merged[-1] = (merged[-1][0], c[1])
            else:
                merged.append(list(c))
        gaps = [(round(merged[i][1], 3), round(merged[i+1][0], 3)) for i in range(len(merged)-1)
                if merged[i+1][0] - merged[i][1] >= MIN]
        if len(gaps) > 1 or (gaps and s['id'] not in ('01.12', '01.17')):
            rows.append((s['id'], ln['start'], ln['end'], len(merged), gaps))

for r in rows:
    print(r[0], f"{r[1]:.2f}-{r[2]:.2f}", 'chunks', r[3], 'gaps', r[4])
print(f"\nshots with internal pauses: {len(rows)}")
