"""Builds public/final_audio.wav = original narration + very quiet synthesized SFX/ambience.
SFX are generated procedurally (no samples), ducked under the voice, and cue-locked to shots.
Run:  python3 tools/mix_audio.py   (needs numpy)"""
import json, wave, numpy as np
SR = 24000
rng = np.random.default_rng(11)
tl = json.load(open('src/data/timeline.json'))
FPS = tl['fps']
shots = {s['id']: s for s in tl['shots']}
T = lambda sid, off=0.0: shots[sid]['from'] / FPS + off
D = lambda sid: shots[sid]['dur'] / FPS
total = int((tl['total'] / FPS) * SR)

w = wave.open('public/audio.wav'); assert w.getframerate() == SR
nar = np.frombuffer(w.readframes(w.getnframes()), dtype=np.int16).astype(np.float32) / 32768
nar = np.pad(nar, (0, max(0, total - len(nar))))[:total]

def fftf(x, lo, hi):
    X = np.fft.rfft(x); f = np.fft.rfftfreq(len(x), 1 / SR)
    m = np.ones_like(f)
    if lo: m *= 1 / (1 + (lo / np.maximum(f, 1e-3)) ** 4)
    if hi: m *= 1 / (1 + (f / hi) ** 4)
    return np.fft.irfft(X * m, len(x))
def nz(n, lo=0, hi=0): return fftf(rng.standard_normal(n), lo, hi)
def norm_rms(x, r): return x * (r / (np.sqrt(np.mean(x ** 2)) + 1e-9))
t_ = lambda d: np.arange(int(d * SR)) / SR
def ad(n, a=0.005, d=0.2):
    t = np.arange(n) / SR
    return np.minimum(1, t / a) * np.exp(-t / d)
def tone(f, d, dec=0.15, a=0.004): 
    t = t_(d); return np.sin(2 * np.pi * f * t) * ad(len(t), a, dec)

# ───────── events ─────────
def ping(): return 0.5 * tone(1175, .5, .12) + 0.4 * tone(1568, .5, .16)
def ring(d):
    out = np.zeros(int(d * SR)); t = 0.0
    while t < d - 0.3:
        for k in range(4):
            s = int((t + k * 0.16) * SR); n = tone(880 if k % 2 == 0 else 1100, .3, .06)
            e = min(len(out), s + len(n)); out[s:e] += n[:e - s] * 0.5
        t += 2.0
    return out
def buzz():
    t = t_(0.9); g = ((t % 0.45) < 0.28).astype(float)
    return np.sin(2 * np.pi * 135 * t) * (0.6 + 0.4 * np.sin(2 * np.pi * 28 * t)) * g * 0.7
def pickup(): return 0.5 * tone(700, .08, .03)
def click(f=2600): n = int(0.012 * SR); return nz(n, 1500, 7000) * np.hanning(n) * 4
def tick(): return click(3000) * 0.6
def shutter(): return np.concatenate([click(), np.zeros(int(.06 * SR)), click() * 0.8])
def swipe(): n = int(.22 * SR); return nz(n, 700, 4500) * np.hanning(n) * 1.6
def sent(): n = int(.35 * SR); x = nz(n, 1500, 7000) * np.hanning(n) * 1.2; return x + 0.25 * tone(1500, .35, .08)
def paper(d=.6):
    n = int(d * SR); m = np.clip(0.4 + 0.8 * nz(n, 0, 25) / (np.std(nz(n, 0, 25)) + 1e-6), 0, 1.6)
    return nz(n, 1800, 8000) * np.hanning(n) * m * 1.8
def cloth(d=.7):
    n = int(d * SR); m = np.clip(0.5 + nz(n, 0, 12) * 6, 0, 1.5); return nz(n, 200, 1800) * np.hanning(n) * m * 2.5
def thud(f=60, d=.18, amp=1.0): return tone(f, d + .1, d * .5) * amp
def heart(): 
    o = np.zeros(int(.8 * SR)); a = thud(55, .2); b = thud(48, .2, .8)
    o[:len(a)] += a; s = int(.28 * SR); o[s:s + len(b)] += b; return o * 1.3
def pat(): return np.concatenate([thud(110, .08, .8), np.zeros(int(.35 * SR)), thud(100, .08, .7), np.zeros(int(.35 * SR)), thud(95, .08, .6)])
def steps(k=4):
    o = np.zeros(int((k * .5 + .2) * SR))
    for i in range(k):
        n = int(.09 * SR); x = nz(n, 0, 350) * ad(n, .004, .03) * 9; s = int(i * .5 * SR); o[s:s + n] += x
    return o
def clink(base=3300, d=.3, amp=1.0):
    t = t_(d); f = base * rng.uniform(.9, 1.15)
    return (np.sin(2 * np.pi * f * t) + .6 * np.sin(2 * np.pi * f * 1.51 * t) + .4 * np.sin(2 * np.pi * f * 2.13 * t)) * ad(len(t), .001, d / 5) * amp * .5
def clatter():
    o = np.zeros(int(.9 * SR))
    for off, b, a in [(0, 2400, 1), (.11, 3300, .7), (.2, 4200, .55), (.33, 2900, .4)]:
        c = clink(b, .3, a); s = int(off * SR); o[s:s + len(c)] += c[:len(o) - s]
    th = thud(90, .12, .7); o[:len(th)] += th; return o
def car(d=3.0):
    n = int(d * SR); t = np.arange(n) / SR; env = np.exp(-((t - d * .55) / (d * .22)) ** 2)
    return (nz(n, 60, 500) * 4 + np.sin(2 * np.pi * 70 * t) * .6) * env
def dial():
    o = []
    for k in range(3): o += [tone(587, .22, .1), np.zeros(int(.12 * SR)), tone(784, .22, .1), np.zeros(int(.5 * SR))]
    return np.concatenate(o) * .8
def connect(): return np.concatenate([tone(660, .18, .08), tone(880, .3, .14), tone(1320, .4, .2) * .8])
def callend(): return np.concatenate([tone(520, .16, .08), np.zeros(int(.08 * SR)), tone(430, .16, .08), np.zeros(int(.08 * SR)), tone(340, .22, .1)]) * .8
def chirp():
    d = rng.uniform(.07, .14); t = t_(d); f0 = rng.uniform(2800, 5200); f = f0 * (1 + rng.uniform(-.25, .35) * t / d)
    return np.sin(2 * np.pi * np.cumsum(f) / SR) * np.hanning(len(t))
def birds(d, dens=.6, amp=.5):
    o = np.zeros(int(d * SR)); t = 0
    while t < d - .3:
        for _ in range(rng.integers(2, 6)):
            c = chirp(); s = int((t) * SR); 
            if s + len(c) < len(o): o[s:s + len(c)] += c * amp
            t += rng.uniform(.1, .2)
        t += rng.uniform(1.5, 4.5) / dens
    return o
def bell():
    return (tone(1900, .8, .25) + .5 * tone(2850, .8, .15)) * .6

# ───────── ambience loops (periodic by FFT construction) ─────────
L = 12 * SR
def loop(kind):
    if kind == 'kitchen':
        a = norm_rms(nz(L, 0, 700), 1.0) * .8 + norm_rms(nz(L, 1800, 7500), 1.0) * (.35 + .12 * np.sin(2 * np.pi * np.arange(L) / SR / 6))
        return norm_rms(a, .0085)
    if kind == 'street':
        return norm_rms(nz(L, 0, 450), .0075)
    if kind == 'morning':
        t = np.arange(L) / SR
        return norm_rms(nz(L, 0, 600) * .9 + nz(L, 600, 2200) * (.2 + .1 * np.sin(2 * np.pi * t / 4)), .007)
    if kind == 'tea':
        t = np.arange(L) / SR; am = .55 + .45 * np.abs(np.sin(2 * np.pi * 3 * t)) * (.6 + .4 * np.sin(2 * np.pi * t / 6))
        return norm_rms(nz(L, 250, 1600) * am + nz(L, 0, 300) * .6, .0095)
    if kind == 'night':
        t = np.arange(L) / SR; cr = np.sin(2 * np.pi * 4300 * t) * (((t * 9) % 1) < .35) * (.5 + .5 * np.sin(2 * np.pi * t / 3))
        return norm_rms(nz(L, 0, 300) * 1.0, .0055) + norm_rms(cr, .0016)
    if kind == 'village':
        t = np.arange(L) / SR; cr = np.sin(2 * np.pi * 3900 * t) * (((t * 11) % 1) < .4) + .6 * np.sin(2 * np.pi * 4700 * t) * (((t * 7) % 1) < .3)
        return norm_rms(nz(L, 0, 500) * 1.0, .0055) + norm_rms(cr, .0024)
    if kind == 'room':
        t = np.arange(L) / SR; fan = nz(L, 0, 900) * (.7 + .3 * np.sin(2 * np.pi * 2 * t))
        return norm_rms(fan, .0045)
amb = {k: loop(k) for k in ['kitchen', 'street', 'morning', 'tea', 'night', 'village', 'room']}

ranges = [  # (first shot, last shot, ambience)
    ('01.01', '01.01', 'street'), ('01.02', '01.18', 'kitchen'), ('02.01', '02.19', 'morning'),
    ('03.01', '03.15', 'tea'), ('04.01', '04.17', 'night'), ('05.01', '05.17', 'room'),
    ('06.01', '06.11', 'village'), ('07.01', '07.12', 'kitchen'), ('08.01', '08.19', 'night')]
ambt = np.zeros(total)
for a, b, k in ranges:
    s = int(T(a) * SR); e = min(total, int((T(b) + D(b)) * SR)) if b != '08.19' else total
    n = e - s; buf = np.tile(amb[k], n // L + 1)[:n]
    fi = int(1.0 * SR); env = np.ones(n); fo = min(fi, n // 2)
    env[:fo] = np.linspace(0, 1, fo); env[-fo:] = np.minimum(env[-fo:], np.linspace(1, 0, fo))
    ambt[s:e] += buf * env
# final fade-out
fade = int(5 * SR); ambt[-fade:] *= np.linspace(1, 0, fade)
# gentle ambient accents
evs = []  # (time, array, gain)
def add(t, x, g=1.0): evs.append((t, x, g))
def kitchen_accents(a, b):
    t = T(a) + 1.5
    while t < T(b) + D(b) - 2:
        add(t, clink(rng.uniform(2600, 4200), .35), rng.uniform(.25, .5)); t += rng.uniform(4.5, 8)
kitchen_accents('01.02', '01.18'); kitchen_accents('07.01', '07.12')
add(T('01.01', .2), car(), .5)
add(T('01.03', D('01.03') * .4), buzz(), .55); add(T('01.04', .1), ring(D('01.04') - .2), .45); add(T('01.05', .02), pickup(), .5)
add(T('01.12', .0), clatter(), .35); add(T('01.17', .15), clatter(), .3)
add(T('01.16', .3), heart(), .55)
add(T('02.01', .5), birds(1.6 * 60 / 60 + 1.0, .5, .12), .6)
for t in np.arange(T('02.01', 1), T('02.19'), 14): add(float(t), birds(3.0, .4, .5), .13)
add(T('02.02', .4), cloth(), .3); add(T('02.04', .25), tick(), .4); add(T('02.05', .4), swipe(), .45); add(T('02.05', 2.0), swipe(), .4)
add(T('02.06', .0), shutter(), .5)
add(T('03.01', .6), clink(2200, .4), .3); add(T('03.01', 1.5), bell(), .18)
for t in np.arange(T('03.01', 6), T('03.15'), 11): add(float(t), bell(), .12); add(float(t) + 4, clink(2000, .35), .22)
add(T('03.07', .5), ping(), .4); add(T('03.08', .2), ping(), .3); add(T('03.10', .2), paper(), .4)
add(T('03.15', 1.0), heart(), .3)
add(T('04.01', 1.2), ring(D('04.01') - 1.2), .4); add(T('04.02', .02), pickup(), .5)
add(T('05.01', .6), dial(), .4); add(T('05.01', D('05.01') - .9), connect(), .4); add(T('05.14', .2), heart(), .55)
add(T('05.17', D('05.17') - .5), callend(), .35)
add(T('06.03', .0), steps(3), .35); add(T('06.03', 1.8), cloth(.6), .25); add(T('06.08', .3), cloth(.9), .35); add(T('06.08', 2.2), paper(.5), .3)
add(T('06.11', .6), pat(), .35)
for t in np.arange(T('06.01', 1), T('06.11'), 9): add(float(t), birds(2.5, .4, .5), .12)
add(T('07.03', 1.0), ping(), .4); add(T('07.06', D('07.06') * .55), shutter(), .5); add(T('07.09', 1.2), sent(), .35)
add(T('07.10', .2), ping(), .3); add(T('07.11', .3), ping(), .3)
add(T('08.03', D('08.03') * .5), ping(), .4); add(T('08.04', .3), paper(.5), .25); add(T('08.14', D('08.14') - .2), callend(), .3)
add(T('08.15', .3), callend(), .0)
add(T('08.16', 1.0), cloth(.5), .25); add(T('08.16', 2.5), clink(2600, .3), .35); add(T('08.17', 1.2), clink(3000, .25), .3)
add(T('08.19', .5), heart(), .2)
sfx = np.zeros(total)
for t, x, g in evs:
    s = int(t * SR); 
    if s < 0 or s >= total: continue
    e = min(total, s + len(x)); pk = np.max(np.abs(x)) + 1e-9
    sfx[s:e] += x[:e - s] / pk * 0.075 * g

# ducking under the voice
hop = int(.01 * SR); nf = total // hop
env = np.sqrt(np.convolve(nar[:nf * hop].reshape(nf, hop).__pow__(2).mean(1), np.ones(8) / 8, 'same'))
duck = 1 - .6 * np.clip(env / .03, 0, 1)
duck = np.convolve(duck, np.ones(15) / 15, 'same')
duck = np.interp(np.arange(total), np.arange(nf) * hop + hop / 2, duck)
mix = nar + (ambt * duck + sfx * duck)
print('peak', np.abs(mix).max(), 'sfx peak', np.abs(sfx).max(), 'amb rms', np.sqrt(np.mean(ambt ** 2)))
if np.abs(mix).max() > .98: mix *= .98 / np.abs(mix).max()
out = (np.clip(mix, -1, 1) * 32767).astype(np.int16)
with wave.open('public/final_audio.wav', 'wb') as o:
    o.setnchannels(1); o.setsampwidth(2); o.setframerate(SR); o.writeframes(out.tobytes())
print('wrote public/final_audio.wav', len(out) / SR, 's')
