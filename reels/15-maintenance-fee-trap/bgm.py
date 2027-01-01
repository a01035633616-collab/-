"""Original score + sound design for #15 (maintenance-fee trap), synthesized here (no third-party audio, free for commercial use).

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
rng = np.random.default_rng(15)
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
TAP = cue["n2a"] + 1.3; FEE = cue["n3a"] + 1.2; STK0 = cue["n4a"] + .1; STK1 = cue["n4a"] + 2.0; LIFT = cue["n4a"] + 2.3; ROWS = cue["n6a"] + 1.0
B = 60 / 96
# S1: city night, confident D major pulse
music.put(pad([50, 57, 62, 66], S["s2"] + .4, .3), 0, .4); music.put(sub(38, S["s2"]), 0, .22)
for k in range(int(S["s2"] / (B / 2))): music.put(pluck([74, 78, 81, 86, 81, 78][k % 6], .35), k * B / 2, .1, (-.35, .35)[k % 2])
# S2: light, "saving 10만?" then tension on n2b
music.put(pad([55, 59, 62, 66], cue["n2b"] - S["s2"] + .3, .4), S["s2"], .4)
for k in range(int((cue["n2b"] - S["s2"]) / (B / 2))): music.put(pluck([79, 83, 86, 83][k % 4], .3), S["s2"] + k * B / 2, .08, (-.3, .3)[k % 2])
T0 = cue["n2b"]
music.put(pad([38, 45, 50, 53], FEE - T0 + .2, .6), T0, .5); music.put(sub(26, FEE - T0), T0, .3)
t, k = T0, 0
while t < FEE - .1:
    gap = .32 - .2 * (t - T0) / (FEE - T0); music.put(pluck([62, 63][k % 2] + 12, .25), t, .09, (-.4, .4)[k % 2]); t += gap; k += 1
# reveal: dark minor hit, then S3b lighter
music.put(pad([38, 45, 50, 53, 58], cue["n3b"] - FEE + .3, .05), FEE, .55); music.put(sub(26, cue["n3b"] - FEE), FEE, .35)
music.put(pad([43, 50, 55, 59, 62], S["s4"] - cue["n3b"] + .4, .6), cue["n3b"], .45)
for j, m in enumerate([74, 71, 79, 78]): music.put(piano(m, 2.5), cue["n3b"] + .3 + j * 1.0, .16, (-.2, .2)[j % 2])
# S4: accumulation build → biggest hit at LIFT
t, k = S["s4"], 0
while t < LIFT - .05:
    gap = .3 - .2 * (t - S["s4"]) / (LIFT - S["s4"]); music.put(pluck([62, 66, 69, 74, 78, 81][k % 6] + (12 if t > LIFT - 1.2 else 0), .3), t, .12, (-.4, .4)[k % 2]); t += gap; k += 1
music.put(pad([50, 57, 62, 66], LIFT - S["s4"], 1.5), S["s4"], .5); music.put(sub(38, LIFT - S["s4"]), S["s4"], .25)
music.put(pad([43, 50, 55, 59, 62, 67], S["s5"] - LIFT + .6, .02), LIFT, .7); music.put(sub(31, S["s5"] - LIFT), LIFT, .42)
for j, m in enumerate([79, 83, 86]): music.put(piano(m, 3), LIFT + .05 + j * .4, .2)
# S5: architectural, steady pulse (Bm - G - D - A)
for j, ch in enumerate([[47, 54, 59, 62], [43, 50, 55, 59], [50, 57, 62, 66], [45, 52, 57, 61]]):
    seg = (S["s6"] - S["s5"]) / 4; music.put(pad(ch, seg + .5, .5), S["s5"] + j * seg, .42); music.put(piano(ch[-1] + 12, 2.4), S["s5"] + j * seg + .1, .12)
for k in range(int((S["s6"] - S["s5"]) / .25)): music.put(pluck(78 + [0, 5, 7, 12][k % 4], .3) * .5, S["s5"] + k * .25, .05, .4)
# S6: documents, softer
music.put(pad([47, 54, 59, 62], S["s7"] - S["s6"] + .4, .8), S["s6"], .4)
for j in range(int((S["s7"] - S["s6"]) / (B / 2))): music.put(pluck([71, 74, 78, 74][j % 4], .3), S["s6"] + j * B / 2, .06, (-.3, .3)[j % 2])
# S7: checklist, moving G - A - Bm - D
for j, ch in enumerate([[43, 55, 59, 62], [45, 57, 61, 64], [47, 54, 59, 62], [50, 57, 62, 66]]):
    seg = (S["s8"] - S["s7"]) / 4; music.put(pad(ch, seg + .5, .5), S["s7"] + j * seg, .4)
for j in range(int((S["s8"] - S["s7"]) / (B / 2))): music.put(pluck([74, 79, 83, 79][j % 4], .3), S["s7"] + j * B / 2, .06, (-.3, .3)[j % 2])
# S8: resolve D major
music.put(pad([38, 50, 57, 62, 66], DUR - S["s8"], 1.2), S["s8"], .5); music.put(sub(26, DUR - S["s8"]), S["s8"], .22)
for k2, (dt, m) in enumerate([(.2, 74), (1.0, 78), (1.8, 81), (2.8, 83), (4.0, 81), (5.2, 74)]): music.put(piano(m, 3), S["s8"] + dt, .2, (-.2, .2)[k2 % 2])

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
fx.put(city(S["s2"] + .3), 0, .5); fx.put(city(S["s5"] - S["s4"]), S["s4"], .25); fx.put(city(DUR - S["s8"]), S["s8"], .35)
fx.put(impact() * .7, .02, .5); fx.put(whoosh(.8), .1, .3)
fx.put(slide(1.5), .9, .5, -.3); fx.put(slide(1.5), 1.0, .5, .3)
fx.put(whoosh(), S["s2"] - .05, .3); fx.put(tap(), TAP, .6); fx.put(chime() * .5, TAP + .1, .18, .1)
fx.put(riser(FEE - cue["n2b"]), cue["n2b"], .4)
fx.put(whoosh(), S["s3"] - .05, .3); fx.put(paper(), FEE - .5, .45, .2); fx.put(impact(), FEE, .6)
fx.put(whoosh(.8), cue["n3b"] - .3, .3); fx.put(paper(), cue["n3b"] + .9, .3, -.2); fx.put(chime() * .6, cue["n3b"] + 3.0, .2, .2)
fx.put(whoosh(1.0), S["s4"] - .2, .35)
for i in range(24): fx.put(thunk(), STK0 + (STK1 - STK0) * i / 23, .32 * (.6 + .4 * i / 23), (-.3, .3)[i % 2])
fx.put(riser(.6), LIFT - .6, .4); fx.put(impact(), LIFT + .05, .8)
fx.put(whoosh(1.4), S["s5"] - .3, .4)
for j in range(4): fx.put(chime() * .4, cue["n5b"] + j * .5, .12, (-.3, -.1, .1, .3)[j])
fx.put(whoosh(), S["s6"] - .05, .3); fx.put(paper(), S["s6"] + .2, .4, -.2); fx.put(paper(), ROWS, .35, .2)
fx.put(click(), ROWS + 1.0, .5); fx.put(thunk(), ROWS + 2.0, .4)
fx.put(whoosh(), S["s7"] - .05, .3)
for i in range(4):
    at = cue["n7a"] + .3 + i * 1.15
    for j in range(7): fx.put(type_(), at + j * .09, .35, .2)
fx.put(whoosh(1.2), S["s8"] - .2, .3); fx.put(slide(1.0), cue["n8a"] - .6, .25); fx.put(impact() * .4, cue["n8a"] + .2, .3)
IMP = LIFT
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
