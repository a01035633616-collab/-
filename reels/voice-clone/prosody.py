"""Widen intonation of a converted voice line (keeps timbre), via WORLD analysis/resynthesis.
usage: python3 prosody.py in.wav out.wav [expand=1.6] [shift_semitones=1.0]
"""
import sys, warnings
warnings.filterwarnings("ignore")
import numpy as np, librosa, soundfile as sf, pyworld as pw

def process(inp, out, expand=1.6, shift=1.0, sr=22050):
    y, _ = librosa.load(inp, sr=sr)
    y = y.astype(np.float64)
    f0, t = pw.harvest(y, sr, f0_floor=60, f0_ceil=450, frame_period=5.0)
    f0 = pw.stonemask(y, f0, t, sr)
    sp = pw.cheaptrick(y, f0, t, sr)
    ap = pw.d4c(y, f0, t, sr)
    v = f0 > 0
    lf = np.zeros_like(f0)
    lf[v] = np.log2(f0[v])
    med = np.median(lf[v])
    # smooth slow trend so expansion acts on melody, not jitter
    new = lf.copy()
    new[v] = med + (lf[v] - med) * expand + shift / 12.0
    f0n = np.where(v, 2 ** new, 0.0)
    f0n = np.clip(f0n, 0, 420)
    yo = pw.synthesize(f0n, sp, ap, sr, frame_period=5.0)
    yo = yo / (np.abs(yo).max() + 1e-9) * 0.9
    sf.write(out, yo.astype(np.float32), sr)

if __name__ == "__main__":
    a = sys.argv
    process(a[1], a[2], float(a[3]) if len(a) > 3 else 1.6, float(a[4]) if len(a) > 4 else 1.0)
