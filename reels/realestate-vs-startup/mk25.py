s = open('render24.py').read()
def rep(a, b):
    global s
    assert a in s, a[:80]; s = s.replace(a, b)

rep('from lib3 import *', 'from lib3 import *\nfrom referee import draw_referee, speech')
# timeline with referee calls before round 1 (k=1) and verdict (k=4)
rep('''clips = []; t = LEAD
for i in range(1, NL + 1):
    sr, d = wav_read(f"{D}/g15/n{i}.wav")
    clips.append((t, len(d) / sr, d, sr)); t += len(d) / sr + GAP''', '''REF_FILES = {1: ("fight", "레디, 파이트!"), 4: ("judge", "판정!")}
REF = {}   # k -> (start, dur, data, text)
clips = []; t = LEAD
for i in range(1, NL + 1):
    k = i - 1
    if k in REF_FILES:
        rsr, rd = wav_read(f"{D}/ref/{REF_FILES[k][0]}.wav")
        t += 0.1
        REF[k] = (t, len(rd) / rsr, rd, REF_FILES[k][1]); t += len(rd) / rsr + 0.25
    sr, d = wav_read(f"{D}/g15/n{i}.wav")
    clips.append((t, len(d) / sr, d, sr)); t += len(d) / sr + GAP''')
rep('BND = [0.0] + [S[k][0] - 0.06 for k in range(1, NL)] + [TOTAL]',
    'BND = [0.0] + [(REF[k][0] - 0.12 if k in REF else S[k][0] - 0.06) for k in range(1, NL)] + [TOTAL]')
# notes moved down a bit to make room for the referee's feet
rep('ys = [1470] if len(lines) == 1 else [1445, 1492]', 'ys = [1512] if len(lines) == 1 else [1496, 1536]')
# referee drawing helpers
rep('def render(fi):', '''def ref_pose(t, k):
    if k in REF and REF[k][0] - 0.1 <= t < REF[k][0] + REF[k][1] + 0.2:
        return "call"
    if k in (2, 3) and S[k][0] - 0.1 <= t < S[k][0] + 0.55:
        return "whistle"
    if k == 4:
        return "hands_up"
    if k == 5:
        return "cheer"
    return "idle"

def ref_bubble(fr, t, k):
    if k in REF:
        st, du, _, txt = REF[k]
        if st - 0.05 <= t < st + du + 0.35:
            a = clamp01((t - st + 0.05) / 0.12)
            speech(fr, txt, 540, 1075, a, 64 if k == 1 else 78)
    if k in (2, 3) and S[k][0] - 0.05 <= t < S[k][0] + 0.55:
        speech(fr, "삐익!", 610, 1110, 1, 46, (40, 40, 50))

def render(fi):''')
rep('''    if k == 0: intro(fr, t)
    else: fighters(fr, t, k)''', '''    if k == 0: intro(fr, t)
    else:
        fighters(fr, t, k)
        draw_referee(fr, t, ref_pose(t, k), 540, 1478, 0.8, clamp01((t - BND[1]) / 0.3))''')
rep('''    overlay(fr, t, k)
''', '''    overlay(fr, t, k)
    if k >= 1: ref_bubble(fr, t, k)
''')
# referee voice + whistle SFX
rep('''    for (st, du, d, sr) in clips:
        i0 = int(st * SR); voice[i0:i0 + len(d)] += d[:N - i0]''', '''    for (st, du, d, sr) in clips:
        i0 = int(st * SR); voice[i0:i0 + len(d)] += d[:N - i0]
    for k_, (st, du, d, txt) in REF.items():
        i0 = int(st * SR); voice[i0:i0 + len(d)] += 1.1 * d[:N - i0]''')
rep('    add(sfx, tap, T_TAP, 0.8)', '''    tw_ = np.arange(int(0.45 * SR)) / SR
    whistle_ref = (np.sin(2 * np.pi * 2900 * tw_) * (0.6 + 0.4 * np.sin(2 * np.pi * 38 * tw_))) * np.minimum(1, tw_ / 0.02) * np.exp(-tw_ * 2.5)
    for k_ in REF: add(sfx, whistle_ref, REF[k_][0] - 0.35, 0.28)
    for k_ in (2, 3): add(sfx, whistle_ref, S[k_][0] - 0.05, 0.25)
    add(sfx, tap, T_TAP, 0.8)''')
rep("rrect(fr, (W / 2 - bw / 2, 1600 - 50, W / 2 + bw / 2, 1600 + 50), 26, (0, 0, 0, int(160 * a)))", "rrect(fr, (W / 2 - bw / 2, 1622 - 50, W / 2 + bw / 2, 1622 + 50), 26, (0, 0, 0, int(160 * a)))")
rep("    paste(fr, im, W / 2, 1600, 1, a)", "    paste(fr, im, W / 2, 1622, 1, a)")
s = s.replace('mix24.wav', 'mix25.wav').replace('reel24.mp4', 'reel25.mp4').replace('p24_{s}', 'p25_{s}')
open('render25.py', 'w').write(s)
