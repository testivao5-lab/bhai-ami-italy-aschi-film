#!/usr/bin/env python3
"""voice_demo.py — a listening test, not a render change.

The supplied recording is ONE synthetic narrator doing every character. That is why, even
with the mouth and the framing correct, a line can still *sound* like the wrong person.
This tool re-pitches each character's own lines (phase-vocoder pitch shift, duration kept)
so the ear can tell them apart, and writes a stem + a muxed clip for comparison.

  python3 tools/voice_demo.py [sec_from sec_to] [out.wav]

Nothing in the film changes until the operator says so.
"""
import json, subprocess, sys, wave
import numpy as np
import librosa
import unicodedata

def norm(t):
    t = unicodedata.normalize('NFC', t.strip())
    return t.replace('\u09df', '\u09af\u09bc').replace('\u09dc', '\u09a1\u09bc')

SR = 24000
a0 = float(sys.argv[1]) if len(sys.argv) > 1 else 478.0
b0 = float(sys.argv[2]) if len(sys.argv) > 2 else 495.0
out = sys.argv[3] if len(sys.argv) > 3 else 'out/voice_demo.wav'

# how far each character sits from the narrator's own pitch
SEMI = {
    'রাফি': -2.0,          # the younger brother: brighter, lighter
    'আনোয়ার': -3.5,       # the older brother: heavier
    'মা': +2.5,            # the mother: higher, softer
    'সোহেল': -0.5,
    'নাঈম': -4.5,
    'ম্যানেজার': -3.0,
    'রাফির মেসেজ': -2.0,
    'আনোয়ারের মেসেজ': -3.5,
    'মায়ের মেসেজ': +2.5,
}

SEMI = {norm(k): v for k, v in SEMI.items()}

w = wave.open('public/audio.wav')
x = np.frombuffer(w.readframes(w.getnframes()), dtype='<i2').astype(np.float32) / 32768
tl = json.load(open('src/data/timeline.json', encoding='utf8'))
y = x.copy()
n_done = 0
for s in tl['shots']:
    semi = SEMI.get(norm(s['speaker'] or ''), 0.0)
    if not semi:
        continue
    for ln in s['lines']:
        i0, i1 = int(ln['start'] * SR), int(ln['end'] * SR)
        if i1 <= i0 or i0 > len(x):
            continue
        seg = x[i0:i1]
        if len(seg) < 512:
            continue
        shifted = librosa.effects.pitch_shift(seg, sr=SR, n_steps=semi, n_fft=1024, hop_length=256)
        if len(shifted) < len(seg):
            shifted = np.pad(shifted, (0, len(seg) - len(shifted)))
        shifted = shifted[:len(seg)]
        # short fades so the splice is inaudible
        nf = min(int(0.02 * SR), len(seg) // 4)
        if nf > 8:
            r = np.ones(len(seg), np.float32)
            r[:nf] = np.linspace(0, 1, nf)
            r[-nf:] = np.linspace(1, 0, nf)
            shifted *= r
        y[i0:i1] = y[i0:i1] * (1 - r if nf > 8 else 1) + shifted
        n_done += 1

y = np.clip(y, -1, 1)
with wave.open(out, 'wb') as o:
    o.setnchannels(1); o.setsampwidth(2); o.setframerate(SR)
    o.writeframes((y * 32767).astype('<i2').tobytes())
print(f'{n_done} character lines re-pitched  -> {out}')
