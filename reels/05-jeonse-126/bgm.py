"""Synthesize an upbeat, royalty-free background track that fits timeline.js.

124 BPM house-pop groove in F (Dm-Bb-F-C): four-on-the-floor kick, claps, hats, offbeat bass,
plucky chord stabs and a marimba hook. Drops out for a beat right before the punchlines
(480만 원 / 부모님 소득 / 저장 꾹) and hits a crash on them. Writes out/bgm.wav.
Usage: python3 bgm.py   (run after narrate.py)
"""
import json, os, re, wave
import numpy as np

HERE = os.path.dirname(os.path.abspath(__file__))
SR = 44100
BPM = 124
BEAT = 60 / BPM
S16 = BEAT / 4
BAR = BEAT * 4

tl = json.loads(re.search(r"window\.TL = (.*);", open(os.path.join(HERE, "timeline.js")).read(), re.S).group(1))
DUR = tl["duration"]
cue = {l["id"]: l["start"] for l in tl["lines"]}
N = int(DUR * SR)
rng = np.random.default_rng(7)

L = np.zeros(N); R = np.zeros(N)


def put(sig, t, gain=1.0, pan=0.0):
    i = int(t * SR)
    if i >= N or i + len(sig) <= 0:
        return
    sig = sig[: N - i] * gain
    L[i:i + len(sig)] += sig * (1 - max(0, pan))
    R[i:i + len(sig)] += sig * (1 + min(0, pan))


def tt(d):
    return np.arange(int(d * SR)) / SR


def hz(m):
    return 440 * 2 ** ((m - 69) / 12)


def kick():
    t = tt(.32)
    f = 45 + 110 * np.exp(-t * 28)
    s = np.sin(2 * np.pi * np.cumsum(f) / SR) * np.exp(-t * 9)
    s[:60] += np.linspace(.6, 0, 60)  # click
    return np.tanh(s * 1.6)


def hp(x):  # crude high-pass: first difference
    return np.diff(x, prepend=0)


def clap():
    t = tt(.22)
    n = hp(rng.standard_normal(len(t)))
    env = np.exp(-t * 22)
    for d in (0.0, .012, .024):
        env += (t >= d) * np.exp(-np.clip(t - d, 0, None) * 160) * .7
    return n * env * .35


def hat(open_=False):
    t = tt(.18 if open_ else .05)
    return hp(hp(rng.standard_normal(len(t)))) * np.exp(-t * (18 if open_ else 70)) * .07


def crash():
    t = tt(1.6)
    return hp(rng.standard_normal(len(t))) * np.exp(-t * 3.5) * .07


def saw(m, d, harm=10, decay=6.0):
    t = tt(d)
    f = hz(m)
    s = sum(np.sin(2 * np.pi * f * k * t) / k for k in range(1, harm + 1) if f * k < 9000)
    env = np.minimum(1, t / .005) * np.exp(-t * decay)
    return s * env


def marimba(m, d=.35):
    t = tt(d)
    f = hz(m)
    s = np.sin(2 * np.pi * f * t) + .35 * np.sin(2 * np.pi * f * 4 * t) * np.exp(-t * 30)
    return s * np.minimum(1, t / .002) * np.exp(-t * 11)


PROG = [  # (bass root, chord voicing) — F major, vi-IV-I-V (Dm-Bb-F-C)
    (50, [62, 65, 69]),  # Dm
    (46, [62, 65, 70]),  # Bb
    (53, [60, 65, 69]),  # F
    (48, [60, 64, 67]),  # C
]
STABS = [0, 3, 6, 10, 12]
BASS = [2, 6, 10, 14]
HOOK = [(0, 2), (2, 1), (4, 0), (6, 1), (7, 2), (10, 1), (12, 0), (14, 3)]  # (16th, chord-tone index; 3 = octave root)

# breaks: silence the groove for a beat before each punchline, crash on the hit
hits = [cue["s3b"], cue["s5a"]]
end_hit = cue["s6c"]  # ending chord lands on "저장 꾹!"

t = 0.0
bar = 0
while t < end_hit:
    root, chord = PROG[bar % 4]
    for s in range(16):
        at = t + s * S16
        if at >= end_hit:
            break
        if any(h - BEAT * .9 <= at < h for h in hits):
            continue  # the "breath" before a punchline
        if s % 4 == 0:
            put(kick(), at, .9)
        if s in (4, 12):
            put(clap(), at, .8, .1)
        if s % 2 == 0:
            put(hat(), at, .7 if s % 4 else .4, -.3)
        if s % 4 == 2:
            put(hat(True), at, .6, .3)
        if s in BASS:
            put(saw(root, S16 * 1.8, harm=6, decay=7), at, .22)
        if s in STABS:
            for k, m in enumerate(chord):
                put(saw(m, .3, harm=8, decay=13), at, .07, (-.4, 0, .4)[k])
        if bar >= 1:  # hook comes in after the first bar
            for pos, idx in HOOK:
                if pos == s:
                    m = (chord[idx] if idx < 3 else chord[0] + 12) + 12
                    put(marimba(m), at, .16, .2 if s % 4 else -.2)
    t += BAR
    bar += 1

for h in hits:
    put(crash(), h, 1, 0)
    put(kick(), h, 1)
# ending: big C chord + crash, ring out
put(kick(), end_hit, 1); put(crash(), end_hit, 1.2)
for k, m in enumerate([41, 53, 57, 60, 65]):
    put(saw(m, 1.4, harm=8, decay=2.5), end_hit, .09, (-.3, -.15, 0, .15, .3)[k])

st = np.stack([L, R], 1)
fade = int(.25 * SR)
st[-fade:] *= np.linspace(1, 0, fade)[:, None]
st = np.tanh(st / np.abs(st).max() * 1.2) * .89
with wave.open(os.path.join(HERE, "out", "bgm.wav"), "wb") as w:
    w.setnchannels(2); w.setsampwidth(2); w.setframerate(SR)
    w.writeframes((st * 32767).astype("<i2").tobytes())
print(f"bgm {DUR}s, {bar} bars, breaks at {[round(h, 2) for h in hits]}")
