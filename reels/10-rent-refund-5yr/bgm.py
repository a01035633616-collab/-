"""Original economic-documentary score, synthesized here (no third-party audio, free for commercial use).

A minor, 80 BPM, Am-F-C-G. Restrained piano + ambient pad + low sub bass.
 - hook/S2: low drone, single-note piano pulse (curiosity, tension)
 - S3: arpeggiated piano builds as the numbers grow, soft heartbeat kick
 - riser into "30년 뒤 7억" -> low impact, full pad + octave piano (climax)
 - S5: sparse piano, long reverb tail (calm ending)
Number cues get a soft glass "tick"; the climax gets a sub impact. Writes out/bgm.wav (48 kHz).
"""
import json, os, re, wave
import numpy as np

HERE = os.path.dirname(os.path.abspath(__file__))
SR = 48000
TL = json.loads(re.search(r"window\.TL = (.*);", open(os.path.join(HERE, "timeline.js")).read(), re.S).group(1))
DUR = TL["duration"]
cue = {l["id"]: l["start"] for l in TL["lines"]}
S2, S3, S4, S5 = cue["n2a"], cue["n3a"], cue["n4b"], cue["n7a"]
N = int(SR * (DUR + .1))
L = np.zeros(N); R = np.zeros(N)
rng = np.random.default_rng(7)

hz = lambda m: 440 * 2 ** ((m - 69) / 12)

def put(sig, at, gain=1.0, pan=0.0):
    i = int(at * SR)
    if i >= N: return
    sig = sig[: N - i] * gain
    L[i:i + len(sig)] += sig * np.sqrt((1 - pan) / 2); R[i:i + len(sig)] += sig * np.sqrt((1 + pan) / 2)

def piano(m, d=3.0, vel=1.0):
    t = np.arange(int(SR * d)) / SR; f = hz(m); s = np.zeros_like(t)
    for k, a in enumerate([1, .45, .22, .12, .07, .04], 1):
        fk = f * k * np.sqrt(1 + .0004 * k * k)                 # slight inharmonicity
        s += a * np.sin(2 * np.pi * fk * t) * np.exp(-t * (1.1 + .9 * k) * (1 + (m - 60) / 60))
    s *= np.minimum(1, t / .004) * vel
    s[-int(SR * .05):] *= np.linspace(1, 0, int(SR * .05))
    return s

def lowpass(x, fc):
    a = np.exp(-2 * np.pi * fc / SR); y = np.empty_like(x); acc = 0.0
    # vectorised one-pole via cumulative trick is awkward; chunked python loop is fine for a few seconds of audio
    for i in range(len(x)):
        acc = (1 - a) * x[i] + a * acc; y[i] = acc
    return y

def pad(ms, d, fc=900, att=1.5):
    t = np.arange(int(SR * d)) / SR; s = np.zeros_like(t)
    for m in ms:
        for det in (-.07, 0, .07):
            f = hz(m + det); s += ((t * f) % 1 * 2 - 1) * .18
    s = lowpass(s, fc)
    env = np.minimum(1, t / att) * np.minimum(1, (d - t) / 1.2).clip(0)
    return s * env / len(ms)

def sub(m, d):
    t = np.arange(int(SR * d)) / SR
    return np.sin(2 * np.pi * hz(m) * t) * np.minimum(1, t / .3) * np.minimum(1, (d - t) / .6).clip(0)

def tick():
    t = np.arange(int(SR * .5)) / SR
    return (np.sin(2 * np.pi * 2093 * t) * .6 + np.sin(2 * np.pi * 3136 * t) * .3) * np.exp(-t * 14)

def impact():
    t = np.arange(int(SR * 3)) / SR
    boom = np.sin(2 * np.pi * (34 + 40 * np.exp(-t * 6)) * t) * np.exp(-t * 1.4)
    air = lowpass(rng.standard_normal(len(t)) * np.exp(-t * 3), 1200) * .5
    return boom + air

def riser(d):
    t = np.arange(int(SR * d)) / SR
    noise = rng.standard_normal(len(t))
    out = np.zeros_like(t); seg = int(SR * .05)
    for i in range(0, len(t), seg):                      # sweep the filter upward
        fc = 300 + 5000 * (i / len(t)) ** 2
        out[i:i + seg] = lowpass(noise[i:i + seg], fc)
    return out * (t / d) ** 2 * .6

BEAT = 60 / 80; BAR = BEAT * 4
PROG = [(57, [57, 60, 64]), (53, [53, 57, 60]), (48, [55, 60, 64]), (55, [55, 59, 62])]   # Am F C G (root, triad)

# --- intro tension: drone + heartbeat-like piano pulse on A
put(pad([45, 52], S3 + .5, fc=500, att=2.5), 0, .45)
put(sub(33, S3 + .3), 0, .25)
t = 0.15
while t < S3 - .2:
    put(piano(69, 2.0, .45), t, .5, .08); put(piano(57, 2.0, .3), t + BEAT * 2, .5, -.08)
    t += BAR / 2 if t > S2 else BAR / 2

# --- S3: arpeggios grow with the numbers
bar = 0; t = S3 - .05
while t < S4 - BEAT:
    root, tri = PROG[bar % 4]
    put(pad([root - 12] + tri, BAR + 1.2, fc=1100, att=.8), t, .8)
    put(sub(root - 24, BAR), t, .45)
    notes = tri + [tri[0] + 12, tri[1] + 12, tri[0] + 12, tri[2], tri[1]]
    for k in range(8):
        at = t + k * BEAT / 2
        if at < S4 - BEAT: put(piano(notes[k] + 12, 2.2, .5 + .04 * bar), at, .55, (-.35, .35)[k % 2])
    for b in range(4):
        at = t + b * BEAT
        if at < S4 - BEAT:
            k = np.arange(int(SR * .25)) / SR
            put(np.sin(2 * np.pi * (55 + 30 * np.exp(-k * 30)) * k) * np.exp(-k * 18), at, .35 * min(1, bar / 2 + .3))
    t += BAR; bar += 1

# --- climax: riser -> impact on "그리고 30년 뒤" -> full chords
put(riser(1.6), S4 - 1.6, .55)
put(impact(), S4 - .02, .9)
t = S4; k = 0
while t < S5 - .3:
    root, tri = PROG[k % 4]
    put(pad([root - 12] + tri + [tri[2] + 12], BAR + 1.5, fc=1800, att=.4), t, 1.0)
    put(sub(root - 24, BAR), t, .6)
    for j, m in enumerate([tri[0] + 12, tri[2] + 12, tri[1] + 24, tri[2] + 12]):
        put(piano(m, 2.6, .55), t + j * BEAT, .55, (-.3, .3)[j % 2])
    t += BAR; k += 1

# --- ending: sparse piano, resolves on Am(add9) with a long tail
for j, m in enumerate([69, 64, 72, 71]):
    put(piano(m, 3.5, .5), S5 + j * BEAT * 1.5, .5, (-.25, .25)[j % 2])
put(pad([45, 57, 60, 64, 71], DUR - S5 + .3, fc=700, att=1.0), S5 - .1, .7)
put(piano(45, 4.0, .6), DUR - 3.2, .55); put(piano(64, 4.0, .4), DUR - 3.2, .5); put(piano(71, 4.0, .35), DUR - 3.2, .45)

# --- number cues
for c in ("n3a", "n3b", "n4a", "n5b", "n6a", "n6b"):
    put(tick(), cue[c] - .05, .2, .1)
put(impact(), 0.0, .75)                       # low hook impact on the first frame
put(tick(), cue["n1b"] + 1.6, .25)

# --- simple stereo reverb (decaying-noise IR via FFT convolution)
ir_t = np.arange(int(SR * 2.2)) / SR
def verb(x, seed):
    ir = np.random.default_rng(seed).standard_normal(len(ir_t)) * np.exp(-ir_t * 2.6); ir[0] = 0
    ir /= np.sqrt((ir ** 2).sum())                       # unit-energy IR
    n = 1 << int(np.ceil(np.log2(len(x) + len(ir))))
    return np.fft.irfft(np.fft.rfft(x, n) * np.fft.rfft(ir, n), n)[: len(x)] * .3
Lw, Rw = L + verb(L, 1), R + verb(R, 2)

mix = np.stack([Lw, Rw], 1)
fade = int(SR * 1.5); mix[-fade:] *= np.linspace(1, 0, fade)[:, None]
mix = np.tanh(mix / (np.abs(mix).max() + 1e-9) * 1.4) * .8
with wave.open(os.path.join(HERE, "out", "bgm.wav"), "w") as w:
    w.setnchannels(2); w.setsampwidth(2); w.setframerate(SR)
    w.writeframes((mix * 32767).astype("<i2").tobytes())
print(f"bgm {DUR}s  climax (142.8만) at {S4:.2f}s")
