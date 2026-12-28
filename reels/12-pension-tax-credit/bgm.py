"""Original score + sound design for #12 (pension tax credit), synthesized in code: no third-party audio, free for commercial use."""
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
S2, S3, S4, S5, S6, S7, S8 = (cue[k] - .35 for k in ("n2a", "n3a", "n4a", "n5a", "n6a", "n7a", "n8a"))
REV = cue["n4c"] + 1.55          # 148만 5천 reveal (matches scene.html)
NO = end["n5a"] - .6           # "아닙니다"
HOOK = cue["n1b"] + .25          # 148만 5천 hook number
# S1: warm year-end piano (Eb major), music thins out when "time stops"
for k, (dt, m) in enumerate([(0, 63), (.45, 70), (.9, 75), (1.35, 79), (1.8, 75), (2.25, 70), (2.7, 82)]):
    music.put(piano(m, 3), .15 + dt, .2, (-.25, .25)[k % 2])
music.put(pad([51, 58, 63, 67], 3.3, .6), 0, .35); music.put(sub(39, 3.1), 0, .15)
music.put(pad([44, 51, 56, 60, 63], S2 - HOOK + .4, .05), HOOK, .55); music.put(sub(32, S2 - HOOK), HOOK, .3)
music.put(piano(75, 3), HOOK + .05, .25); music.put(piano(80, 3), HOOK + .5, .18)
# S2: everyday montage, muted pulse (C minor), building strings
B = 60 / 100
for j in range(int((S3 - S2) / (B / 2))):
    music.put(pluck([60, 63, 67, 70][j % 4] + 12, .3), S2 + j * B / 2, .07, (-.35, .35)[j % 2])
    if j % 2 == 0: music.put(sub(36, .3) * np.exp(-tt(.3) * 7), S2 + j * B / 2, .35)
music.put(pad([48, 55, 60, 63], S3 - S2 + .5, 1.2), S2, .4)
# S3: discovery, glassy strings (Ab - Eb/G - Fm - Bb)
for k, ch in enumerate([[44, 51, 56, 60], [43, 51, 55, 58], [41, 48, 53, 56], [46, 53, 58, 62]]):
    seg = (S4 - S3) / 4; music.put(pad(ch, seg + .6, .6), S3 + k * seg, .45); music.put(piano(ch[-1] + 12, 2.5), S3 + k * seg + .1, .14)
for k in range(int((S4 - S3) / .25)): music.put(pluck(87 + [0, 3, 7, 10][k % 4], .3) * .5, S3 + k * .25, .045, .4)
# S4: time-limit strings ostinato accelerating into a restrained orchestral reveal
t, k = S4, 0
while t < REV - .05:
    gap = .3 - .17 * (t - S4) / (REV - S4)
    music.put(strings([60, 63, 67, 72, 67, 63][k % 6] + (12 if t > REV - 3 else 0), .3, .02) * 1.6, t, .2, (-.4, .4)[k % 2]); t += gap; k += 1
music.put(pad([48, 55, 60, 63], REV - S4, 2.0), S4, .5); music.put(sub(36, REV - S4), S4, .2)
for t2, ch in [(REV, [39, 46, 51, 55, 58, 63]), (REV + 2.6, [44, 51, 56, 60, 63])]:
    music.put(pad(ch, S5 - t2 + .4 if t2 > REV else 2.9, .04), t2, .65)
music.put(sub(27, S5 - REV), REV, .4)
for dt, m in [(.05, 75), (.5, 79), (1.0, 82), (2.6, 80), (3.1, 84)]: music.put(piano(m, 3), REV + dt, .22)
# S5: a beat of silence after the question, then rising steps (Eb major)
music.put(pad([51, 58, 63], NO - S5 - .5, .8), S5, .3)
steps = [cue["n5b"] + .2 + i * (end["n5b"] - cue["n5b"] + .2) / 4 for i in range(4)]
music.put(pad([51, 58, 63, 67], S6 - NO, .3), NO, .45); music.put(sub(39, S6 - NO), NO, .25)
for i, ts in enumerate(steps): music.put(piano(67 + [0, 3, 5, 10][i], 2.5), ts, .2); music.put(piano(79 + [0, 3, 5, 10][i], 2.5), ts, .1)
# S6: calm, serious (C minor), low piano
music.put(pad([36, 43, 48, 51], S7 - S6 + .4, 1.4), S6, .45); music.put(sub(24, S7 - S6), S6, .25)
for t2, m in [(S6 + .3, 63), (S6 + 2.6, 62), (S6 + 5.0, 60), (S6 + 7.4, 55)]: music.put(piano(m, 3), t2, .18)
# S7: deadline, ticking strings pulse
for j in range(int((S8 - S7) / .5)):
    music.put(strings([67, 68][j // 4 % 2], .35, .02) * 1.4, S7 + j * .5, .16, (-.3, .3)[j % 2])
music.put(pad([41, 48, 53, 56], S8 - S7 + .4, .8), S7, .4); music.put(sub(29, S8 - S7), S7, .25)
# S8: hopeful piano + strings (Eb major)
music.put(pad([39, 46, 55, 58, 63], DUR - S8, 1.4), S8, .5); music.put(sub(27, DUR - S8), S8, .2)
for k2, (dt, m) in enumerate([(.2, 70), (.9, 75), (1.6, 79), (2.5, 82), (3.6, 80), (4.6, 79), (5.8, 75)]): music.put(piano(m, 3), S8 + dt, .2, (-.2, .2)[k2 % 2])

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

def lockclk():
    t = tt(.35); return .7 * np.sin(2 * np.pi * (180 + 80 * np.exp(-t * 50)) * t) * np.exp(-t * 30) + (rng.standard_normal(len(t)) - lp(rng.standard_normal(len(t)), .3)) * np.exp(-t * 60) * .5
def glass(f=2400):
    t = tt(1.4); return (np.sin(2 * np.pi * f * t) + .5 * np.sin(2 * np.pi * f * 2.76 * t) * np.exp(-t * 4)) * np.exp(-t * 3) * .4
def wind(d):
    n = rng.standard_normal(int(d * SR)); x = lp(n, .01); return x / (np.abs(x).max() + 1e-9) * (.6 + .4 * np.sin(2 * np.pi * .13 * tt(d)))

fx.put(wind(DUR), 0, .12); fx.put(wind(DUR), 0, .12, .6)       # winter city ambience
for j in range(int(4.4 / .5)): fx.put(tick(), .2 + j * .5, .18 + .3 * j / 8, .2)       # clock grows louder
fx.put(impact() * .5, HOOK, .45)
fx.put(whoosh(.8), S2 - .1, .25)
fx.put(chime(), cue["n2a"] + 1.0, .25, .2)                  # salary notification
fx.put(paper(), cue["n2b"] + .3, .3, -.2)                   # payslip
for j in range(22): fx.put(key(), S3 + .15 + j * .09 + rng.random() * .04, .3, .25)
fx.put(glass(2350), cue["n3a"] + .4, .4, -.4); fx.put(glass(2800), cue["n3b"] + .3, .4, .4)
fx.put(whoosh(1.0), cue["n3b"] + 1.9, .3); fx.put(impact() * .5, cue["n3b"] + 2.6, .35)     # merge → 900만
fx.put(whoosh(), S4 - .1, .3)
for j in range(24): fx.put(digi(j), cue["n4c"] - 1.4 + j * .1, .3, (-.3, .3)[j % 2])        # digits assemble
fx.put(impact(), REV, .65)
fx.put(impact() * .5, NO, .4)
for i, ts in enumerate(steps): fx.put(digi(10 + i * 8), ts, .4); fx.put(whoosh(.4), ts - .15, .15)
fx.put(whoosh(1.1), S6 - .3, .25); fx.put(lockclk(), cue["n6a"] + 1.4, .7); fx.put(lockclk(), cue["n6b"] + 1.2, .45)
for j in range(int((S8 - S7) / .5)): fx.put(tick(), S7 + j * .5, .35, .2)
for j in range(3): fx.put(flip(), S7 + .8 + j * .6, .5, -.3)
fx.put(chime(), cue["n7a"] + 2.2, .2, .2)
fx.put(whoosh(1.2), S8 - .2, .25)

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
os.makedirs(os.path.join(HERE, "out"), exist_ok=True)
write(music, "bgm.wav", .3, .9); write(fx, "sfx.wav", .12, .9)
print(f"bgm+sfx {DUR:.2f}s  reveal {REV:.2f}s  no {NO:.2f}s steps {[round(x,2) for x in steps]}")
