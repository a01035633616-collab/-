"""Original score for #10, synthesized here (no third-party audio, free for commercial use).

Luxury deep house, 122 BPM, F minor: Fm9 - Dbmaj7 - Bbm9 - C7sus.
 - hook: filtered chords + sub drop, kick enters at S2
 - groove: soft four-on-the-floor kick, off-beat open hat, shaker 16ths, clap on 2/4,
   round sub bass, warm electric-piano chords (sidechained), bell pluck arpeggio
 - riser + impact into the 142.8만 climax, filter-down break at the 5년 전 twist, full groove to the end
Writes out/bgm.wav (48 kHz stereo).
"""
import json, os, re, wave
import numpy as np

HERE = os.path.dirname(os.path.abspath(__file__))
SR = 48000
TL = json.loads(re.search(r"window\.TL = (.*);", open(os.path.join(HERE, "timeline.js")).read(), re.S).group(1))
DUR = TL["duration"]
cue = {l["id"]: l["start"] for l in TL["lines"]}
S2, CLX, BRK, S6, S7 = cue["n2a"], cue["n4b"], cue["n5a"], cue["n6a"], cue["n7a"]
N = int(SR * (DUR + .1))
L = np.zeros(N); R = np.zeros(N)
rng = np.random.default_rng(10)
BPM = 122; B = 60 / BPM
hz = lambda m: 440 * 2 ** ((m - 69) / 12)
tt = lambda d: np.arange(int(d * SR)) / SR

def put(sig, at, gain=1.0, pan=0.0):
    i = int(at * SR)
    if i >= N or at < 0: return
    sig = sig[: N - i] * gain
    L[i:i + len(sig)] += sig * np.sqrt((1 - pan) / 2); R[i:i + len(sig)] += sig * np.sqrt((1 + pan) / 2)

def lp(x, a):   # one-pole low-pass, a in (0,1]
    y = np.empty_like(x); s = 0.0
    for i in range(len(x)): s += a * (x[i] - s); y[i] = s
    return y

def kick():
    t = tt(.45); f = 48 + 110 * np.exp(-t * 32)
    return np.sin(2 * np.pi * np.cumsum(f) / SR) * np.exp(-t * 7) + .3 * np.sin(2 * np.pi * np.cumsum(f) / SR * 2) * np.exp(-t * 30)
def hat(d=.05, open_=False):
    n = rng.standard_normal(int((.22 if open_ else d) * SR)); n = n - lp(n, .5)
    return n * np.exp(-np.arange(len(n)) / SR * (14 if open_ else 70))
def clap():
    n = rng.standard_normal(int(.25 * SR)); n = n - lp(n, .25); e = np.zeros(len(n))
    for k in range(3): e[int(k * .011 * SR):] += np.exp(-np.arange(len(n) - int(k * .011 * SR)) / SR * (60 if k < 2 else 16))
    return n * e * .5
def epiano(m, d):
    t = tt(d); f = hz(m)
    mod = np.sin(2 * np.pi * f * 1 * t) * 1.2 * np.exp(-t * 3)
    s = np.sin(2 * np.pi * f * t + mod) * np.exp(-t * 1.1) + .25 * np.sin(2 * np.pi * f * 2 * t) * np.exp(-t * 4)
    a = np.minimum(1, t / .006); r = np.minimum(1, (d - t) / .08)
    return s * a * r
def bass(m, d):
    t = tt(d); f = hz(m)
    s = np.sin(2 * np.pi * f * t) + .25 * np.sin(2 * np.pi * f * 2 * t) * np.exp(-t * 6)
    return s * np.minimum(1, t / .01) * np.minimum(1, (d - t) / .05)
def bell(m):
    t = tt(1.2); f = hz(m)
    return (np.sin(2 * np.pi * f * t + 2 * np.sin(2 * np.pi * f * 3.5 * t) * np.exp(-t * 6)) * np.exp(-t * 3.5))

CH = [[53, 56, 60, 63, 67], [49, 53, 56, 60, 63], [46, 49, 53, 56, 60], [48, 53, 55, 58, 64]]   # Fm9 Dbmaj7 Bbm9 C7sus
BASS = [41, 37, 34, 36]
ARP = [[72, 75, 79, 80], [68, 72, 75, 77], [65, 68, 72, 73], [67, 70, 72, 76]]
bar = 4 * B
nbars = int(DUR / bar) + 2
drums_on = lambda t: S2 - .05 <= t and not (BRK - .1 <= t < cue["n5b"] - .05)

for b in range(nbars):
    t0 = b * bar; ci = b % 4
    if t0 > DUR: break
    full = t0 >= S2 - bar * .5
    # chords: hook = held filtered pad; after = rhythmic stabs on the "and"
    if not full:
        for m in CH[ci]: put(lp(epiano(m, bar), .12), t0, .16, (m % 5 - 2) * .2)
    else:
        for k, off in enumerate([0, 1.5, 2.5]):
            d = B * (1.2 if k == 0 else .7)
            for m in CH[ci]: put(epiano(m, d), t0 + off * B, .11, (m % 5 - 2) * .25)
    # bass: root on 1, octave pickups
    if full:
        for off, mo, d in [(0, 0, B * 1.4), (1.5, 12, B * .4), (2, 0, B * .9), (3.5, 7, B * .4)]:
            put(bass(BASS[ci] + mo, d), t0 + off * B, .34)
    else:
        put(bass(BASS[ci], bar * .95), t0, .2)
    # bell arp 16ths after the first scene, lighter in break
    if t0 >= cue["n3a"] - bar:
        for k in range(8):
            put(bell(ARP[ci][k % 4] + (12 if k >= 4 else 0)), t0 + k * B / 2 + B / 4, .05, -.5 + (k % 4) * .33)

# drums on the beat grid
beat = 0
while beat * B < DUR + B:
    t = beat * B
    if drums_on(t):
        put(kick(), t, .62)
        put(hat(open_=True), t + B / 2, .07, .3)
        for s in range(4): put(hat(), t + s * B / 4, .035 if s % 2 else .02, -.3)
        if beat % 2 == 1: put(clap(), t, .3, .1)
    beat += 1

# sidechain pump on music under kicks
env = np.ones(N)
for k in range(int(DUR / B) + 2):
    t = k * B
    if drums_on(t):
        i = int(t * SR); j = min(N, i + int(.22 * SR)); x = np.arange(j - i) / SR
        env[i:j] = np.minimum(env[i:j], .45 + .55 * (x / .22) ** 1.5)
L *= env; R *= env

# FX: hook sub drop + reverse swell, risers, impacts
def impact():
    t = tt(2.5); f = 30 + 60 * np.exp(-t * 8)
    s = np.sin(2 * np.pi * np.cumsum(f) / SR) * np.exp(-t * 1.6)
    n = rng.standard_normal(len(t)); n = lp(n, .05) * np.exp(-t * 3)
    return s + .6 * n
def riser(d):
    t = tt(d); n = rng.standard_normal(len(t)); out = np.zeros(len(t)); s = 0.0
    a = .01 + .5 * (t / d) ** 2
    for i in range(len(t)): s += a[i] * (n[i] - s); out[i] = s
    return out * (t / d) ** 2
def whoosh():
    t = tt(.5); n = rng.standard_normal(len(t)); return (n - lp(n, .3)) * np.sin(np.pi * t / .5) ** 2
put(impact(), 0.0, .55)
for at in (S2, cue["n3a"], cue["n4a"], BRK, S6, S7):
    put(whoosh(), at - .35, .12)
put(riser(1.8), CLX - 1.8, .18); put(impact(), CLX, .5)
put(riser(1.0), cue["n5b"] - 1.0, .12); put(impact(), cue["n5b"], .35)
put(impact(), S7, .3)
for c in ("n3b", "n4a", "n5b", "n6b"):
    put(bell(91) * .6, cue[c], .1, .4)

# reverb (unit-energy IR), master
ir_n = int(1.6 * SR); ir = rng.standard_normal(ir_n) * np.exp(-np.arange(ir_n) / SR * 3.5); ir /= np.sqrt((ir ** 2).sum())
def conv(x):
    n = 1 << int(np.ceil(np.log2(len(x) + ir_n)))
    return np.fft.irfft(np.fft.rfft(x, n) * np.fft.rfft(ir, n), n)[: len(x)]
L = L + .22 * conv(L); R = R + .22 * conv(R)
fade = np.ones(N); fo = int(1.2 * SR); fade[-fo:] = np.linspace(1, 0, fo) ** 2; fade[: int(.01 * SR)] = np.linspace(0, 1, int(.01 * SR))
L *= fade; R *= fade
pk = max(np.abs(L).max(), np.abs(R).max()); L /= pk / .9; R /= pk / .9
out = (np.stack([L, R], 1) * 32767).astype(np.int16)
os.makedirs(os.path.join(HERE, "out"), exist_ok=True)
with wave.open(os.path.join(HERE, "out", "bgm.wav"), "wb") as w:
    w.setnchannels(2); w.setsampwidth(2); w.setframerate(SR); w.writeframes(out.tobytes())
print(f"bgm {DUR:.2f}s  {BPM} BPM  climax at {CLX:.2f}s")
