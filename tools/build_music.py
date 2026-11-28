#!/usr/bin/env python3
"""build_music.py — a quiet original score for the film (no samples, pure synthesis).

The film is 11 minutes of dialogue; music here is *score*, not a song: a drone, a pad,
sparse felt-piano notes and a little pulse, following the emotional curve of the eight
scenes. It is written at a deliberately low level and is ducked further under the voice
by build_audio.py, so it is felt rather than heard.

Writes public/music.wav (mono 24 kHz, film length).
"""
import json, os, wave
import numpy as np

SR = 24000
FPS = 30
rng = np.random.default_rng(23)
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
os.chdir(ROOT)

tl = json.load(open('src/data/timeline.json'))
TOTAL = int(round(tl['total'] / FPS * SR))
S = {s['id']: s for s in tl['shots']}
T = lambda sid: S[sid]['from'] / FPS
END = tl['total'] / FPS

# note names -> Hz
NOTE = {'C': 0, 'C#': 1, 'D': 2, 'D#': 3, 'E': 4, 'F': 5, 'F#': 6, 'G': 7, 'G#': 8, 'A': 9, 'A#': 10, 'B': 11}
def hz(n):
    name, octv = n[:-1], int(n[-1])
    return 440.0 * 2 ** ((NOTE[name] + (octv - 4) * 12 - 9) / 12)

# ───────────────────────────── instruments ─────────────────────────────
def env_ad(n, a, d, curve=3.0):
    t = np.arange(n) / SR
    e = np.minimum(1, t / max(a, 1e-4)) * np.exp(-np.maximum(0, t - a) / max(d, 1e-4) * curve)
    return e

def felt_piano(freq, dur, vel=0.5):
    """soft electric-felt piano: a few detuned partials with a fast-attack, long decay"""
    n = int(dur * SR)
    t = np.arange(n) / SR
    y = np.zeros(n)
    for k, amp in enumerate([1.0, 0.42, 0.22, 0.13, 0.07, 0.04], start=1):
        det = 1 + rng.uniform(-0.0012, 0.0012)
        y += amp * np.sin(2 * np.pi * freq * k * det * t + rng.uniform(0, 6.28)) * np.exp(-t * (1.6 + k * 0.9))
    y *= env_ad(n, 0.006, dur * 0.45, 2.2)
    # a touch of body knock
    y[:int(0.02 * SR)] += rng.standard_normal(int(0.02 * SR)) * 0.05 * np.linspace(1, 0, int(0.02 * SR))
    return y * vel

def pad(notes, dur, vel=0.3, bright=0.4):
    """warm string/organ pad: detuned saws through a gentle low-pass-ish filter"""
    n = int(dur * SR)
    t = np.arange(n) / SR
    y = np.zeros(n)
    for note in notes:
        f = hz(note)
        for det in (-0.004, 0.0, 0.005):
            ph = 2 * np.pi * f * (1 + det) * t + rng.uniform(0, 6.28)
            # 6 harmonics, rolled off
            for k in range(1, 7):
                y += (np.sin(k * ph) / k) * (bright ** (k - 1))
    y /= (len(notes) * 3 * 2.2)
    a = min(1.4, dur * 0.35)
    e = np.minimum(1, t / a) * np.minimum(1, np.maximum(0, (dur - t)) / min(1.6, dur * 0.3))
    return y * e * vel

def drone(freq, dur, vel=0.22):
    n = int(dur * SR)
    t = np.arange(n) / SR
    y = np.sin(2 * np.pi * freq * t) + 0.5 * np.sin(2 * np.pi * freq * 2 * t) + 0.3 * np.sin(2 * np.pi * freq * 3.01 * t)
    wob = 1 + 0.007 * np.sin(2 * np.pi * 0.12 * t + 1.1)
    e = np.minimum(1, t / 2.5) * np.minimum(1, np.maximum(0, (dur - t)) / 3.0)
    return y * wob * e * vel

def pulse(freq, dur, vel=0.16, bpm=62):
    """soft heartbeat / bowing pulse"""
    n = int(dur * SR)
    t = np.arange(n) / SR
    beat = 60.0 / bpm
    y = np.sin(2 * np.pi * freq * t) * (0.55 + 0.45 * np.sin(2 * np.pi * t / beat))
    y *= np.minimum(1, t / 1.5) * np.minimum(1, np.maximum(0, (dur - t)) / 1.5)
    return y * vel

def reverb(x, wet=0.35, decay=1.6):
    n = int(decay * SR)
    ir = rng.standard_normal(n) * np.exp(-np.arange(n) / (n / 4))
    ir /= np.abs(ir).sum() * 0.05 + 1e-9
    y = np.convolve(x, ir)[:len(x) + n]
    out = np.zeros(len(y))
    out[:len(x)] += x * (1 - wet)
    out[:len(y)] += y * wet * 0.6
    return out

# ───────────────────────────── the score ─────────────────────────────
# harmonic plan per scene (root + colour), and how busy it is
SCENES = [
    # (from, to, chord tones, mood)
    ('01.01', '01.18', ['D2', 'A2', 'D3', 'F3', 'A3'], 'night, tired'),
    ('02.01', '02.19', ['F2', 'C3', 'F3', 'A3', 'C4'], 'morning, a lie held up'),
    ('03.01', '03.15', ['C3', 'G3', 'C4', 'E4', 'G4'], 'daylight, hope'),
    ('04.01', '04.17', ['A2', 'E3', 'A3', 'C4', 'E4'], 'the confession'),
    ('05.01', '05.17', ['D3', 'A3', 'D4', 'F4', 'A4'], 'the truth, face to face'),
    ('06.01', '06.11', ['F2', 'C3', 'F3', 'A3', 'G3'], 'home, warmth'),
    ('07.01', '07.12', ['C3', 'G3', 'C4', 'E4', 'D4'], 'relief'),
    ('08.01', '08.19', ['D2', 'A2', 'D3', 'F3', 'A3', 'C4'], 'resolution'),
]
MELODY = {
    1: ['D4', 'F4', 'A4', 'F4', 'E4', 'D4'],
    2: ['F4', 'A4', 'C5', 'A4', 'G4', 'F4'],
    3: ['E4', 'G4', 'C5', 'G4', 'A4', 'G4'],
    4: ['E4', 'A4', 'C5', 'B4', 'A4', 'G4'],
    5: ['F4', 'A4', 'D5', 'C5', 'A4', 'F4'],
    6: ['A4', 'C5', 'F5', 'E5', 'C5', 'A4'],
    7: ['G4', 'C5', 'E5', 'D5', 'C5', 'G4'],
    8: ['A4', 'D5', 'F5', 'E5', 'D5', 'C5'],
}

score = np.zeros(TOTAL + SR * 8)

def place(t, sig, gain=1.0):
    s = int(t * SR)
    if s < 0 or s >= len(score):
        return
    n = min(len(sig), len(score) - s)
    score[s:s + n] += sig[:n] * gain

for idx, (a, b, chord, mood) in enumerate(SCENES, start=1):
    t0 = T(a)
    t1 = T(b) + S[b]['dur'] / FPS
    dur = t1 - t0
    if dur <= 0:
        continue
    # bass drone for the whole scene
    place(t0, drone(hz(chord[0]), dur + 2.5, 0.20 if idx not in (3, 7) else 0.13), 1.0)
    # pad: two long swells per scene (or one for short scenes)
    swells = 2 if dur > 40 else 1
    for k in range(swells):
        st = t0 + dur * (k / swells) + 0.8
        dl = dur / swells - 0.4
        place(st, pad(chord[1:], dl, 0.28 if idx not in (3, 7) else 0.34, 0.35), 0.9)
    # felt piano: phrase markers, sparse
    beats = int(dur / 3.4)
    mel = MELODY[idx]
    for k in range(beats):
        if rng.random() > 0.72:
            continue
        tt = t0 + 1.2 + k * 3.4 + rng.uniform(-0.35, 0.35)
        note = mel[k % len(mel)] if rng.random() > 0.35 else chord[(k % (len(chord) - 1)) + 1]
        place(tt, felt_piano(hz(note), 3.6, 0.30 + rng.uniform(0, 0.12)), 1.0)
    # low pulse only where the drama is
    if idx in (4, 5, 8):
        place(t0, pulse(hz(chord[0]) * 2, dur, 0.10), 1.0)

# ── key emotional hits, matched to the picture ──
HITS = [
    # (shot, offset, note, velocity)  — a single piano note on the turn of a scene
    ('01.18', 0.4, 'D4', 0.42), ('01.18', 8.0, 'F4', 0.34), ('01.18', 20.0, 'A3', 0.3),
    ('02.06', 0.6, 'A4', 0.32), ('02.09', 3.0, 'F4', 0.3),
    ('03.09', 0.5, 'E4', 0.34), ('03.15', 1.0, 'C4', 0.3),
    ('04.08', 0.4, 'C4', 0.4), ('04.13', 1.0, 'E4', 0.38), ('04.15', 0.6, 'A3', 0.42), ('04.17', 2.0, 'A4', 0.34),
    ('05.05', 0.5, 'D4', 0.42), ('05.09', 0.4, 'F4', 0.4), ('05.14', 0.3, 'D3', 0.45), ('05.17', 2.4, 'A3', 0.36),
    ('06.07', 2.0, 'C5', 0.34), ('06.11', 0.4, 'F4', 0.4),
    ('07.05', 0.4, 'E4', 0.36), ('07.11', 0.6, 'C5', 0.34), ('07.12', 1.0, 'G4', 0.32),
    ('08.04', 0.8, 'F5', 0.4), ('08.09', 1.0, 'D5', 0.34), ('08.14', 0.4, 'C5', 0.34), ('08.18', 0.5, 'D4', 0.42),
]
for sid, off, note, vel in HITS:
    if sid in S:
        place(T(sid) + off, felt_piano(hz(note), 4.2, vel), 1.0)

# final resolve: a rising fifth under the last narration, then let it die
place(END - 24, pad(['D3', 'A3', 'D4', 'F4', 'A4'], 22, 0.34, 0.3), 1.0)
place(END - 6, felt_piano(hz('D4'), 6.0, 0.4), 1.0)
place(END - 4.5, felt_piano(hz('A4'), 6.0, 0.3), 1.0)

score = score[:TOTAL]
score = reverb(score, 0.38, 2.2)[:TOTAL]
# slow global swell in the last third, fade out at the end
t = np.arange(TOTAL) / SR
envl = np.ones(TOTAL)
fade = int(9 * SR)
envl[-fade:] = np.linspace(1, 0, fade) ** 1.5
score *= envl
peak = np.abs(score).max()
score = score / (peak + 1e-9) * 0.5     # normalise; the mix stage sets the real level

with wave.open('public/music.wav', 'wb') as o:
    o.setnchannels(1); o.setsampwidth(2); o.setframerate(SR)
    o.writeframes((np.clip(score, -1, 1) * 32767).astype(np.int16).tobytes())
print(f'wrote public/music.wav  {len(score)/SR:.1f}s  rms {np.sqrt((score**2).mean()):.4f}')
