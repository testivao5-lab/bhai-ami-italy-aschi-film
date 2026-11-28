#!/usr/bin/env python3
"""build_audio.py - rebuilds public/voice.wav + public/final_audio.wav from scratch.

Why: the supplied recording is ONE text-to-speech voice for every character, so the
"one person speaks and somebody else's mouth moves / the roommate both asks and answers"
problem cannot be solved in the picture alone.  This tool

  1. re-measures every dialogue line against the real audio (5 ms RMS, adaptive gate) and
     snaps the line edges in src/data/timeline.json to the actual voiced chunk
     -> no line may start before the previous one has stopped,
     -> a shot never starts in the middle of somebody's syllable,
  2. re-voices each line with the *pitch / formant / EQ / distance* of its own character
     (rubberband pitch+formant shift, no length change),
  3. puts a real "phone call" sound on every line that is spoken over a phone
     (band-limited + tiny speaker slap + device noise floor),
  4. places procedural SFX + ambience from the storyboard keywords, always *very* quiet
     and ducked under the voice,
  5. writes the per-frame lip-sync envelope from the FINISHED track, so the mouth follows
     exactly the audio you hear.

Run:  python3 tools/build_audio.py            (needs numpy + ffmpeg with rubberband)
"""
import json, os, re, subprocess, sys, wave, shutil, tempfile
import ctypes
import numpy as np

# glibc grows one malloc arena per thread; with big numpy buffers that fragments the heap
# until this 2 GB box OOM-kills the mix stage. One arena keeps peak RSS ~1 GB.
try:
    ctypes.CDLL('libc.so.6').mallopt(-8, 1)      # M_ARENA_MAX
except Exception:
    pass

SR = 24000
FPS = 30
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
os.chdir(ROOT)
TMP = tempfile.mkdtemp(prefix='va_', dir=os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), '.audio-tmp'))

# ───────────────────────────── ffmpeg helpers ─────────────────────────────
def sh(cmd):
    p = subprocess.run(cmd, capture_output=True, text=True)
    if p.returncode != 0:
        sys.stderr.write(' '.join(cmd) + '\n' + p.stderr[-2000:] + '\n')
        raise SystemExit('ffmpeg failed')
    return p

def read_wav(path):
    w = wave.open(path)
    x = np.frombuffer(w.readframes(w.getnframes()), dtype=np.int16).astype(np.float32) / 32768
    if w.getnchannels() == 2:
        x = x.reshape(-1, 2).mean(1)
    return x, w.getframerate()

def write_wav(path, x, sr=SR):
    y = np.clip(x, -1, 1)
    with wave.open(path, 'wb') as o:
        o.setnchannels(1); o.setsampwidth(2); o.setframerate(sr)
        o.writeframes((y * 32767).astype(np.int16).tobytes())

def f0_med(x, sr=SR):
    """median fundamental of a chunk (autocorrelation), 0 when unvoiced"""
    ps = []
    step = max(1, int(0.02 * sr)); win = int(0.04 * sr)
    for i in range(0, max(1, len(x) - win), step):
        seg = x[i:i + win]
        if len(seg) < win or np.sqrt((seg ** 2).mean()) < 0.01:
            continue
        ac = np.correlate(seg, seg, 'full')[len(seg) - 1:]
        ac = ac / (ac[0] + 1e-9)
        lo, hi = int(sr / 380), int(sr / 70)
        k = int(np.argmax(ac[lo:hi])) + lo
        if ac[k] > 0.3:
            ps.append(sr / k)
    return float(np.median(ps)) if ps else 0.0

# ───────────────────────────── character voices ─────────────────────────────
# pitch  < 1 = deeper (formants follow, so the vocal tract changes too -> a different person)
# eq     : extra ffmpeg filters per character
# Six people have to be *unmistakably* six people. The source is one TTS voice, so the gap
# between characters is made large on purpose (roughly a fourth apart), and each one also
# gets its own formant shift and body EQ so pitch alone is not doing the work.
VOICE = {
    '':       dict(pitch=0.940, formant=0.98, eq='highpass=f=90,equalizer=f=180:t=q:w=1.0:g=1.6,equalizer=f=4200:t=q:w=1.2:g=1.0', label='narrator (warm, settled)'),
    'anwar':  dict(pitch=0.815, formant=0.90, eq='equalizer=f=190:t=q:w=1.0:g=2.6,equalizer=f=700:t=q:w=1.4:g=-1.8,equalizer=f=3000:t=q:w=1.2:g=0.8', label='Anwar (32, tired, low)'),
    'rafi':   dict(pitch=1.200, formant=1.12, eq='highpass=f=110,equalizer=f=300:t=q:w=1.2:g=-2.0,equalizer=f=3400:t=q:w=1.1:g=2.6,equalizer=f=6800:t=q:w=1.2:g=1.4', label='Rafi (22, bright, quick)'),
    'maa':    dict(pitch=1.045, formant=1.03, eq='lowpass=f=9200,equalizer=f=250:t=q:w=1.0:g=1.4,equalizer=f=1200:t=q:w=1.2:g=1.0,equalizer=f=2600:t=q:w=1.3:g=-1.2', label='Maa (50s, warm, close)'),
    'naim':   dict(pitch=0.885, formant=0.94, eq='equalizer=f=170:t=q:w=1.0:g=2.8,equalizer=f=1150:t=q:w=1.6:g=2.0,equalizer=f=3400:t=q:w=1.2:g=-1.6,lowpass=f=8500', label='Naim (roommate, thick, nasal)'),
    'sohel':  dict(pitch=1.190, formant=1.10, eq='highpass=f=150,equalizer=f=280:t=q:w=1.2:g=-2.4,equalizer=f=2600:t=q:w=1.1:g=3.0,equalizer=f=5600:t=q:w=1.2:g=2.2', label='Sohel (friend, dry, bright)'),
    'manager':dict(pitch=0.905, formant=0.95, eq='equalizer=f=180:t=q:w=1.0:g=1.0,equalizer=f=1800:t=q:w=1.0:g=2.2,acompressor=threshold=0.06:ratio=4:attack=4:release=120', label='manager (shouts, far away)'),
    'read':   dict(pitch=0.855, formant=0.92, eq='highpass=f=320,equalizer=f=900:t=q:w=1.0:g=3.0,equalizer=f=2400:t=q:w=1.2:g=-3.0,lowpass=f=4800', label='a typed message being read (thin, machine-ish)'),
}
MSG_SPEAKERS = {'মেসেজ', 'রাফির মেসেজ', 'আনোয়ারের মেসেজ', 'মায়ের মেসেজ'}
NAME = {'আনোয়ার': 'anwar', 'রাফি': 'rafi', 'মা': 'maa', 'নাঈম': 'naim', 'সোহেল': 'sohel', 'ম্যানেজার': 'manager'}

def nfc(s):
    return re.sub(r'[\s\\]', '', s or '').replace('\u09af\u09bc', '\u09df')

def who_of(speaker):
    s = nfc(speaker)
    for k, v in NAME.items():
        if nfc(k) == s:
            return v
    if s and s in {nfc(m) for m in MSG_SPEAKERS}:
        return 'read'
    return ''

# shots where the two speakers are on the phone (diegetic device sound)
PHONE_SHOTS = set()
for a, b in [('01.05', '01.15'), ('04.02', '04.17'), ('05.02', '05.16'), ('08.11', '08.14')]:
    sa, sb = [int(v) for v in a.split('.')], [int(v) for v in b.split('.')]
    for sc in range(sa[0], sb[0] + 1):
        lo = sa[1] if sc == sa[0] else 1
        hi = sb[1] if sc == sb[0] else 99
        for i in range(lo, hi + 1):
            PHONE_SHOTS.add(f'{sc:02d}.{i:02d}')
# manager shouts come from across the room -> distance, not phone
PHONE_SHOTS -= {'01.12', '01.17'}

PHONE_CHAIN = 'highpass=f=320,lowpass=f=3500,equalizer=f=1700:t=q:w=1.1:g=2.5,equalizer=f=380:t=q:w=1.2:g=-2.0,aecho=0.7:0.28:11:0.06'

# ───────────────────────────── 1. re-measure the lines ─────────────────────────────
def measure_lines(tl):
    """Snap every line to the real voiced chunk of the recording (and keep the order)."""
    x, sr = read_wav('public/audio.wav')
    hop = int(sr * 0.005)
    n = len(x) // hop
    e = np.sqrt((x[:n * hop].reshape(n, hop) ** 2).mean(1))
    thr = 0.008
    voiced = e > thr
    # close tiny holes so a word is not split by 20 ms of silence
    v = voiced.copy()
    i = 0
    while i < len(v):
        if not v[i]:
            j = i
            while j < len(v) and not v[j]:
                j += 1
            if j - i <= 9 and i > 0 and j < len(v):
                v[i:j] = True
            i = j
        else:
            i += 1
    runs = np.diff(np.concatenate(([0], v.astype(np.int8), [0])))
    starts = np.where(runs == 1)[0] * hop / sr
    ends = np.where(runs == -1)[0] * hop / sr
    lines = [(s['id'], i, l['start'], l['end']) for s in tl['shots'] for i, l in enumerate(s['lines'])]
    lines.sort(key=lambda r: (r[2], r[0]))
    out = {}
    for sid, i, a0, b0 in lines:
        # only the voiced runs that live INSIDE this line's own span (never steal the
        # neighbour's tail - that is what made one character "say" another one's words)
        idx = [k for k in range(len(starts)) if ends[k] > a0 + 0.06 and starts[k] < b0 - 0.06]
        if not idx:
            out[(sid, i)] = (a0, b0)
            continue
        ga, gb = starts[idx[0]], ends[idx[-1]]
        out[(sid, i)] = (max(ga, a0 - 0.10), min(gb, b0 + 0.10))
    # no line may overlap the next one (apply on the updated values)
    order = sorted(out.keys(), key=lambda k: out[k][0])
    for k in range(len(order) - 1):
        k1, k2 = order[k], order[k + 1]
        a1, b1 = out[k1]
        a2, b2 = out[k2]
        if b1 > a2 - 0.02:
            mid = (a2 + b1) / 2
            out[k1] = (a1, max(a1 + 0.05, mid - 0.01))
            out[k2] = (min(b2 - 0.05, mid + 0.01), b2)
    for s in tl['shots']:
        for i, l in enumerate(s['lines']):
            a, b = out.get((s['id'], i), (l['start'], l['end']))
            l['start'] = round(a, 3)
            l['end'] = round(b, 3)
    return x, sr, starts, ends, e, hop

def recut_shots(tl):
    """Re-cut the shot boundaries so that (a) a shot always contains its own lines,
    (b) there is real pre-roll (we see the speaker's face before the first syllable),
    (c) nothing ever cuts in the middle of a word."""
    shots = tl['shots']
    audio_end = max(l['end'] for s in shots for l in s['lines'])
    MIN_PRE = 0.30          # seconds of face before the line
    MIN_SHOT = 0.55
    for i, s in enumerate(shots):
        if not s['lines']:
            s['_first'] = None
            s['_last'] = None
            continue
        s['_first'] = s['lines'][0]['start']
        s['_last'] = s['lines'][-1]['end']
    starts = [0.0] * len(shots)
    for i in range(1, len(shots)):
        prev, cur = shots[i - 1], shots[i]
        if cur['_first'] is None:
            starts[i] = (prev['_last'] or starts[i - 1]) + 0.35
            continue
        if prev['_last'] is None:
            starts[i] = starts[i - 1] + MIN_SHOT
            continue
        gap = cur['_first'] - prev['_last']
        cut = prev['_last'] + gap * 0.5
        # keep a real pre-roll and protect the previous shot's own line
        cut = min(cut, cur['_first'] - min(MIN_PRE, max(0.10, gap * 0.5)))
        cut = max(cut, prev['_last'] + 0.10)
        cut = max(cut, starts[i - 1] + MIN_SHOT)
        starts[i] = cut
    end_total = max(shots[-1]['_first'] + 0.2 if shots[-1]['_first'] else 0, audio_end + 0.25) + 3.6
    for i, s in enumerate(shots):
        a = starts[i]
        b = starts[i + 1] if i + 1 < len(shots) else end_total
        f0 = int(round(a * FPS))
        f1 = int(round(b * FPS))
        if f1 - f0 < 4:
            f1 = f0 + 4
        s['from'] = f0
        s['dur'] = f1 - f0
        s.pop('_first'); s.pop('_last')
    # keep the timeline gapless / monotonic
    for i, s in enumerate(shots):
        if i + 1 < len(shots):
            s['dur'] = shots[i + 1]['from'] - s['from']
    tl['total'] = shots[-1]['from'] + shots[-1]['dur']
    return tl


# ───────────────────────────── 2. one line = one voice ─────────────────────────────
SRC = None      # the narration, as float samples (ffmpeg's seek is unreliable on this file)
SRC_SR = 24000

def cut(t0, t1):
    a = int(round(t0 * SRC_SR)); b = int(round(t1 * SRC_SR))
    a = max(0, min(a, len(SRC))); b = max(a + 1, min(b, len(SRC)))
    return SRC[a:b].copy()

def render_line(src, t0, t1, who, phone, idx):
    """cut the line, apply that character's voice, return a float array of exactly t1-t0."""
    dur = t1 - t0
    raw = os.path.join(TMP, f'l{idx}.wav')
    out = os.path.join(TMP, f'p{idx}.wav')
    x = cut(t0, t1)
    if len(x) < 240:
        return np.zeros(int(round(dur * SR)))
    write_wav(raw, x, SRC_SR)
    v = VOICE[who]
    chain = ['highpass=f=70', 'lowpass=f=11500',
             f'rubberband=pitch={v["pitch"]}:formant={v.get("formant", 1.0)}:pitchq=quality', v['eq']]
    if phone:
        chain.append(PHONE_CHAIN)
    # a shout from across the kitchen = a bit of room
    if who == 'manager':
        chain.append('aecho=0.6:0.35:38:0.12')
    # level: every character the same loudness, no line louder than the rest
    rms = float(np.sqrt((x ** 2).mean())) + 1e-9
    target = 0.085
    gain = float(np.clip(target / rms, 0.35, 3.2))
    chain.append(f'volume={gain:.3f}')
    sh(['ffmpeg', '-hide_banner', '-loglevel', 'error', '-y', '-i', raw,
        '-af', ','.join(chain), '-ac', '1', '-ar', str(SR), out])
    y, _ = read_wav(out)
    # pad/trim to the exact slot so the picture timing never drifts
    n = int(round(dur * SR))
    if len(y) < n:
        y = np.pad(y, (0, n - len(y)))
    else:
        y = y[:n]
    # 8 ms de-click at both ends
    d = int(0.008 * SR)
    if len(y) > 2 * d:
        y[:d] *= np.linspace(0, 1, d)
        y[-d:] *= np.linspace(1, 0, d)
    return y

# ───────────────────────────── 3. SFX library (all procedural) ─────────────────────────────
rng = np.random.default_rng(7)
def ff(x, lo, hi):
    """band-limited noise. Long buffers are filtered in pieces (with overlap) so a scene-length
    bed never asks this 2 GB box for a 20 MB float64 FFT plus its temporaries."""
    if len(x) <= LMAX:
        X = np.fft.rfft(x); f = np.fft.rfftfreq(len(x), 1 / SR); m = np.ones_like(f)
        if lo:
            m *= 1 / (1 + (lo / np.maximum(f, 1e-3)) ** 4)
        if hi:
            m *= 1 / (1 + (f / hi) ** 4)
        return np.fft.irfft(X * m, len(x))
    out = np.zeros(len(x))
    step, ov = LMAX // 2, 4096
    win = np.hanning(2 * ov)
    for a in range(0, len(x), step):
        b = min(len(x), a + LMAX)
        y = ff(x[a:b], lo, hi)
        if a > 0:
            y[:ov] *= win[:ov]
            out[a:a + ov] = out[a:a + ov] * win[:ov] + y[:ov]
            out[a + ov:b] = y[ov:]
        else:
            out[a:b] = y
    return out
def nz(n, lo=0, hi=0):
    return ff(rng.standard_normal(n), lo, hi)
def tt(d):
    return np.arange(int(d * SR)) / SR
def ad(n, a=0.005, d=0.2):
    t = np.arange(n) / SR
    return np.minimum(1, t / a) * np.exp(-t / d)
def tone(f, d, dec=0.15, a=0.004):
    t = tt(d); return np.sin(2 * np.pi * f * t) * ad(len(t), a, dec)
def click(lo=1500, hi=7000, d=0.012):
    n = int(d * SR); return nz(n, lo, hi) * np.hanning(n) * 4

def s_water(d=3.0):
    """running tap + splashes on plates"""
    n = int(d * SR); t = np.arange(n) / SR
    body = nz(n, 900, 6500) * (0.35 + 0.18 * np.sin(2 * np.pi * 0.7 * t) + 0.12 * np.sin(2 * np.pi * 2.3 * t))
    bub = np.zeros(n)
    for _ in range(int(d * 7)):
        s = rng.integers(0, max(1, n - 900)); f = rng.uniform(700, 1500)
        b = np.sin(2 * np.pi * f * np.arange(700) / SR) * ad(700, 0.002, 0.03) * rng.uniform(0.2, 0.6)
        bub[s:s + 700] += b[:len(bub[s:s + 700])]
    env = np.minimum(1, np.minimum(t / 0.5, (d - t) / 0.5))
    return (body * 0.7 + bub) * env
def s_plate():
    return np.concatenate([s_clink(rng.uniform(2600, 4200), .28), np.zeros(int(.05 * SR))])
def s_clink(base=3200, d=.32):
    t = tt(d); f = base * rng.uniform(.92, 1.12)
    return (np.sin(2 * np.pi * f * t) + .55 * np.sin(2 * np.pi * f * 1.51 * t) + .35 * np.sin(2 * np.pi * f * 2.13 * t)) * ad(len(t), .001, d / 5) * .5
def s_clatter():
    o = np.zeros(int(.9 * SR))
    for off, b, a in [(0, 2400, 1), (.09, 3300, .65), (.19, 4200, .5), (.31, 2900, .38)]:
        c = s_clink(b, .3) * a; s = int(off * SR); o[s:s + len(c)] += c
    th = tone(90, .16, .08) * .6; o[:len(th)] += th
    return o
def s_buzz(d=1.0):
    t = tt(d); g = ((t % 0.45) < 0.3).astype(float)
    return np.sin(2 * np.pi * 138 * t) * (0.6 + 0.4 * np.sin(2 * np.pi * 29 * t)) * g * .7
def s_ring(d=None):
    d = 1.6
    o = np.zeros(int(d * SR))
    k = 0
    while k * 0.55 + 0.35 < d:
        for j, f in enumerate((880, 1100, 880, 1100)):
            st = int((k * 0.55 + j * 0.13) * SR); n = tone(f, .22, .05) * .45
            e = min(len(o), st + len(n))
            if st < len(o):
                o[st:e] += n[:e - st]
        k += 1
    return o
def s_ping():
    return .45 * tone(1175, .45, .10) + .35 * tone(1568, .45, .14)
def s_pickup():
    return .4 * tone(700, .07, .025)
def s_tap():
    return click(2500, 7500, .01) * .5
def s_swipe():
    n = int(.2 * SR); return nz(n, 800, 5000) * np.hanning(n) * 1.2
def s_sent():
    n = int(.32 * SR); x = nz(n, 1800, 7000) * np.hanning(n)
    y = x.copy(); t = tone(1500, .3, .06)[:n]; y[:len(t)] += .22 * t
    return y
def s_shutter():
    return np.concatenate([click(2000, 9000), np.zeros(int(.05 * SR)), click(1800, 8000) * .8])
def s_paper(d=.7):
    n = int(d * SR); m = np.clip(0.35 + 0.75 * nz(n, 0, 28) / (np.std(nz(n, 0, 28)) + 1e-6), 0, 1.5)
    return nz(n, 1800, 8000) * np.hanning(n) * m * 1.6
def s_cloth(d=.8):
    n = int(d * SR); m = np.clip(0.5 + nz(n, 0, 14) * 5, 0, 1.4)
    return nz(n, 250, 1900) * np.hanning(n) * m * 2.0
def s_steps(k=4):
    o = np.zeros(int((k * .48 + .25) * SR))
    for i in range(k):
        n = int(.1 * SR); x = nz(n, 0, 380) * ad(n, .003, .035) * 7
        s = int(i * .48 * SR); o[s:s + n] += x
    return o
def s_door():
    n = int(.9 * SR); c = nz(n, 150, 1200) * np.linspace(0.2, 1, n) ** 2
    th = tone(75, .25, .1) * .7; o = c * .35; o[:len(th)] += th
    return o
def s_car(d=3.2):
    n = int(d * SR); t = np.arange(n) / SR
    env = np.exp(-((t - d * .5) / (d * .24)) ** 2)
    return (nz(n, 60, 520) * 3.5 + np.sin(2 * np.pi * 68 * t) * .5) * env
def s_bird(d=2.4, dens=.7):
    o = np.zeros(int(d * SR)); t = 0
    while t < d - .3:
        for _ in range(rng.integers(2, 5)):
            n = int(rng.uniform(.06, .13) * SR); f0 = rng.uniform(2800, 5000)
            f = f0 * (1 + rng.uniform(-.22, .3) * np.arange(n) / n)
            c = np.sin(2 * np.pi * np.cumsum(f) / SR) * np.hanning(n)
            s = int(t * SR)
            if s + n < len(o):
                o[s:s + n] += c * rng.uniform(.4, .9)
            t += rng.uniform(.1, .2)
        t += rng.uniform(1.2, 3.6) / dens
    return o
def s_heart():
    o = np.zeros(int(.75 * SR)); a = tone(56, .2, .1); b = tone(48, .2, .1) * .8
    o[:len(a)] += a; s = int(.26 * SR); o[s:s + len(b)] += b
    return o * 1.1
def s_tea():
    n = int(1.2 * SR); t = np.arange(n) / SR
    pour = nz(n, 400, 2500) * (0.5 + 0.5 * np.sin(2 * np.pi * 3.5 * t)) * np.linspace(1, 0.2, n)
    y = pour * .6; c = s_clink(3000, .3) * .5; y[:len(c)] += c
    return y
def s_steam():
    n = int(2.2 * SR); return nz(n, 2500, 9000) * (0.4 + 0.6 * np.abs(np.sin(2 * np.pi * .4 * np.arange(n) / SR))) * .35
def s_chair():
    n = int(.5 * SR); y = nz(n, 200, 1600) * np.hanning(n) * 1.4
    t = tone(120, .16, .06); y[:len(t)] += t * .4
    return y
def s_click_type():
    return click(2500, 7000, .008) * .5

# ambience beds (loopable)
L = 12 * SR
LMAX = 400000          # biggest array the FFT helpers are allowed to build (~3 MB float64)
def amb(kind):
    if kind == 'kitchen':
        a = nz(L, 0, 700) * .8 + nz(L, 1800, 7500) * (.30 + .10 * np.sin(2 * np.pi * np.arange(L) / SR / 6))
    elif kind == 'street':
        a = nz(L, 0, 450) + .3 * nz(L, 200, 1200) * (0.5 + 0.5 * np.sin(2 * np.pi * np.arange(L) / SR / 5))
    elif kind == 'morning':
        a = nz(L, 0, 600) + nz(L, 600, 2200) * (.18 + .08 * np.sin(2 * np.pi * np.arange(L) / SR / 4))
    elif kind == 'tea':
        a = nz(L, 250, 1600) * (.5 + .3 * np.abs(np.sin(2 * np.pi * 2.5 * np.arange(L) / SR))) + nz(L, 0, 300) * .6
    elif kind == 'night':
        a = nz(L, 0, 300) * 1.0 + nz(L, 3000, 6000) * .05 * (0.5 + 0.5 * np.sin(2 * np.pi * np.arange(L) / SR / 3))
    elif kind == 'village':
        a = nz(L, 0, 500) + nz(L, 2000, 5000) * .06 * (0.5 + 0.5 * np.sin(2 * np.pi * np.arange(L) / SR / 7))
    else:  # room
        a = nz(L, 0, 900) * (.7 + .3 * np.sin(2 * np.pi * 2 * np.arange(L) / SR))
    a = a / (np.sqrt((a ** 2).mean()) + 1e-9)
    return a

# ───────────────────────────── 4. build ─────────────────────────────
def main():
    global SRC, SRC_SR
    tl = json.load(open('src/data/timeline.json'))
    total = int(round(tl['total'] / FPS * SR))
    x, sr, starts, ends, e, hop = measure_lines(tl)
    SRC, SRC_SR = x, sr
    json.dump(tl, open('src/data/timeline.json', 'w'), ensure_ascii=False)

    tl = recut_shots(tl)
    json.dump(tl, open('src/data/timeline.json', 'w'), ensure_ascii=False)
    total = int(round(tl['total'] / FPS * SR))
    voice = np.zeros(total + SR * 4, dtype=np.float32)
    report = []
    idx = 0
    for s in tl['shots']:
        for l in s['lines']:
            who = who_of(s['speaker'])
            phone = (s['id'] in PHONE_SHOTS) and who in ('anwar', 'rafi', 'maa')
            y = render_line('public/audio.wav', l['start'], l['end'], who, phone, idx)
            a = int(round(l['start'] * SR))
            voice[a:a + len(y)] += y
            report.append(dict(shot=s['id'], who=who, phone=phone, start=l['start'], end=l['end'],
                               f0_in=round(f0_med(x[int(l['start'] * sr):int(l['end'] * sr)]), 1),
                               f0_out=round(f0_med(y), 1)))
            idx += 1
    voice = voice[:total]

    # tiny room tone so silence is never digital-black
    floor = nz(total, 0, 300) * 0.0012

    # ── SFX + ambience from the storyboard ──
    # single precision throughout: the mix is 64 MB per stem and this box has ~2 GB
    sfx = np.zeros(total + SR * 6, dtype=np.float32)
    amb_track = np.zeros(total, dtype=np.float32)
    def add(t, sig, g):
        s = int(t * SR)
        if s < 0 or s >= total:
            return
        pk = np.max(np.abs(sig)) + 1e-9
        n = min(len(sig), len(sfx) - s)
        sfx[s:s + n] += sig[:n] / pk * g
    def bed(a, b, kind, gain=0.006):
        s, e2 = int(a * SR), min(total, int(b * SR))
        if e2 <= s:
            return
        n = e2 - s
        # lay a looped bed into its slot piece by piece (a 3-minute bed is 17 MB; tiling it
        # into fresh arrays is what used to OOM this 2 GB box)
        unit = amb(kind).astype(np.float32)
        unit /= float(np.sqrt((unit ** 2).mean()) + 1e-9)
        unit *= np.float32(gain)
        fi = int(1.2 * SR)
        fo = min(fi, max(1, n // 2))
        for at in range(0, n, L):
            k = min(L, n - at)
            seg = unit[:k]
            if at < fo:                       # fade in
                w = np.linspace(at / fo, (at + k) / fo, k).astype(np.float32)
                seg = seg * np.clip(w, 0, 1)
            if at + k > n - fo:               # fade out
                w = np.linspace((n - fo - at) / fo, (n - at) / fo, k).astype(np.float32)
                seg = seg * np.clip(w, 0, 1)
            amb_track[s + at:s + at + k] += seg

    S = {s['id']: s for s in tl['shots']}
    T = lambda sid, off=0.0: S[sid]['from'] / FPS + off
    D = lambda sid: S[sid]['dur'] / FPS

    # ambience per location
    bed(T('01.01'), T('01.02'), 'street', 0.007)
    bed(T('01.02'), T('01.18') + D('01.18'), 'kitchen', 0.0065)
    bed(T('02.01'), T('02.19') + D('02.19'), 'morning', 0.006)
    bed(T('03.01'), T('03.15') + D('03.15'), 'tea', 0.0075)
    bed(T('04.01'), T('04.17') + D('04.17'), 'night', 0.0055)
    bed(T('05.01'), T('05.17') + D('05.17'), 'room', 0.005)
    bed(T('06.01'), T('06.11') + D('06.11'), 'village', 0.006)
    bed(T('07.01'), T('07.12') + D('07.12'), 'kitchen', 0.0065)
    bed(T('08.01'), tl['total'] / FPS, 'night', 0.006)

    # kitchen: running water + plates all the way through the washing shots
    for a, b in [('01.02', '01.18'), ('04.10', '04.10'), ('05.05', '05.05'), ('07.01', '07.08'), ('08.16', '08.18')]:
        t = T(a) + 0.4
        while t < T(b) + D(b) - 0.5:
            add(t, s_water(min(3.4, T(b) + D(b) - t)), 0.05)
            t += 3.2
    for sid in ['01.02', '01.08', '01.18', '04.10', '05.05', '07.02', '07.06', '07.08', '08.16', '08.18']:
        for k in range(3):
            add(T(sid, 0.5 + k * 1.7), s_plate(), 0.045)
    for sid in ['01.12', '01.17', '07.03', '08.16']:
        add(T(sid, 0.2), s_clatter(), 0.05)

    # phone business
    add(T('01.03', 0.4), s_buzz(1.1), 0.06)
    add(T('01.04', 0.05), s_ring(), 0.05)
    add(T('01.05', 0.02), s_pickup(), 0.05)
    add(T('01.13', 0.1), s_tap(), 0.05)
    add(T('02.04', 0.3), s_tap(), 0.045)
    add(T('02.05', 0.4), s_swipe(), 0.05)
    add(T('02.05', 2.0), s_swipe(), 0.045)
    add(T('02.06', 0.05), s_shutter(), 0.055)
    add(T('03.07', 0.5), s_buzz(0.8), 0.05)
    add(T('03.08', 0.15), s_ping(), 0.05)
    add(T('03.08', 3.0), s_click_type(), 0.03)
    add(T('04.01', 1.1), s_ring(), 0.045)
    add(T('04.02', 0.02), s_pickup(), 0.05)
    add(T('05.01', 0.6), s_tap(), 0.045)
    add(T('05.01', D('05.01') - 0.7), s_pickup(), 0.05)
    add(T('05.17', D('05.17') - 0.4), s_pickup(), 0.04)
    add(T('07.03', 0.9), s_ping(), 0.05)
    add(T('07.06', D('07.06') * 0.5), s_shutter(), 0.055)
    add(T('07.09', 1.1), s_sent(), 0.045)
    add(T('07.10', 0.2), s_ping(), 0.04)
    add(T('07.11', 0.3), s_ping(), 0.04)
    add(T('08.03', D('08.03') * 0.45), s_ping(), 0.05)
    add(T('08.14', D('08.14') - 0.15), s_pickup(), 0.04)

    # physical business
    add(T('01.01', 0.15), s_car(), 0.05)
    add(T('08.02', 0.4), s_car(4.0), 0.045)
    add(T('04.01', 0.0), s_door(), 0.05)
    add(T('04.01', 0.55), s_steps(3), 0.04)
    add(T('06.03', 0.05), s_door(), 0.045)
    add(T('06.03', 0.5), s_steps(4), 0.04)
    add(T('03.10', 0.15), s_paper(1.0), 0.045)
    add(T('05.11', 0.2), s_paper(0.6), 0.03)
    add(T('06.08', 0.25), s_cloth(1.0), 0.04)
    add(T('06.08', 2.1), s_paper(0.5), 0.035)
    add(T('08.04', 0.3), s_paper(0.5), 0.03)
    add(T('08.16', 0.9), s_cloth(0.6), 0.035)
    add(T('08.16', 1.1), s_chair(), 0.04)
    add(T('06.11', 0.6), s_cloth(0.4), 0.02)
    add(T('03.01', 0.6), s_tea(), 0.045)
    add(T('03.05', 0.3), s_tea(), 0.04)
    add(T('03.11', 0.4), s_tea(), 0.03)
    add(T('01.02', 0.2), s_steam(), 0.03)
    add(T('07.02', 0.4), s_steam(), 0.028)
    # birds / village air
    for sid in ['02.01', '02.02', '02.19']:
        add(T(sid, 0.8), s_bird(3.2, .5), 0.03)
    for sid in ['06.01', '06.02', '06.11']:
        add(T(sid, 0.6), s_bird(3.0, .5), 0.032)
    for sid in ['05.01', '08.01']:
        add(T(sid, 0.7), s_bird(2.4, .3), 0.02)
    # emotional beats (very soft)
    add(T('01.16', 0.3), s_heart(), 0.035)
    add(T('05.14', 0.2), s_heart(), 0.032)
    add(T('04.15', 0.5), s_heart(), 0.025)

    sfx = sfx[:total]
    print(f'  [mix] voice/sfx/amb float32  {voice.nbytes/1e6:.0f}MB each', flush=True)
    # ── duck everything under the voice ──
    hop2 = int(.01 * SR)
    nf = total // hop2
    venv = np.sqrt((voice[:nf * hop2].reshape(nf, hop2).astype(np.float32) ** 2).mean(1))
    venv = np.convolve(venv, np.ones(9) / 9, 'same')
    DUCK = 0.94      # music/FX drop almost out while somebody is speaking
    duck = 1 - DUCK * np.clip(venv / 0.030, 0, 1)
    duck = np.interp(np.arange(total), np.arange(nf) * hop2 + hop2 / 2, duck)
    # ── gain staging, measured: the voice has to sit ON TOP, not under the effects ──
    gap = venv < 0.008
    bed_lvl = float(np.sqrt((amb_track ** 2).mean()))
    sfx_lvl = float(np.sqrt((sfx ** 2).mean()))
    v_lvl = float(np.sqrt((venv ** 2).mean()) + 1e-9)
    # speech band should be ~20 dB above the whole bed; in the gaps the bed may come up
    sfx *= np.float32(min(1.0, (v_lvl * 0.09) / (sfx_lvl + 1e-9)))
    amb_track *= np.float32(min(1.0, (v_lvl * 0.075) / (bed_lvl + 1e-9)))
    mix = voice + (amb_track * duck) + (sfx * duck) + floor
    del amb_track, sfx, duck
    # ── the score: composed in tools/build_music.py, ducked harder than the FX ──
    # streamed in chunks and added in place: this box has ~2 GB and the mix alone is 64 MB
    if os.path.exists('public/music.wav'):
        mduck = (1 - 0.88 * np.clip(venv / 0.030, 0, 1)).astype(np.float32)
        mduck = np.interp(np.arange(total, dtype=np.float32),
                          (np.arange(len(mduck)) * hop2 + hop2 / 2).astype(np.float32), mduck).astype(np.float32)
        with wave.open('public/music.wav', 'rb') as mw:
            sr_m = mw.getframerate()
            ch = 5 * sr_m
            at = 0
            while True:
                raw = mw.readframes(ch)
                if not raw or at >= total:
                    break
                blk = np.frombuffer(raw, dtype=np.int16).astype(np.float32) / 32768.
                if sr_m != SR:
                    k = sr_m / SR
                    blk = np.interp(np.arange(int(len(blk) / k)) * k,
                                    np.arange(len(blk)), blk).astype(np.float32)
                n = min(len(blk), total - at)
                blk = blk[:n]
                blk *= 0.115 * mduck[at:at + n]     # it is felt, not heard
                mix[at:at + n] += blk
                at += n
        del mduck
    # gentle bus compression + soft ceiling (in place: no float64 copies on a 2 GB box)
    mix = np.asarray(mix, dtype=np.float32)
    # ── final loudness: normalise ON THE SPEECH, not on the peak ──
    sp_bin = venv > 0.02
    if np.any(sp_bin):
        # venv is at 10 ms resolution; expand to samples
        sp_s = np.repeat(sp_bin, hop2)
        sp_s = np.pad(sp_s, (0, max(0, total - len(sp_s))))[:total]
        cur = float(np.sqrt((mix[sp_s] ** 2).mean()) + 1e-9)
        want = 0.095                      # ≈ −20 dBFS on dialogue: audible on a phone speaker
        print(f'  [mix] speech rms {cur:.4f} -> gain x{g if (g:=float(np.clip(want/cur,0.5,6.0))) else 0:.2f}')
        g = float(np.clip(want / cur, 0.5, 6.0))
        mix *= np.float32(g)
        del sp_s
    # soft knee only near full scale — anything more flattens the narration
    a = np.abs(mix)
    over = a > 0.72
    if np.any(over):
        mix[over] = np.sign(mix[over]) * (0.72 + 0.26 * np.tanh((a[over] - 0.72) / 0.26))
    del a, over
    peak = float(np.abs(mix).max())
    if peak > 0.95:
        mix *= 0.95 / peak
    write_wav('public/final_audio.wav', mix)
    write_wav('public/voice.wav', voice + floor)

    # ── lip-sync envelope from the VOICE stem, gated to speech frames ──
    # (measuring the finished mix let the score/ambience open mouths in silence)
    win = int(SR / FPS)
    n = tl['total']
    rms = np.zeros(n); cen = np.zeros(n)
    for f in range(n):
        c = int((f + 0.5) * SR / FPS)
        seg = voice[max(0, c - win):c + win]
        if len(seg) < 64:
            continue
        rms[f] = np.sqrt((seg ** 2).mean())
        sp = np.abs(np.fft.rfft(seg * np.hanning(len(seg))))
        fr = np.fft.rfftfreq(len(seg), 1 / SR)
        cen[f] = (sp * fr).sum() / (sp.sum() + 1e-9)
    sp_frames = np.zeros(n, bool)
    for s in tl['shots']:
        for l in s['lines']:
            sp_frames[int(l['start'] * FPS):int(l['end'] * FPS) + 1] = True
    # per-line normalisation so a quiet line still visibly opens the mouth
    g = np.full(n, max(np.percentile(rms[sp_frames], 90), 0.02))
    # gate: no speech in this shot -> no mouth motion, however loud the score is
    gate = np.zeros(n, bool)
    for s in tl['shots']:
        if s.get('lines'):
            gate[max(0, int(s['from']) - 2):min(n, int(s['from'] + s['dur']) + 2)] = True
    rms = np.where(gate, rms, 0.0)
    for s in tl['shots']:
        for l in s['lines']:
            a, b = int(l['start'] * FPS) - 2, int(l['end'] * FPS) + 3
            a, b = max(0, a), min(n, b)
            if b - a >= 4:
                g[a:b] = max(np.percentile(rms[a:b], 88), 0.02)
    o = np.clip((rms - 0.004) / (g - 0.004), 0, 1) ** 0.75
    # every spoken frame opens the mouth at least a little (a mumble still moves lips)
    for s in tl['shots']:
        for l in s['lines']:
            a, b = max(0, int(l['start'] * FPS)), min(n, int(l['end'] * FPS) + 1)
            if b - a >= 3 and o[a:b].max() < 0.22:
                o[a:b] = np.maximum(o[a:b], 0.22)
    o = np.convolve(o, [0.3, 0.4, 0.3], 'same')
    # the mouth follows the *voice*, so the envelope is zero wherever nobody is talking
    # (ambience, water, plates would otherwise put life into a still mouth)
    gate = np.zeros(n)
    for s2 in tl['shots']:
        for l in s2['lines']:
            gate[max(0, int(l['start'] * FPS) - 1):int(l['end'] * FPS) + 2] = 1
    gate = np.convolve(gate, [0.4, 0.6, 1.0, 0.6, 0.4], 'same')
    gate = np.clip(gate, 0, 1)
    o = o * gate
    # and hard-zero anything further than 2 frames from a spoken syllable, so the
    # gate's own smoothing tail can never leave a mouth working in dead air
    hard = np.zeros(n)
    for f in np.flatnonzero(sp_frames):
        hard[max(0, f - 2):min(n, f + 3)] = 1
    o = o * hard
    wv = np.clip((cen - 600) / (2400 - 600), 0, 1)
    wv = np.convolve(wv, [0.3, 0.4, 0.3], 'same')
    env = [[int(round(a * 100)), int(round(b * 100))] for a, b in zip(o, wv)]
    json.dump(env, open('src/data/envelope.json', 'w'))

    # ── speaker track: who is talking, at frame resolution ──
    speech = []
    for s in tl['shots']:
        who = who_of(s['speaker'])
        for l in s['lines']:
            speech.append({'a': int(round(l['start'] * FPS)), 'b': int(round(l['end'] * FPS)), 'who': who or ''})
    speech.sort(key=lambda r: r['a'])
    json.dump(speech, open('src/data/speech.json', 'w'))

    json.dump(report, open('tools/voice_report.json', 'w'), ensure_ascii=False, indent=1)
    print(f'wrote final_audio.wav  {len(mix)/SR:.2f}s   lines={len(report)}')
    for who in ['', 'anwar', 'rafi', 'maa', 'naim', 'sohel', 'manager', 'read']:
        r = [d for d in report if d['who'] == who and d['f0_out']]
        if r:
            print(f"  {who or 'narrator':9s} n={len(r):3d} f0 {np.mean([d['f0_in'] for d in r]):6.1f} -> {np.mean([d['f0_out'] for d in r]):6.1f}")
    shutil.rmtree(TMP, ignore_errors=True)

if __name__ == '__main__':
    main()
