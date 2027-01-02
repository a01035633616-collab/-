"""Original score + sound design for #16 (long-term repair reserve refund), synthesized here (no third-party audio, free for commercial use).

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
rng = np.random.default_rng(16)
hz = lambda m: 440 * 2 ** ((m - 69) / 12)
tt = lambda d: np.arange(max(1, int(d * SR))) / SR
MSG = 0.0                                   # landlord message arrives (matches scene.html)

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
S = {s: min(l["start"] for l in TL["lines"] if l["scene"] == s) - .35 for s in ["s2","s3","s4","s5","s6","s7","s8"]}
D_ = lambda i: end[i] - cue[i]
SH1 = 2.4; REW1 = S["s2"] + 1.3; HL = cue["n2b"] - .05; SPLIT = S["s3"] + .4
RP = [cue["n3a"] + k * D_("n3a") / 8.6 for k in (.9, 2.0, 3.0, 3.8)]
Q4 = end["n4a"]; R4 = cue["n4b"] - .05
T72, T144, T216 = (cue["n5a"] + k * D_("n5a") for k in (.33, .56, .80))
CERT = cue["n6a"] + 1.6; SMS = cue["n6a"] + 3.6; DEP = S["s8"] + .4
B = 60 / 88
# S1: hit on 0, tense low drone + ticking piano (A minor)
music.put(pad([45, 52, 57, 60], S["s2"] + .3, .05), 0, .55); music.put(sub(33, S["s2"]), 0, .4)
for k in range(int(S["s2"] / (B / 2))): music.put(piano([69, 72, 76, 72][k % 4], 1.2), k * B / 2 + .1, .09, (-.3, .3)[k % 2])
# S2: rewind (reversed shimmer) then documentary pulse, gold lift at HL
rv = pad([57, 64, 69, 72], REW1 - S["s2"], .05)[::-1]; music.put(rv, S["s2"], .5)
music.put(pad([41, 48, 53, 57], S["s3"] - REW1 + .4, .6), REW1, .42); music.put(sub(29, S["s3"] - REW1), REW1, .25)
for k in range(int((S["s3"] - REW1) / (B / 2))): music.put(pluck([65, 69, 72, 69][k % 4], .3), REW1 + k * B / 2, .07, (-.3, .3)[k % 2])
for j, m in enumerate([81, 84, 88]): music.put(piano(m, 2.5), HL + j * .25, .15)
# S3: architecture, building progression F - C - Am - G
seg = (S["s4"] - S["s3"]) / 4
for j, ch in enumerate([[41, 53, 57, 60], [48, 55, 60, 64], [45, 52, 57, 60], [43, 50, 55, 59]]):
    music.put(pad(ch, seg + .5, .5), S["s3"] + j * seg, .45); music.put(sub(ch[0] - 12, seg), S["s3"] + j * seg, .18)
for k in range(int((S["s4"] - S["s3"]) / .25)): music.put(pluck(72 + [0, 7, 12, 7][k % 4], .3) * .6, S["s3"] + k * .25, .06, (-.4, .4)[k % 2])
# S4: question build → SILENCE → biggest hit at R4
t, k = S["s4"], 0
while t < Q4 - .05:
    gap = .34 - .18 * (t - S["s4"]) / max(.1, Q4 - S["s4"]); music.put(pluck([57, 60, 64, 69][k % 4] + 12, .25), t, .1, (-.4, .4)[k % 2]); t += gap; k += 1
music.put(pad([45, 52, 57, 60], Q4 - S["s4"], .5), S["s4"], .45)
music.put(pad([41, 48, 53, 57, 60, 65], S["s5"] - R4 + .5, .02), R4, .75); music.put(sub(29, S["s5"] - R4), R4, .45)
for j, m in enumerate([77, 81, 84]): music.put(piano(m, 3), R4 + .05 + j * .35, .2)
# S5: accumulation pulse, step-ups at 72/144/216, gold chord at 144
t, k = S["s5"], 0
while t < S["s6"] - .1:
    lvl = 0 + (5 if t > T72 else 0) + (7 if t > T144 else 0) + (12 if t > T216 else 0)
    music.put(pluck([60, 64, 67, 72][k % 4] + lvl, .3), t, .09, (-.4, .4)[k % 2]); t += .2; k += 1
music.put(pad([48, 55, 60, 64], T144 - S["s5"], .5), S["s5"], .42)
music.put(pad([41, 53, 57, 60, 65, 69], S["s6"] - T144 + .5, .02), T144, .65); music.put(sub(29, S["s6"] - T144), T144, .4)
# S6: how-to, steady confident (C - G - Am - F)
seg = (S["s7"] - S["s6"]) / 4
for j, ch in enumerate([[48, 55, 60, 64], [43, 55, 59, 62], [45, 52, 57, 60], [41, 53, 57, 60]]): music.put(pad(ch, seg + .5, .5), S["s6"] + j * seg, .4)
for j in range(int((S["s7"] - S["s6"]) / (B / 2))): music.put(pluck([72, 76, 79, 76][j % 4], .3), S["s6"] + j * B / 2, .07, (-.3, .3)[j % 2])
# S7: reflective, softer Am - F - C - G
seg = (S["s8"] - S["s7"]) / 4
for j, ch in enumerate([[45, 52, 57, 60], [41, 53, 57, 60], [48, 55, 60, 64], [43, 50, 55, 59]]):
    music.put(pad(ch, seg + .5, .6), S["s7"] + j * seg, .38); music.put(piano(ch[-1] + 12, 2.4), S["s7"] + j * seg + .1, .12)
# S8: resolve C major, warm
music.put(pad([36, 48, 55, 60, 64], DUR - S["s8"], 1.0), S["s8"], .5); music.put(sub(24, DUR - S["s8"]), S["s8"], .22)
for k2, (dt, m) in enumerate([(.3, 72), (1.1, 76), (1.9, 79), (2.9, 84), (4.1, 79), (5.3, 72)]): music.put(piano(m, 3), S["s8"] + dt, .2, (-.2, .2)[k2 % 2])

# ---------- sfx ----------
def chime():
    t = tt(.9); return (np.sin(2 * np.pi * 1318 * t) * np.exp(-t * 7) + .7 * np.sin(2 * np.pi * 1760 * t) * np.exp(-np.maximum(0, t - .12) * 6) * (t > .12))
def tap():
    t = tt(.06); return np.sin(2 * np.pi * 1600 * t) * np.exp(-t * 90) * .6
def click():
    t = tt(.03); n = rng.standard_normal(len(t)); return (n - lp(n, .4)) * np.exp(-t * 200) * .7
def paper():
    t = tt(.45); n = rng.standard_normal(len(t)); return lp(n - lp(n, .05), .5) * np.sin(np.pi * t / .45) * (.6 + .4 * np.sin(2 * np.pi * 23 * t))
def impact():
    t = tt(2.5); s = np.sin(2 * np.pi * np.cumsum(32 + 70 * np.exp(-t * 7)) / SR) * np.exp(-t * 1.5)
    return s + .5 * lp(rng.standard_normal(len(t)), .04) * np.exp(-t * 3)
def whoosh(d=.6):
    t = tt(d); n = rng.standard_normal(len(t)); return (n - lp(n, .15)) * np.sin(np.pi * t / d) ** 2 * .4
def riser(d):
    t = tt(d); n = rng.standard_normal(len(t)); hp = n - lp(n, .2); return (hp + fft_lp(n, 2000) * .3) * (t / d) ** 2 * .35
def thunk():
    t = tt(.25); return np.sin(2 * np.pi * (140 + 60 * np.exp(-t * 30)) * t) * np.exp(-t * 20) * .7 + .2 * lp(rng.standard_normal(len(t)), .3) * np.exp(-t * 40)
def city(d):
    t = tt(d); n = rng.standard_normal(len(t)); r = fft_lp(n, 400) * 3
    return (r * (.6 + .4 * np.sin(2 * np.pi * .13 * t))) * np.minimum(1, t / .5) * np.minimum(1, (d - t) / .8) * .5
def slide(d=1.2):                               # facade panels separating: low stone grind
    t = tt(d); n = rng.standard_normal(len(t)); return fft_lp(n, 300) * 2 * np.sin(np.pi * t / d) + .2 * np.sin(2 * np.pi * 55 * t) * np.sin(np.pi * t / d)
def type_():
    t = tt(.04); n = rng.standard_normal(len(t)); return (n - lp(n, .35)) * np.exp(-t * 120) * .4
def engine(d):
    t = tt(d); return (np.sin(2 * np.pi * 38 * t) + .5 * np.sin(2 * np.pi * 76 * t + np.sin(2 * np.pi * 9 * t))) * np.minimum(1, t / .3) * np.minimum(1, (d - t) / .4) * .3 + fft_lp(rng.standard_normal(len(t)), 250) * .4
def rewind(d):
    t = tt(d); f = 300 + 2500 * (t / d); return np.sin(2 * np.pi * np.cumsum(f) / SR) * .15 * np.sin(np.pi * t / d) + (rng.standard_normal(len(t)) - lp(rng.standard_normal(len(t)), .3)) * .15 * np.sin(np.pi * t / d)
def elev(d):
    t = tt(d); return (np.sin(2 * np.pi * 110 * t) * .3 + fft_lp(rng.standard_normal(len(t)), 200)) * np.minimum(1, t / .4) * np.minimum(1, (d - t) / .4) * .5
def keys():
    out = np.zeros(int(.5 * SR))
    for j in range(5):
        t = tt(.15); s = np.sin(2 * np.pi * (3000 + 700 * j) * t) * np.exp(-t * 50); i = int(j * .06 * SR); out[i:i + len(s)] += s[: len(out) - i] * .4
    return out
def bell():
    t = tt(1.2); return (np.sin(2 * np.pi * 2093 * t) + .5 * np.sin(2 * np.pi * 2637 * t)) * np.exp(-t * 4) * .5
def stamp():
    t = tt(.3); return np.sin(2 * np.pi * (90 + 80 * np.exp(-t * 40)) * t) * np.exp(-t * 18) + .3 * lp(rng.standard_normal(len(t)), .5) * np.exp(-t * 50)
fx.put(impact(), .0, .85); fx.put(whoosh(.5), .05, .3)
fx.put(city(SH1), 0, .5); fx.put(engine(SH1 - .3), .3, .45, -.3)
fx.put(chime() * .6, SH1 + .9, .25, .1); fx.put(keys(), SH1 + .3, .35, -.2); fx.put(impact() * .6, SH1 + .9, .55)
fx.put(rewind(REW1 - S["s2"]), S["s2"], .6)
for i in range(12): fx.put(paper() * .6, S["s2"] + i * .09, .25, (-.3, .3)[i % 2])
fx.put(paper(), HL - .3, .35); fx.put(chime() * .6, HL + .05, .2, .2)
fx.put(whoosh(1.0), S["s3"] - .1, .35); fx.put(slide(1.5), SPLIT, .55)
fx.put(elev(RP[0] + 1.2 - S["s3"]), S["s3"] + .4, .35, -.2)
for j, at in enumerate(RP): fx.put(click(), at, .5, (-.3, .3)[j % 2]); fx.put(chime() * .35, at + .9, .12, (-.3, .3)[j % 2])
for i in range(12): fx.put(thunk(), SPLIT + .6 + i * (S["s4"] - .5 - SPLIT - .6) / 12, .25, (-.3, .3)[i % 2])
fx.put(whoosh(), S["s4"] - .05, .3); fx.put(paper(), S["s4"] + .2, .35)
for i in range(6): fx.put(thunk() * .6, cue["n4a"] + .3 + i * .22 + .8, .25, .2)
fx.put(riser(Q4 - cue["n4a"]), cue["n4a"], .35); fx.put(impact(), R4, .95); fx.put(stamp(), R4 + .02, .4)
fx.put(whoosh(), S["s5"] - .05, .3)
for i in range(72): fx.put(paper() * .25, cue["n5a"] - .2 + (T216 + .4 - cue["n5a"] + .2) * i / 72, .12, (-.3, .3)[i % 2])
for at in (T72, T216): fx.put(thunk(), at, .45)
fx.put(riser(.5), T144 - .5, .35); fx.put(impact() * .8, T144, .75)
fx.put(whoosh(), S["s6"] - .05, .3); fx.put(bell(), S["s6"] + .5, .25, .3)
for j in range(8): fx.put(type_(), S["s6"] + 1.0 + j * .09, .3, -.3)
fx.put(paper(), CERT - .3, .4); fx.put(stamp(), CERT + .5, .35)
fx.put(whoosh(.5), SMS - .5, .25); fx.put(tap(), SMS - .1, .5); fx.put(chime(), SMS + .05, .25, .1)
fx.put(whoosh(), S["s7"] - .05, .3); fx.put(paper(), S["s7"] + .2, .35)
for j in range(3): fx.put(tap(), S["s7"] + .4 + j * .12, .35)
fx.put(whoosh(1.0), S["s8"] - .2, .3); fx.put(chime(), DEP + .05, .35, .1); fx.put(impact() * .5, DEP + .05, .45)
fx.put(whoosh(1.2), S["s8"] + 1.6, .3); fx.put(city(DUR - S["s8"] - 1.8), S["s8"] + 1.8, .25)
IMP = R4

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

os.makedirs(os.path.join(HERE, "out"), exist_ok=True)
write(music, "bgm.wav", .3, .9); write(fx, "sfx.wav", .12, .9)
print(f"bgm+sfx {DUR:.2f}s  message {MSG}s  impact {IMP:.2f}s")
