"""#10 Emotional build score, royalty-free, synthesized to fit timeline.js.

Act 1 (s1-s3): somber D minor strings + soft piano arpeggio.
Act 2 (s4-s5): march drums enter and grow (kick, snare, toms) as students rise.
Act 3 (s6): drums drop to a heartbeat, strings hold tension.
Act 4 (s7b): resolves to F major (hope) with a cymbal swell and full chord.
Writes out/bgm.wav.   Usage: python3 bgm.py   (run after narrate.py)
"""
import json, os, re, wave
import numpy as np

HERE = os.path.dirname(os.path.abspath(__file__))
SR = 44100
BPM = 84
BEAT = 60 / BPM
BAR = BEAT * 4
tl = json.loads(re.search(r"window\.TL = (.*);", open(os.path.join(HERE, "timeline.js")).read(), re.S).group(1))
DUR = tl["duration"]
cue = {l["id"]: l["start"] for l in tl["lines"]}
N = int(DUR * SR)
L = np.zeros(N); R = np.zeros(N)
rng = np.random.default_rng(10)


def put(sig, t, gain=1.0, pan=0.0):
    i = int(t * SR)
    if i >= N or i < 0:
        return
    sig = sig[: N - i] * gain
    L[i:i + len(sig)] += sig * (1 - max(0, pan))
    R[i:i + len(sig)] += sig * (1 + min(0, pan))


def tt(d):
    return np.arange(int(d * SR)) / SR


def hz(m):
    return 440 * 2 ** ((m - 69) / 12)


def strings(notes, d, att=1.5):
    t = tt(d)
    s = 0
    for m in notes:
        for dt in (-0.004, 0, 0.004):
            f = hz(m) * (1 + dt)
            s = s + sum(np.sin(2 * np.pi * f * h * t + h) / h ** 1.3 for h in (1, 2, 3, 4, 5))
    s *= 1 + 0.12 * np.sin(2 * np.pi * 5 * t)
    env = np.minimum(1, t / att) * np.minimum(1, (d - t) / 1.0)
    return s / (3 * len(notes)) * env


def piano(m, d=1.6):
    t = tt(d)
    f = hz(m)
    s = np.sin(2 * np.pi * f * t) + 0.4 * np.sin(2 * np.pi * 2 * f * t) * np.exp(-3 * t) + 0.15 * np.sin(2 * np.pi * 3 * f * t) * np.exp(-6 * t)
    return s * np.exp(-2.2 * t) * np.minimum(1, t / 0.005)


def kick():
    t = tt(0.5)
    return np.sin(2 * np.pi * (95 - 55 * t) * t) * np.exp(-7 * t)


def snare():
    t = tt(0.3)
    return 0.6 * rng.standard_normal(len(t)) * np.exp(-14 * t) + 0.4 * np.sin(2 * np.pi * 190 * t) * np.exp(-20 * t)


def tom(f):
    t = tt(0.6)
    return np.sin(2 * np.pi * (f - 30 * t) * t) * np.exp(-6 * t)


def cymbal(d=2.5, swell=False):
    t = tt(d)
    n = rng.standard_normal(len(t))
    n = n - np.convolve(n, np.ones(6) / 6, mode="same")  # high-pass-ish
    env = (t / d) ** 2 if swell else np.exp(-1.8 * t)
    return n * env


MINOR = [[50, 57, 62, 65], [46, 53, 58, 62], [41, 53, 57, 60], [48, 55, 60, 64]]   # Dm Bb F C
ARP = [[62, 65, 69, 74], [58, 62, 65, 70], [57, 60, 65, 69], [55, 60, 64, 67]]
END = cue["s7b"] - 0.2

# strings + piano through everything until the final resolve
t, k = 0.0, 0
while t < END:
    d = min(BAR * 2, END - t) + 1.0
    put(strings(MINOR[k % 4], d), t, 0.20)
    put(strings([MINOR[k % 4][0] - 12], d), t, 0.24)
    for j in range(16):
        tj = t + j * BEAT / 2
        if tj < END:
            put(piano(ARP[k % 4][j % 4] + (12 if j % 8 >= 4 else 0)), tj, 0.10, pan=0.3 if j % 2 else -0.3)
    t += BAR * 2; k += 1

# Act 2: march drums from the students scene, growing until the court scene
a2, a3 = cue["s4a"] - 0.2, cue["s6a"] - 0.3
t = a2
while t < a3:
    g = 0.35 + 0.65 * (t - a2) / (a3 - a2)
    b = int(round((t - a2) / BEAT)) % 4
    put(kick(), t, 0.55 * g)
    if b in (1, 3):
        put(snare(), t, 0.30 * g)
    if b == 3 and (t - a2) > (a3 - a2) * 0.5:
        put(snare(), t + BEAT / 2, 0.18 * g)
    t += BEAT
for s in (cue["s4a"], cue["s5a"], cue["s5c"]):
    put(cymbal(), s - 0.2, 0.12)
# tom fill into the rally and into the march
for s in (cue["s5a"], cue["s5c"]):
    for i, f in enumerate((160, 130, 100, 80)):
        put(tom(f), s - 0.75 + i * 0.18, 0.4)

# Act 3: heartbeat under the court scene and the question
t = a3
while t < END - 0.5:
    put(kick(), t, 0.35); put(kick(), t + 0.22, 0.22)
    t += BEAT * 2

# Act 4: swell and resolve to F major
put(cymbal(1.8, swell=True), END - 1.8, 0.18)
put(strings([41, 53, 57, 60, 65, 69], DUR - END + 0.5, att=0.3), END, 0.32)
put(kick(), END, 0.8); put(cymbal(3.0), END, 0.16)
for i, m in enumerate([65, 69, 72, 77, 81]):
    put(piano(m, 2.5), END + i * 0.16, 0.14)

mx = max(np.abs(L).max(), np.abs(R).max())
L /= mx; R /= mx
fade = np.minimum(1, (N - np.arange(N)) / (1.0 * SR))
st = (np.stack([L, R], 1) * fade[:, None] * 0.85 * 32767).astype(np.int16)
with wave.open(os.path.join(HERE, "out", "bgm.wav"), "wb") as w:
    w.setnchannels(2); w.setsampwidth(2); w.setframerate(SR); w.writeframes(st.tobytes())
print("bgm", DUR)
