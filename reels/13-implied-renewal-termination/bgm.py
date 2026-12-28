"""Original score + sound design for #13 (adapted from #11), synthesized here (no third-party audio, free for commercial use).

Score (out/bgm.wav):
 - 0 → message: light everyday pluck groove (C major)
 - message arrives: music cuts to silence, then low strings + sparse piano (D minor tension)
 - S3 discovery: strings open up, shimmer
 - S4 calculation: rising arpeggio build → impact on "82만 원"
 - S5 conditions: tense low pulse again
 - S6 how-to: steady soft pulse
 - S7: warm, hopeful (F major), resolves
SFX (out/sfx.wav, mixed un-ducked): message chime, box thud, clock ticks, calendar flips, keyboard typing,
paper rustles, digital count ticks, key jingle, stamp, cinematic impacts.
"""
import json, os, re, wave
import numpy as np

HERE = os.path.dirname(os.path.abspath(__file__))
SR = 48000
TL = json.loads(re.search(r"window\.TL = (.*);", open(os.path.join(HERE, "timeline.js")).read(), re.S).group(1))
DUR = TL["duration"]
cue = {l["id"]: l["start"] for l in TL["lines"]}
end = {l["id"]: l["end"] for l in TL["lines"]}
N = int(SR * (DUR + .1))
rng = np.random.default_rng(11)
hz = lambda m: 440 * 2 ** ((m - 69) / 12)
tt = lambda d: np.arange(max(1, int(d * SR))) / SR
MSG = 0.95                                   # landlord message arrives (matches scene.html)

class Bus:
    def __init__(s): s.L = np.zeros(N); s.R = np.zeros(N)
    def put(s, sig, at, gain=1.0, pan=0.0):
        i = int(at * SR)
        if i >= N or at < 0: return
        sig = sig[: N - i] * gain
        s.L[i:i + len(sig)] += sig * np.sqrt((1 - pan) / 2); s.R[i:i + len(sig)] += sig * np.sqrt((1 + pan) / 2)
music, fx = Bus(), Bus()

def lp(x, a):
    y = np.empty_like(x); s = 0.0
    for i in range(len(x)): s += a * (x[i] - s); y[i] = s
    return y
def fft_lp(x, fc):
    X = np.fft.rfft(x); f = np.fft.rfftfreq(len(x), 1 / SR); X *= 1 / (1 + (f / fc) ** 4); return np.fft.irfft(X, len(x))

# ---------- instruments ----------
def pluck(m, d=.6):
    t = tt(d); f = hz(m)
    return (np.sin(2 * np.pi * f * t) + .3 * np.sin(4 * np.pi * f * t) * np.exp(-t * 9)) * np.exp(-t * 6) * np.minimum(1, t / .003)
def piano(m, d=2.5):
    t = tt(d); f = hz(m); s = np.zeros(len(t))
    for k, a in enumerate([1, .45, .22, .12, .06], 1): s += a * np.sin(2 * np.pi * f * k * t * (1 + .0004 * k * k)) * np.exp(-t * (1.2 + k * .8))
    return s * np.minimum(1, t / .004)
def strings(m, d, att=.8):
    t = tt(d); f = hz(m); s = np.zeros(len(t))
    for det in (-.12, 0, .1):
        ph = 2 * np.pi * f * (1 + det / 100) * t + .004 * np.sin(2 * np.pi * 5.2 * t)
        for k in range(1, 8): s += np.sin(k * ph) / k
    s = fft_lp(s, 900 + f * 1.5)
    return s * np.minimum(1, t / att) * np.minimum(1, (d - t) / .7) * .25
def sub(m, d):
    t = tt(d); return np.sin(2 * np.pi * hz(m) * t) * np.minimum(1, t / .05) * np.minimum(1, (d - t) / .3)
def pad(ms, d, att=1.2):
    return sum(strings(m, d, att) for m in ms) / len(ms)

# ---------- score ----------
# everyday: C major pluck groove 104 bpm until the message
B = 60 / 104
for k in range(int(MSG / (B / 2))):
    t = k * B / 2; m = [72, 76, 79, 84, 79, 76][k % 6]
    music.put(pluck(m), t, .16, (-.3, .3)[k % 2])
    if k % 2 == 0: music.put(pluck(48 + (0 if k < 4 else 5), .5), t, .12)
music.put(pad([60, 64, 67], MSG + .05, .3), 0, .25)
# tension (D minor) from message+0.8 to S3
T0, S3, S4, S5, S6, S7 = MSG + .8, cue["n3a"] - .3, cue["n4a"] - .3, cue["n5a"] - .3, cue["n6a"] - .3, cue["n7a"] - .4
music.put(pad([38, 45, 50], S3 - T0 + .5, 1.5), T0, .55)
music.put(sub(26, S3 - T0), T0, .25)
for k, (t, m) in enumerate([(T0 + .4, 62), (T0 + 2.2, 65), (T0 + 4.0, 69), (T0 + 5.6, 64), (T0 + 7.4, 62), (T0 + 9.0, 61)]):
    if t < S3: music.put(piano(m, 3), t, .22, (-.2, .2)[k % 2])
# discovery: strings open (Bb - F/A - Gm - A)
for k, ch in enumerate([[46, 53, 58, 62], [45, 53, 57, 60], [43, 50, 55, 58], [45, 52, 57, 61]]):
    seg = (S4 - S3) / 4
    music.put(pad(ch, seg + .6, .6), S3 + k * seg, .5)
    music.put(piano(ch[-1] + 12, 2.5), S3 + k * seg + .1, .14)
for k in range(int((S4 - S3) / .25)): music.put(pluck(86 + [0, 3, 7, 10][k % 4], .3) * .5, S3 + k * .25, .05, .4)
# calculation build: arpeggio accelerates to impact
IMP = end["n4b"] - .3
t, k = S4, 0
while t < IMP - .05:
    gap = .26 - .16 * (t - S4) / (IMP - S4)
    music.put(pluck([62, 65, 69, 74, 77, 81][k % 6] + (12 if t > IMP - 2 else 0), .35), t, .13, (-.4, .4)[k % 2]); t += gap; k += 1
music.put(pad([50, 57, 62, 65], IMP - S4, 2.5), S4, .55); music.put(sub(38, IMP - S4), S4, .22)
music.put(pad([46, 53, 58, 62, 65], S5 - IMP + .5, .05), IMP, .6); music.put(sub(34, S5 - IMP), IMP, .35)
# conditions: low tense pulse
B5 = 60 / 90
for j in range(int((S6 - S5) / B5)):
    music.put(sub(26, .35) * np.exp(-tt(.35) * 6), S5 + j * B5, .55)
music.put(pad([38, 44, 50], S6 - S5 + .4, 1.0), S5, .45)
for t2, m in [(S5 + .3, 74), (S5 + 2.4, 73), (S5 + 4.8, 74), (S5 + 7.0, 69)]: music.put(piano(m, 2.5), t2, .18)
# how-to: steady soft pulse, Dm - Bb - F - C
for j, ch in enumerate([[50, 57, 62, 65], [46, 53, 58, 62], [41, 53, 57, 60], [48, 52, 55, 60]]):
    seg = (S7 - S6) / 4; music.put(pad(ch, seg + .5, .5), S6 + j * seg, .4)
for j in range(int((S7 - S6) / (B / 2))): music.put(pluck([74, 77, 81, 77][j % 4], .3), S6 + j * B / 2, .07, (-.3, .3)[j % 2])
# ending: warm F major, piano melody
music.put(pad([41, 48, 57, 60, 64], DUR - S7, 1.5), S7, .5); music.put(sub(29, DUR - S7), S7, .2)
for k2, (dt, m) in enumerate([(.2, 72), (1.0, 76), (1.8, 77), (2.8, 79), (4.0, 77), (5.2, 72)]): music.put(piano(m, 3), S7 + dt, .2, (-.2, .2)[k2 % 2])

# ---------- sfx ----------
def chime():
    t = tt(.9); return (np.sin(2 * np.pi * 1318 * t) * np.exp(-t * 7) + .7 * np.sin(2 * np.pi * 1760 * t) * np.exp(-np.maximum(0, t - .12) * 6) * (t > .12))
def vibrate():
    t = tt(.5); return np.sin(2 * np.pi * 140 * t) * (np.sin(2 * np.pi * 9 * t) > 0) * .5
def thud():
    t = tt(.4); return np.sin(2 * np.pi * (60 + 80 * np.exp(-t * 30)) * t) * np.exp(-t * 14) + .3 * lp(rng.standard_normal(len(t)), .1) * np.exp(-t * 25)
def tick():
    t = tt(.04); return (rng.standard_normal(len(t)) - lp(rng.standard_normal(len(t)), .3)) * np.exp(-t * 180) * .6
def flip():
    t = tt(.18); n = rng.standard_normal(len(t)); return (n - lp(n, .2)) * np.sin(np.pi * t / .18) ** 2 * .5
def key():
    t = tt(.05); n = rng.standard_normal(len(t)); return (n - lp(n, .35)) * np.exp(-t * 120) * .5 + .3 * np.sin(2 * np.pi * 300 * t) * np.exp(-t * 90)
def paper():
    t = tt(.45); n = rng.standard_normal(len(t)); return lp(n - lp(n, .05), .5) * np.sin(np.pi * t / .45) * (.6 + .4 * np.sin(2 * np.pi * 23 * t))
def jingle():
    t = tt(.7); s = np.zeros(len(t))
    for j in range(5):
        o = j * .07 + rng.random() * .03; tj = np.maximum(0, t - o)
        for f in (3100 + 600 * rng.random(), 4700 + 900 * rng.random()): s += np.sin(2 * np.pi * f * tj) * np.exp(-tj * 25) * (t > o)
    return s * .25
def digi(i):
    t = tt(.05); return np.sin(2 * np.pi * (1800 + 30 * i) * t) * np.exp(-t * 80) * .3
def impact():
    t = tt(2.5); s = np.sin(2 * np.pi * np.cumsum(32 + 70 * np.exp(-t * 7)) / SR) * np.exp(-t * 1.5)
    return s + .5 * lp(rng.standard_normal(len(t)), .04) * np.exp(-t * 3)
def stamp():
    t = tt(.3); return np.sin(2 * np.pi * (90 + 60 * np.exp(-t * 40)) * t) * np.exp(-t * 18) + .4 * lp(rng.standard_normal(len(t)), .3) * np.exp(-t * 40)
def whoosh(d=.6):
    t = tt(d); n = rng.standard_normal(len(t)); return (n - lp(n, .15)) * np.sin(np.pi * t / d) ** 2 * .4

fx.put(thud(), .15, .5, -.2)                         # box set down
fx.put(vibrate(), MSG - .05, .25); fx.put(chime(), MSG, .32, .1)
fx.put(impact() * .6, MSG + .75, .35)                # title hit after the silence
S2 = cue["n2a"] - .3
fx.put(paper(), S2 + .2, .35, .2); fx.put(whoosh(1.4)[::-1].copy(), S2 + .1, .35)
TL2 = cue["n2a"] + .2                                # rewind: ticks + calendar flips
for j in range(int(2.6 / .125)): fx.put(tick(), TL2 + j * .125, .25 * (1 - j / 30), .3)
for j in range(8): fx.put(flip(), TL2 + .3 + j * .26, .3, -.3)
for j in range(22): fx.put(key(), S3 + .1 + j * .09 + rng.random() * .04, .35, .25)      # typing
fx.put(whoosh(.9), cue["n3b"] - .5, .35)
fx.put(impact() * .4, cue["n3b"] + .15, .3)          # 동의 불필요
fx.put(whoosh(), S4 - .1, .3)
for j in range(4): fx.put(flip(), cue["n4b"] + .2 + j * (IMP - cue["n4b"] - .2) / 3, .45, -.2); fx.put(digi(8 * j), cue["n4b"] + .25 + j * (IMP - cue["n4b"] - .2) / 3, .4, .2)
for j in range(int((IMP - cue["n4a"]) / .5)): fx.put(tick(), cue["n4a"] + j * .5, .22, .3)
fx.put(impact(), IMP, .6)
fx.put(chime(), S5 + .35, .25, .1); fx.put(jingle(), cue["n5b"] + .6, .4, .3)
fx.put(whoosh(), S6 - .1, .3)
for at in (cue["n6a"] + .3, cue["n6a"] + 1.6, cue["n6b"] + .2): fx.put(paper(), at, .35, -.1)
fx.put(chime(), cue["n6a"] + 1.0, .2, .2); fx.put(stamp(), end["n6b"] - 1.4, .45)
fx.put(whoosh(1.2), S7 - .2, .25)

# ---------- reverb + write ----------
ir_n = int(2.2 * SR); ir = rng.standard_normal(ir_n) * np.exp(-np.arange(ir_n) / SR * 2.6); ir /= np.sqrt((ir ** 2).sum())
def conv(x):
    n = 1 << int(np.ceil(np.log2(len(x) + ir_n)))
    return np.fft.irfft(np.fft.rfft(x, n) * np.fft.rfft(ir, n), n)[: len(x)]
def write(bus, name, wet, peak):
    L = bus.L + wet * conv(bus.L); R = bus.R + wet * conv(bus.R)
    fade = np.ones(N); fo = int(1.5 * SR); fade[-fo:] = np.linspace(1, 0, fo) ** 2; L *= fade; R *= fade
    pk = max(np.abs(L).max(), np.abs(R).max()); L *= peak / pk; R *= peak / pk
    with wave.open(os.path.join(HERE, "out", name), "wb") as w:
        w.setnchannels(2); w.setsampwidth(2); w.setframerate(SR); w.writeframes((np.stack([L, R], 1) * 32767).astype(np.int16).tobytes())
# hard cut to silence after the message (music only)
i0, i1 = int((MSG + .05) * SR), int(T0 * SR); music.L[i0:i1] = 0; music.R[i0:i1] = 0
os.makedirs(os.path.join(HERE, "out"), exist_ok=True)
write(music, "bgm.wav", .3, .9); write(fx, "sfx.wav", .12, .9)
print(f"bgm+sfx {DUR:.2f}s  message {MSG}s  impact {IMP:.2f}s")
