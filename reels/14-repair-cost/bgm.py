"""Original score + sound design for #14 (repair cost quiz), synthesized here (no third-party audio, free for commercial use).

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
rng = np.random.default_rng(14)
hz = lambda m: 440 * 2 ** ((m - 69) / 12)
tt = lambda d: np.arange(max(1, int(d * SR))) / SR
MSG = 3.0                                   # landlord message arrives (matches scene.html)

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
B = 60 / 100
# S1: evening groove (A minor-ish, unsettled) until the message
for k in range(int(MSG / (B / 2))):
    t = k * B / 2; m = [69, 72, 76, 72, 71, 74][k % 6]
    music.put(pluck(m), t, .14, (-.3, .3)[k % 2])
    if k % 2 == 0: music.put(pluck(45, .5), t, .12)
music.put(pad([57, 60, 64], MSG + .05, .4), 0, .25)
T0 = MSG + .9
music.put(pad([38, 45, 50], S["s2"] - T0 + .4, .8), T0, .45); music.put(sub(26, S["s2"] - T0), T0, .25)
def quiz(Q, R, nxt, chord, ans):
    """tension during the question & wait, release on the reveal"""
    music.put(pad(chord, R - Q + .2, .4), Q, .5); music.put(sub(chord[0] - 12, R - Q), Q, .3)
    t, k = Q, 0
    while t < R - .05:
        gap = .3 - .18 * (t - Q) / max(.1, R - Q)
        music.put(pluck(chord[-1] + 12 + [0, 1][k % 2], .25), t, .1, (-.4, .4)[k % 2]); t += gap; k += 1
    music.put(pad(ans, nxt - R + .4, .1), R, .55); music.put(sub(ans[0] - 12, nxt - R), R, .28)
    for j, m in enumerate([ans[-1] + 12, ans[-2] + 12, ans[-1] + 7]): music.put(piano(m, 2.5), R + .05 + j * .55, .18)
Q2, R2 = cue["n2a"], cue["n2b"] - .05
quiz(Q2, R2, S["s3"], [40, 47, 52, 55], [41, 48, 57, 60, 64])
# S3: steady pulse, D minor ↔ Bb
for j, ch in enumerate([[50, 57, 62, 65], [46, 53, 58, 62], [50, 57, 62, 65], [45, 52, 57, 61]]):
    seg = (S["s4"] - S["s3"]) / 4; music.put(pad(ch, seg + .5, .5), S["s3"] + j * seg, .42)
for j in range(int((S["s4"] - S["s3"]) / (B / 2))): music.put(pluck([74, 77, 81, 77][j % 4], .3), S["s3"] + j * B / 2, .07, (-.3, .3)[j % 2])
# S4: door lock — low tension, then reveal-ish lift at n4b
music.put(pad([38, 45, 50, 53], cue["n4b"] - S["s4"] + .3, .6), S["s4"], .45); music.put(sub(26, cue["n4b"] - S["s4"]), S["s4"], .25)
music.put(pad([41, 48, 53, 57, 60], S["s5"] - cue["n4b"] + .4, .3), cue["n4b"], .5)
# S5 quiz: landlord line → wait → reveal
Q5, R5 = cue["n5a"], cue["n5b"] - .05
quiz(Q5, R5, S["s6"], [38, 45, 50, 53], [46, 53, 58, 62, 65])
# S6: architectural section — grand, Bb - F - Gm - Eb
for j, ch in enumerate([[46, 53, 58, 62], [41, 53, 57, 60], [43, 50, 55, 58], [39, 51, 55, 58]]):
    seg = (S["s7"] - S["s6"]) / 4; music.put(pad(ch, seg + .6, .6), S["s6"] + j * seg, .5); music.put(piano(ch[-1] + 12, 2.5), S["s6"] + j * seg + .1, .14)
for k in range(int((S["s7"] - S["s6"]) / .25)): music.put(pluck(82 + [0, 5, 7, 12][k % 4], .3) * .5, S["s6"] + k * .25, .05, .4)
# S7: practical, soft pulse
for j, ch in enumerate([[41, 48, 57, 60], [43, 50, 55, 58], [46, 53, 58, 62], [48, 52, 55, 60]]):
    seg = (S["s8"] - S["s7"]) / 4; music.put(pad(ch, seg + .5, .5), S["s7"] + j * seg, .4)
for j in range(int((S["s8"] - S["s7"]) / (B / 2))): music.put(pluck([72, 77, 81, 77][j % 4], .3), S["s7"] + j * B / 2, .06, (-.3, .3)[j % 2])
# S8: warm F major resolve
music.put(pad([41, 48, 57, 60, 64], DUR - S["s8"], 1.2), S["s8"], .5); music.put(sub(29, DUR - S["s8"]), S["s8"], .2)
for k2, (dt, m) in enumerate([(.2, 72), (1.0, 76), (1.8, 77), (2.8, 79), (4.0, 77), (5.2, 72)]): music.put(piano(m, 3), S["s8"] + dt, .2, (-.2, .2)[k2 % 2])

# ---------- sfx ----------
def chime():
    t = tt(.9); return (np.sin(2 * np.pi * 1318 * t) * np.exp(-t * 7) + .7 * np.sin(2 * np.pi * 1760 * t) * np.exp(-np.maximum(0, t - .12) * 6) * (t > .12))
def vibrate():
    t = tt(.5); return np.sin(2 * np.pi * 140 * t) * (np.sin(2 * np.pi * 9 * t) > 0) * .5
def beep(f, d=.12):
    t = tt(d); return np.sign(np.sin(2 * np.pi * f * t)) * .25 * np.minimum(1, (d - t) / .01) * np.minimum(1, t / .003)
def errbeep():                                 # AC / appliance error: 3 descending beeps
    s = np.zeros(int(.75 * SR))
    for j, f in enumerate([1480, 1245, 988]): b = beep(f, .16); i = int(j * .22 * SR); s[i:i + len(b)] += b
    return s
def lockwarn():                                # door lock warning trill
    s = np.zeros(int(.8 * SR))
    for j in range(8): b = beep(2400 if j % 2 else 1900, .07); i = int(j * .09 * SR); s[i:i + len(b)] += b
    return s
def keypress(): return beep(2100, .05) * .8
def click():
    t = tt(.03); n = rng.standard_normal(len(t)); return (n - lp(n, .4)) * np.exp(-t * 200) * .7
def hum(d):
    t = tt(d); return (np.sin(2 * np.pi * 50 * t) + .4 * np.sin(2 * np.pi * 100 * t)) * np.minimum(1, t / .2) * np.minimum(1, (d - t) / .2) * .3
def clunk():
    t = tt(.35); return np.sin(2 * np.pi * (110 + 90 * np.exp(-t * 25)) * t) * np.exp(-t * 16) + .4 * lp(rng.standard_normal(len(t)), .25) * np.exp(-t * 30)
def tick():
    t = tt(.04); return (rng.standard_normal(len(t)) - lp(rng.standard_normal(len(t)), .3)) * np.exp(-t * 180) * .6
def paper():
    t = tt(.45); n = rng.standard_normal(len(t)); return lp(n - lp(n, .05), .5) * np.sin(np.pi * t / .45) * (.6 + .4 * np.sin(2 * np.pi * 23 * t))
def impact():
    t = tt(2.5); s = np.sin(2 * np.pi * np.cumsum(32 + 70 * np.exp(-t * 7)) / SR) * np.exp(-t * 1.5)
    return s + .5 * lp(rng.standard_normal(len(t)), .04) * np.exp(-t * 3)
def riser(d):
    t = tt(d); n = rng.standard_normal(len(t)); hp = n - lp(n, .2); return (hp * (1 - t / d) + fft_lp(n, 2000) * .3 + hp * (t / d)) * (t / d) ** 2 * .35
def whoosh(d=.6):
    t = tt(d); n = rng.standard_normal(len(t)); return (n - lp(n, .15)) * np.sin(np.pi * t / d) ** 2 * .4
def shutter():
    s = np.zeros(int(.2 * SR)); a = click(); s[:len(a)] += a; b = click(); i = int(.07 * SR); s[i:i + len(b)] += b; return s
def mechs(d, n):                                # disassembly: screws + clunks
    for j in range(n): yield j * d / n
# S1 hook: AC remote click → error, washer error, lock warning, phone
fx.put(click(), .15, .5, -.2); fx.put(errbeep(), .35, .32, -.3)
fx.put(errbeep(), 1.25, .3, .3); fx.put(hum(.6), 1.2, .25, .3)
for j in range(4): fx.put(keypress(), 2.0 + j * .1, .3, .2)
fx.put(lockwarn(), 2.42, .3, .2)
fx.put(vibrate(), MSG - .05, .25); fx.put(chime(), MSG, .32, .1)
fx.put(impact() * .7, MSG + .45, .45)
# S2 AC: remote, error, disassembly, quiz riser, reveal impact
fx.put(whoosh(), S["s2"], .3); fx.put(click(), S["s2"] + .4, .5); fx.put(errbeep(), S["s2"] + .6, .3, -.2)
for j, at in enumerate(mechs(1.4, 6)): fx.put(click() if j % 2 else clunk() * .6, cue["n2a"] + .6 + at, .35, (-.3, .3)[j % 2])
fx.put(riser(R2 - Q2 - .3), Q2 + .3, .35)
E2 = end["n2a"]
for j in range(int((R2 - E2) / .25)): fx.put(tick(), E2 + j * .25, .3, .3)
fx.put(impact(), R2, .55)
# S3 washer: door, error, motor hum, split whoosh, overload thumps
fx.put(clunk(), S["s3"] + .2, .35, .3); fx.put(errbeep(), S["s3"] + .9, .3, .3); fx.put(hum(1.5), S["s3"] + .5, .3)
fx.put(whoosh(.8), cue["n3b"] - .4, .35)
for j in range(10): fx.put(clunk() * .5, cue["n3b"] + .4 + j * .4, .3, .4)
# S4 lock: keypad, warning, cover pop, battery pulls, circuit
for j in range(5): fx.put(keypress(), S["s4"] + .1 + j * .11, .3, .2)
fx.put(lockwarn(), S["s4"] + .7, .32, .2)
BAT = cue["n4a"] + .9; PCB = cue["n4b"] + .6
fx.put(click(), BAT - .05, .45); [fx.put(click(), BAT + .15 + j * .08, .35, .2) for j in range(4)]
fx.put(whoosh(.6), PCB - .1, .3); fx.put(clunk() * .6, PCB + .3, .35)
# S5 wallpaper: message, quiz, reveal, then damage tear
fx.put(whoosh(), S["s5"], .3); fx.put(chime(), cue["n5a"] - .05, .22, .1)
fx.put(riser(R5 - cue["n5a"] - .2), cue["n5a"] + .2, .35)
for j in range(int((R5 - end["n5a"]) / .25)): fx.put(tick(), end["n5a"] + j * .25, .3, .3)
fx.put(impact(), R5, .55); fx.put(paper(), cue["n5c"] - .2, .45, .3); fx.put(paper(), cue["n5c"] + .2, .35, .3)
# S6 section: big whoosh + marker pings + check ticks
fx.put(whoosh(1.4), S["s6"] - .3, .45); fx.put(impact() * .4, S["s6"] + .05, .35)
for i in range(4): fx.put(chime() * .5, S["s6"] + .4 + i * .35, .15, (-.4, -.1, .1, .4)[i])
for at in (cue["n6b"] + .1, cue["n6b"] + 1.5, cue["n6b"] + 2.9): fx.put(clunk() * .4, at, .3)
# S7 phone photo + send + papers
fx.put(whoosh(), S["s7"], .3); fx.put(shutter(), cue["n7a"] + .3, .5); fx.put(shutter(), cue["n7a"] + .7, .4)
fx.put(chime(), cue["n7a"] + 1.0, .25, .1)
for at in (cue["n7b"] - .2, cue["n7b"] + .8): fx.put(paper(), at, .35, -.1)
# S8 AC turns on: beep + airflow
fx.put(beep(1760, .18), S["s8"] + .3, .35); fx.put(whoosh(3.0), S["s8"] + .5, .2)
IMP = R2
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
