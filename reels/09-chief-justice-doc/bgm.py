"""#09 Restrained orchestral (low strings + timpani), royalty-free background track synthesized to fit timeline.js.

D minor (Dm-Bb-F-C) pad drone, low taiko hits on every scene change, a ticking 8th-note pulse
that enters at the students scene (s3) and builds to the final line, then a held swell.
Writes out/bgm.wav.   Usage: python3 bgm.py   (run after narrate.py)
"""
import json, os, re, wave
import numpy as np

HERE = os.path.dirname(os.path.abspath(__file__))
SR = 44100
BPM = 76
BEAT = 60 / BPM
tl = json.loads(re.search(r"window\.TL = (.*);", open(os.path.join(HERE, "timeline.js")).read(), re.S).group(1))
DUR = tl["duration"]
lines = tl["lines"]
cue = {l["id"]: l["start"] for l in lines}
scene_starts = sorted({l["scene"]: l["start"] for l in reversed(lines)}.values())
N = int(DUR * SR)
L = np.zeros(N); R = np.zeros(N)
rng = np.random.default_rng(8)


def put(sig, t, gain=1.0, pan=0.0):
    i = int(t * SR)
    if i >= N or i + len(sig) <= 0 or i < 0:
        return
    sig = sig[: N - i] * gain
    L[i:i + len(sig)] += sig * (1 - max(0, pan))
    R[i:i + len(sig)] += sig * (1 + min(0, pan))


def tt(d):
    return np.arange(int(d * SR)) / SR


def hz(m):
    return 440 * 2 ** ((m - 69) / 12)


def pad(notes, d):
    t = tt(d)
    s = sum(sum(np.sin(2 * np.pi * hz(m) * h * t * (1 + dt)) / h for h in (1, 2, 3, 4)) * (1 + .15 * np.sin(2 * np.pi * 5.2 * t)) for m in notes for dt in (-0.003, 0, 0.003))
    env = np.minimum(1, t / 2.0) * np.minimum(1, (d - t) / 0.8)
    return s / (3 * len(notes)) * env


def taiko(d=1.2):
    t = tt(d)
    return (np.sin(2 * np.pi * (70 - 30 * t) * t) * np.exp(-4 * t) + 0.3 * rng.standard_normal(len(t)) * np.exp(-40 * t))


def tick(d=0.08):
    t = tt(d)
    return np.sin(2 * np.pi * 2000 * t) * np.exp(-60 * t)


def pulse(m, d):
    t = tt(d)
    s = np.sign(np.sin(2 * np.pi * hz(m) * t)) * 0.5 + np.sin(2 * np.pi * hz(m) * t)
    return s * np.exp(-9 * t)


CHORDS = [[50, 57, 62, 65], [46, 53, 58, 62], [41, 53, 57, 60], [48, 55, 60, 64]]  # Dm Bb F C
BAR = BEAT * 4
t, k = 0.0, 0
while t < DUR:
    put(pad(CHORDS[k % 4], BAR * 2 + 0.8), t, 0.22)
    put(pad([CHORDS[k % 4][0] - 12], BAR * 2 + 0.8), t, 0.25)
    t += BAR * 2; k += 1

for s in [0.0] + scene_starts[1:]:
    put(taiko(), max(0, s - 0.1), 0.6)

# pulse from the students scene, getting louder towards the end
p0 = cue["s4a"]
bass = [38, 34, 41, 36]
t = p0
while t < cue["s7a"] - 0.3:
    grow = 0.25 + 0.55 * (t - p0) / (DUR - p0)
    b = bass[int((t - p0) / (BAR * 2)) % 4]
    put(pulse(b, BEAT / 2), t, 0.13 * grow)
    t += BEAT / 2
# taiko hits on the beat in the last scene
for k in range(4):
    put(taiko(0.9), cue["s7a"] + k * BEAT * 2, 0.4)
# final swell
put(pad([50, 57, 62, 65, 69], 2.5), DUR - 2.6, 0.35)

mx = max(np.abs(L).max(), np.abs(R).max())
L /= mx; R /= mx
fade = np.minimum(1, (N - np.arange(N)) / (0.8 * SR))
st = (np.stack([L, R], 1) * fade[:, None] * 0.8 * 32767).astype(np.int16)
with wave.open(os.path.join(HERE, "out", "bgm.wav"), "wb") as w:
    w.setnchannels(2); w.setsampwidth(2); w.setframerate(SR); w.writeframes(st.tobytes())
print("bgm", DUR)
