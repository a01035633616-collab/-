import sys, os, math, random, wave, subprocess
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from common import *

D = os.path.dirname(os.path.abspath(__file__))
random.seed(3)
BLUE = (80, 160, 255)
GREEN = (90, 230, 120)

# ---------- timeline ----------
def wav_read(p):
    with wave.open(p) as w:
        sr = w.getframerate(); n = w.getnframes()
        d = np.frombuffer(w.readframes(n), dtype=np.int16).astype(np.float32) / 32768
    return sr, d

LEAD, GAP, TAIL = 0.15, 0.1, 0.8
clips = []; t = LEAD
for i in range(1, 8):
    sr, d = wav_read(f"{D}/b/f{i}.wav")
    clips.append((t, len(d) / sr, d, sr)); t += len(d) / sr + GAP
TOTAL = t - GAP + TAIL
NF = int(TOTAL * FPS)
S = [(c[0], c[0] + c[1]) for c in clips]
BND = [0.0] + [S[k][0] - 0.06 for k in range(1, 7)] + [TOTAL]
print("total", TOTAL, [round(a, 2) for a, b in S])
def dur(k): return S[k][1] - S[k][0]

# ---------- events (absolute times) ----------
T_FIGHT = S[1][0] + dur(1) * 0.72
T_P1 = S[2][0] + 0.55                      # 전세 punches 월세
T_C = [S[3][0] + dur(3) * f for f in (0.45, 0.62, 0.78)]   # 월세 combo on 전세
T_TW = [S[5][0] + 0.45, S[5][0] + dur(5) * 0.5, S[5][0] + dur(5) * 0.8]

def hp_at(t):
    # returns (jeonse, wolse) hp 0..100
    j, w = 100.0, 100.0
    w -= 45 * ease_out((t - T_P1) / 0.4)
    for i, tc in enumerate(T_C): j -= 17 * ease_out((t - tc) / 0.25)
    j -= 10 * ease_out((t - T_TW[0]) / 0.3)
    j -= 8 * ease_out((t - T_TW[1]) / 0.3)
    w += 12 * ease_out((t - T_TW[2]) / 0.4)
    return j, w

def last_hit(t, who):
    ts = [T_P1] if who == "w" else T_C + T_TW[:2]
    ps = [x for x in ts if x <= t]
    return t - max(ps) if ps else 99

# ---------- character ----------
def house(fr, cx, cy, body, roof, face, label, facing, punch=0.0, s=1.0, rot=0):
    """facing=+1 faces right. punch 0..1 extends front glove."""
    Wc, Hc = 520, 560
    im = Image.new("RGBA", (Wc, Hc), (0, 0, 0, 0)); d = ImageDraw.Draw(im)
    ox = Wc // 2
    # body
    d.rounded_rectangle((ox - 135, 200, ox + 135, 470), 26, fill=body, outline=(20, 20, 20), width=7)
    d.polygon([(ox - 175, 215), (ox, 60), (ox + 175, 215)], fill=roof, outline=(20, 20, 20))
    d.line([(ox - 175, 215), (ox, 60), (ox + 175, 215), (ox - 175, 215)], fill=(20, 20, 20), width=7, joint="curve")
    # chimney
    d.rectangle((ox + 70, 85, ox + 110, 160), fill=roof, outline=(20, 20, 20), width=6)
    # legs
    for lx in (-60, 60):
        d.rounded_rectangle((ox + lx - 22, 462, ox + lx + 22, 530), 10, fill=(30, 30, 30))
        d.ellipse((ox + lx - 40, 510, ox + lx + 40, 545), fill=(30, 30, 30))
    # face
    ey = 262
    if face == "hurt":
        for ex in (-55, 55):
            d.line((ox + ex - 22, ey - 22, ox + ex + 22, ey + 22), fill=(20, 20, 20), width=10)
            d.line((ox + ex - 22, ey + 22, ox + ex + 22, ey - 22), fill=(20, 20, 20), width=10)
        d.ellipse((ox - 26, 318, ox + 26, 368), fill=(60, 10, 10), outline=(20, 20, 20), width=5)
    elif face == "happy":
        for ex in (-55, 55):
            d.arc((ox + ex - 28, ey - 20, ox + ex + 28, ey + 30), 200, 340, fill=(20, 20, 20), width=10)
        d.chord((ox - 50, 300, ox + 50, 375), 0, 180, fill=(60, 10, 10), outline=(20, 20, 20), width=5)
    else:  # angry
        for ex in (-55, 55):
            d.ellipse((ox + ex - 26, ey - 22, ox + ex + 26, ey + 30), fill=WHITE, outline=(20, 20, 20), width=5)
            px = ox + ex + 8 * facing
            d.ellipse((px - 11, ey - 2, px + 11, ey + 20), fill=(20, 20, 20))
            sgn = 1 if ex < 0 else -1
            d.line((ox + ex - 32, ey - 40 - 12 * sgn, ox + ex + 32, ey - 40 + 12 * sgn), fill=(20, 20, 20), width=11)
        d.line((ox - 36, 340, ox + 36, 340), fill=(20, 20, 20), width=9)
    if facing < 0: im = im.transpose(Image.FLIP_LEFT_RIGHT)
    lab = text_img(label, 62, fill=(25, 20, 10), shadow=False)
    im.alpha_composite(lab, (ox - lab.width // 2, 462 - lab.height + 12))
    # gloves on frame
    paste(fr, im, cx, cy, s, 1, rot)
    gl = 70 * s
    back = (cx - facing * 165 * s, cy + 10 * s)
    front = (cx + facing * (165 + 230 * punch) * s, cy - 5 * s - 25 * punch * s)
    lay = Image.new("RGBA", fr.size, (0, 0, 0, 0)); dd = ImageDraw.Draw(lay)
    for (gx, gy) in (back, front):
        dd.ellipse((gx - gl, gy - gl, gx + gl, gy + gl), fill=(220, 30, 40), outline=(20, 20, 20), width=6)
        dd.ellipse((gx - gl * 0.45, gy - gl * 0.6, gx - gl * 0.05, gy - gl * 0.2), fill=(255, 140, 140))
    fr.alpha_composite(lay)

def punch_curve(t, t0):
    x = t - t0
    if x < -0.12 or x > 0.35: return 0
    if x < 0: return ease_out((x + 0.12) / 0.12)
    return 1 - clamp01((x - 0.08) / 0.27)

def star_burst(fr, cx, cy, r, col, a=1.0, n=12, rot=0):
    pts = []
    for i in range(n * 2):
        ang = rot + i * math.pi / n
        rr = r if i % 2 == 0 else r * 0.5
        pts.append((cx + rr * math.cos(ang), cy + rr * math.sin(ang)))
    lay = Image.new("RGBA", fr.size, (0, 0, 0, 0))
    ImageDraw.Draw(lay).polygon(pts, fill=col + (int(255 * a),), outline=(20, 20, 20, int(255 * a)))
    fr.alpha_composite(lay)

def dmg(fr, t, t0, txt, x, y, col=RED, sz=96, rise=120):
    x_ = t - t0
    if x_ < 0 or x_ > 2.2: return
    a = 1 if x_ < 1.6 else 1 - (x_ - 1.6) / 0.6
    paste(fr, text_img(txt, sz, fill=col if col != "gold" else "gold", stroke=7, stroke_fill=WHITE if col != WHITE else (0, 0, 0)),
          x, y - rise * ease_out(x_ / 0.8), pop(t, t0, 0.22), a)

def hp_bars(fr, t):
    j, w = hp_at(t)
    for side, val, name, col in ((0, j, "전세", GOLD[1]), (1, w, "월세", BLUE)):
        x0 = 50 if side == 0 else 610; x1 = x0 + 420
        rrect(fr, (x0, 300, x1, 350), 14, (20, 20, 20, 230), (230, 230, 230, 255), 4)
        fw = (x1 - x0 - 12) * clamp01(val / 100)
        c = col if val > 35 else RED
        if fw > 2:
            if side == 0: rrect(fr, (x0 + 6, 306, x0 + 6 + fw, 344), 10, c + (255,))
            else: rrect(fr, (x1 - 6 - fw, 306, x1 - 6, 344), 10, c + (255,))
        paste(fr, text_img(name, 50, fill=WHITE, stroke=4, stroke_fill=(0, 0, 0)), (x0 + 60) if side == 0 else (x1 - 60), 395, 1, 1)
    paste(fr, text_img("VS", 64, fill=RED, stroke=5, stroke_fill=WHITE), W / 2, 325, 1, 1)

CAPS = [
    "전세 vs 월세, 진짜 뭐가 이득일까?",
    "오늘 결판 냅니다. FIGHT!",
    "월세 150 × 12개월 = 1년 1,800만 원 순삭",
    "전세 5억 묶인 기회비용, 4%면 연 2,000만 원",
    "판정 기준 3.6% (세후) · 예금이면 세전 약 4.3%",
    "변수: 대출 이자 · 보증금 리스크 · 월세 세액공제",
    "당신의 승자는? 전세 1 · 월세 2 댓글로!",
]
def caption(fr, t, k):
    a = clamp01((t - S[k][0] + 0.1) / 0.12)
    if a <= 0: return
    im = text_img(CAPS[k], 50, fill=WHITE, stroke=6, stroke_fill=(0, 0, 0), shadow=False)
    if im.width > W - 80: im = im.resize((W - 80, int(im.height * (W - 80) / im.width)), Image.LANCZOS)
    bw = im.width + 20
    rrect(fr, (W / 2 - bw / 2, 1560 - 52, W / 2 + bw / 2, 1560 + 52), 26, (0, 0, 0, int(150 * a)))
    paste(fr, im, W / 2, 1560, 1, a)

JX, WX, CY = 285, 795, 1180
J_BODY, J_ROOF = (245, 205, 110), (200, 140, 40)
W_BODY, W_ROOF = (150, 200, 255), (60, 110, 220)

def fighters(fr, t, k):
    # positions + idle bob
    bob = 14 * math.sin(t * 7)
    jx, wx = JX, WX
    if k == 0:
        e = ease_out((t - 0.1) / 0.45)
        jx = -300 + (JX + 300) * e; wx = W + 300 - (W + 300 - WX) * e
    jf = "angry"; wf = "angry"
    jp = 0; wp = 0
    jp = max(jp, punch_curve(t, T_P1))
    for tc in T_C: wp = max(wp, punch_curve(t, tc))
    lj, lw = last_hit(t, "j"), last_hit(t, "w")
    if lj < 0.6: jf = "hurt"
    if lw < 0.9: wf = "hurt"
    if k == 4:  # judge scene: both nervous / look at camera
        jf = wf = "angry"
    if k == 5 and t > T_TW[2]: wf = "happy"
    if k == 6:
        j, w = hp_at(t)
        jf = "angry"; wf = "happy"
    jsh = (random.uniform(-14, 14) if lj < 0.25 else 0) - (40 * max(0, 1 - lj / 0.3))
    wsh = (random.uniform(-14, 14) if lw < 0.25 else 0) + (40 * max(0, 1 - lw / 0.3))
    s = 1.12
    house(fr, jx + jsh, CY + bob, J_BODY, J_ROOF, jf, "전세", +1, jp, s, rot=(6 if lj < 0.3 else 0))
    house(fr, wx + wsh, CY - bob, W_BODY, W_ROOF, wf, "월세", -1, wp, s, rot=(-6 if lw < 0.3 else 0))
    # impact bursts
    if 0 <= t - T_P1 < 0.25:
        star_burst(fr, WX - 160, CY - 30, 120, (255, 230, 60), 1, rot=t * 6)
    for tc in T_C:
        if 0 <= t - tc < 0.2: star_burst(fr, JX + 160, CY - 30, 110, (255, 230, 60), 1, rot=t * 6)
    for tc in T_TW[:2]:
        if 0 <= t - tc < 0.25: star_burst(fr, JX, CY - 120, 150, (255, 80, 60), 1, rot=t * 5)

def overlay(fr, t, k):
    lt = t - S[k][0]; dk = dur(k)
    if k == 0:
        paste(fr, text_img("전세 vs 월세", 140, glow=(255, 190, 80)), W / 2, 560, pop(lt, 0.0), clamp01(lt / 0.08))
        paste(fr, text_img("뭐가 이득?", 170, fill=WHITE, stroke=10, stroke_fill=RED), W / 2, 760,
              pop(lt, 1.15) * (1 + 0.05 * math.sin(lt * 14)), clamp01((lt - 1.15) / 0.06), rot=-4)
        for i, (qx, qy) in enumerate(((140, 720), (950, 640), (900, 860))):
            if lt > 1.3 + i * 0.12:
                paste(fr, text_img("?", 120, fill=RED, stroke=5, stroke_fill=WHITE), qx, qy + 10 * math.sin(lt * 8 + i),
                      pop(lt, 1.3 + i * 0.12), 1, rot=15 * math.sin(lt * 5 + i))
    elif k == 1:
        paste(fr, text_img("ROUND 1", 110, fill=WHITE, stroke=6, stroke_fill=(0, 0, 0)), W / 2, 560, pop(lt, 0), 1)
        tf = T_FIGHT - S[1][0]
        if lt > tf:
            s = 1 + 1.5 * (1 - ease_out((lt - tf) / 0.18))
            paste(fr, text_img("FIGHT!", 230, fill=RED, stroke=10, stroke_fill=WHITE, glow=(255, 40, 40)), W / 2, 760, s, 1, rot=-5)
    elif k == 2:
        paste(fr, text_img("월세 150만 × 12", 90, fill=WHITE, stroke=5, stroke_fill=(0, 0, 0)), W / 2, 560, pop(lt, 0), 1)
        dmg(fr, t, T_P1 + 0.05, "-1,800만/년", WX, 820, RED, 100)
        if lt > dk * 0.75:
            paste(fr, text_img("아프다!!", 110, fill=WHITE, stroke=8, stroke_fill=BLUE), W / 2 + 180, 700, pop(lt, dk * 0.75), 1, rot=8)
    elif k == 3:
        paste(fr, text_img("전세금 5억 묶임", 90, glow=(255, 190, 80)), W / 2, 520, pop(lt, 0), 1)
        paste(fr, text_img("굴렸으면? (세후)", 60, fill=(230, 230, 230)), W / 2, 630, pop(lt, 0.3), clamp01((lt - 0.3) / 0.1))
        for i, (tc, tx) in enumerate(zip(T_C, ["-1,000만 (2%)", "-1,500만 (3%)", "-2,000만 (4%)"])):
            dmg(fr, t, tc + 0.03, tx, JX + 10, 740 + i * 80, RED, 62 + i * 8, rise=0)
        tc3 = T_C[2] + 0.35
        if t > tc3:
            paste(fr, text_img("역전!", 160, fill=WHITE, stroke=9, stroke_fill=RED, glow=(255, 40, 40)), WX, 790,
                  pop(t, tc3), 1, rot=-7)
    elif k == 4:
        rrect(fr, (90, 450, 990, 920), 34, (10, 10, 14, 225), GOLD[1] + (255,), 5)
        paste(fr, text_img("심판 판정 기준", 64, fill=WHITE), W / 2, 535, pop(lt, 0), 1)
        v = 3.6 * ease_out(lt / 0.8)
        paste(fr, text_img(f"{v:.1f}%", 190, glow=(255, 190, 80)), W / 2, 680, 1 + (0.05 * math.sin(lt * 10) if lt > 0.8 else 0), 1)
        if lt > dk * 0.5:
            a = pop(lt, dk * 0.5)
            paste(fr, text_img("이보다 많이 벌면 → 월세 승", 52, fill=BLUE, stroke=3, stroke_fill=WHITE), W / 2, 790, a, 1)
        if lt > dk * 0.75:
            paste(fr, text_img("※ 예금만으로 넘기기 쉽지 않은 숫자", 44, fill=RED, stroke=3, stroke_fill=WHITE), W / 2, 870, pop(lt, dk * 0.75), 1)
    elif k == 5:
        if lt < 0.35:
            fr.alpha_composite(Image.new("RGBA", (W, H), (255, 255, 255, int(200 * (1 - lt / 0.35) * (lt * 30 % 2 > 1)))))
        paste(fr, text_img("변수 등장!", 150, fill=WHITE, stroke=9, stroke_fill=RED, glow=(255, 40, 40)), W / 2, 560,
              pop(lt, 0) * (1 + 0.04 * math.sin(lt * 16)), 1, rot=-3)
        dmg(fr, t, T_TW[0], "대출 이자!", JX + 20, 800, RED, 84, rise=60)
        dmg(fr, t, T_TW[1], "보증금 리스크!", JX + 60, 890, RED, 74, rise=60)
        dmg(fr, t, T_TW[2], "+세액공제(조건부)", WX - 40, 820, GREEN, 62)
    elif k == 6:
        paste(fr, text_img("당신의 승자는?", 130, glow=(255, 190, 80)), W / 2, 540, pop(lt, 0), 1)
        for i, (num, x) in enumerate((("1", JX), ("2", WX))):
            t0 = 0.6 + i * 0.3
            if lt > t0:
                star_burst(fr, x, 700, 100, (255, 220, 70) if i == 0 else BLUE, 1, n=10, rot=lt * 1.5 * (1 if i else -1))
                paste(fr, text_img(num, 140, fill=WHITE, stroke=7, stroke_fill=(0, 0, 0)), x, 695,
                      pop(lt, t0) * (1 + 0.07 * math.sin(lt * 9 + i * 3)), 1)
        if lt > 1.7:
            paste(fr, text_img("댓글로 숫자 고!", 72, fill=WHITE, stroke=6, stroke_fill=(0, 0, 0)), W / 2, 840, pop(lt, 1.7), 1)
        if lt > 2.6:
            a = pop(lt, 2.6)
            rrect(fr, (W / 2 - 280 * a, 1440 - 50 * a, W / 2 + 280 * a, 1440 + 50 * a), int(50 * a), GOLD[1] + (255,))
            paste(fr, text_img("까먹기 전에 저장!", 56, fill=(30, 20, 4), shadow=False), W / 2, 1440, a, 1)

# ring ropes
def ring(fr):
    lay = Image.new("RGBA", fr.size, (0, 0, 0, 0)); d = ImageDraw.Draw(lay)
    d.polygon([(0, 1420), (W, 1420), (W, 1480), (0, 1480)], fill=(60, 30, 20, 230))
    for i, y in enumerate((1000, 1120, 1240)):
        d.line((0, y + 150, W, y + 150), fill=(200, 40, 50, 150) if i != 1 else (240, 240, 240, 150), width=10)
    fr.alpha_composite(lay)

def render(fi):
    t = fi / FPS
    k = max(i for i in range(7) if BND[i] <= t)
    punch_z = 0
    for te in [T_P1] + T_C + T_TW[:2] + [T_FIGHT]:
        if 0 <= t - te < 0.18: punch_z = max(punch_z, 0.05 * (1 - (t - te) / 0.18))
    z = 1.0 + 0.03 * (t / TOTAL) + punch_z
    bw, bh = int(W * z), int(H * z)
    ox = int((BG.width - bw) / 2 + 50 * math.sin(t * 0.3)); oy = int((BG.height - bh) / 2)
    fr = BG.crop((ox, oy, ox + bw, oy + bh)).resize((W, H), Image.BILINEAR).convert("RGBA")
    # spotlight
    if k != 4:
        sp = Image.new("L", (W, H), 0)
        ImageDraw.Draw(sp).ellipse((W / 2 - 520, 780, W / 2 + 520, 1500), fill=70)
        sp = sp.filter(ImageFilter.GaussianBlur(80))
        lay = Image.new("RGBA", (W, H), (255, 220, 160, 0)); lay.putalpha(sp); fr.alpha_composite(lay)
    ring(fr)
    rrect(fr, (60, 150, 60 + (W - 120) * (t / TOTAL), 160), 5, GOLD[1] + (255,))
    paste(fr, text_img("REALTY VAULT", 36, fill=GOLD[0], bold=False), W / 2, 215, 1, 0.9)
    if k >= 1: hp_bars(fr, t)
    fighters(fr, t, k)
    overlay(fr, t, k)
    caption(fr, t, k)
    fl = max(0, 1 - (t - BND[k]) / 0.1) if k > 0 else 0
    if fl > 0: fr.alpha_composite(Image.new("RGBA", (W, H), (255, 240, 200, int(140 * fl))))
    if punch_z > 0.02:
        dx = int(random.uniform(-16, 16)); dy = int(random.uniform(-16, 16))
        fr = Image.fromarray(np.roll(np.asarray(fr), (dy, dx), axis=(0, 1)))
    return fr.convert("RGB")

# ---------- audio ----------
SR = 44100; N = int(TOTAL * SR)
rng = np.random.default_rng(2)
voice = np.zeros(N, np.float32)
for (st, du, d, sr) in clips:
    i0 = int(st * SR); voice[i0:i0 + len(d)] += d[:N - i0]
voice *= 0.95 / np.abs(voice).max()
def add(buf, x, t0, g):
    i0 = int(t0 * SR)
    if i0 >= N or i0 < 0: return
    n = min(len(x), N - i0); buf[i0:i0 + n] += g * x[:n]
bgm = np.zeros(N, np.float32)
bpm = 128; beat = 60 / bpm
tt = np.arange(int(0.4 * SR)) / SR
kick = np.sin(2 * np.pi * (45 + 140 * np.exp(-tt * 35)) * tt) * np.exp(-tt * 8)
th = np.arange(int(0.05 * SR)) / SR
hat = np.diff(rng.standard_normal(len(th)) * np.exp(-th * 80), prepend=0)
ts = np.arange(int(0.22 * SR)) / SR
clap = rng.standard_normal(len(ts)) * np.exp(-ts * 22)
b = 0; i = 0
while b < TOTAL - 0.3:
    add(bgm, kick, b, 0.9)
    if i % 2 == 1: add(bgm, clap, b, 0.32)
    add(bgm, hat, b + beat / 2, 0.22)
    b += beat; i += 1
# bass line (energetic)
notes = [55, 55, 65.4, 49, 55, 55, 73.4, 61.7]
b = 0; i = 0
while b < TOTAL:
    n0 = int(b * SR); n1 = min(N, int((b + beat / 2) * SR)); x = np.arange(n1 - n0) / SR
    f = notes[(i // 2) % 8]
    bgm[n0:n1] += 0.25 * np.sign(np.sin(2 * np.pi * f * x)) * np.exp(-x * 6) * 0.5
    b += beat / 2; i += 1
bgm *= 0.32 / np.abs(bgm).max()
env = np.convolve(np.abs(voice), np.ones(2205) / 2205, mode="same")
bgm *= 1 - 0.5 * np.clip(env / 0.05, 0, 1)
sfx = np.zeros(N, np.float32)
tp = np.arange(int(0.3 * SR)) / SR
punch = (np.sin(2 * np.pi * (60 + 200 * np.exp(-tp * 40)) * tp) * 1.2 + rng.standard_normal(len(tp)) * np.exp(-tp * 30) * 0.8) * np.exp(-tp * 12)
tb = np.arange(int(1.6 * SR)) / SR
bell = sum(a_ * np.sin(2 * np.pi * f_ * tb) for f_, a_ in ((880, 1), (1356, 0.6), (2080, 0.4), (2640, 0.25))) * np.exp(-tb * 2.5)
bell /= np.abs(bell).max()
tw = np.arange(int(0.3 * SR)) / SR
wh = np.convolve(rng.standard_normal(len(tw)) * np.sin(np.pi * tw / tw[-1]) ** 2, np.ones(25) / 25, mode="same")
td = np.arange(int(0.5 * SR)) / SR
ding = (np.sin(2 * np.pi * 1568 * td) + 0.5 * np.sin(2 * np.pi * 2093 * td)) * np.exp(-td * 7)
tz = np.arange(int(0.6 * SR)) / SR
boing = np.sin(2 * np.pi * (300 + 250 * np.sin(tz * 30) * np.exp(-tz * 4)) * tz) * np.exp(-tz * 5)
add(sfx, bell, S[0][0] + 0.05, 0.35)
add(sfx, bell, T_FIGHT - 0.05, 0.55); add(sfx, bell, T_FIGHT + 0.25, 0.45)
for te in [T_P1] + T_C + T_TW[:2]: add(sfx, punch, te, 0.9)
for k in range(1, 7): add(sfx, wh, BND[k] - 0.12, 0.35)
add(sfx, boing, S[0][0] + 1.15, 0.4)
add(sfx, ding, S[4][0] + 0.8, 0.4)
add(sfx, ding, T_TW[2], 0.4)
add(sfx, boing, S[6][0] + 0.6, 0.3)
mix = np.tanh((voice + bgm + sfx) * 1.1) * 0.92
fl = int(0.5 * SR); mix[-fl:] *= np.linspace(1, 0, fl)
with wave.open(f"{D}/mix2.wav", "w") as w:
    w.setnchannels(1); w.setsampwidth(2); w.setframerate(SR)
    w.writeframes((mix * 32767).astype(np.int16).tobytes())

if sys.argv[1:]:
    for s in sys.argv[1:]: render(int(float(s) * FPS)).save(f"{D}/p2_{s}.png")
    sys.exit()
out = f"{D}/reel2.mp4"
p = subprocess.Popen(["ffmpeg", "-y", "-v", "error", "-f", "rawvideo", "-pix_fmt", "rgb24", "-s", f"{W}x{H}", "-r", str(FPS),
                      "-i", "-", "-i", f"{D}/mix2.wav", "-c:v", "libx264", "-preset", "medium", "-crf", "19",
                      "-pix_fmt", "yuv420p", "-c:a", "aac", "-b:a", "192k", "-movflags", "+faststart", "-shortest", out],
                     stdin=subprocess.PIPE)
for fi in range(NF): p.stdin.write(render(fi).tobytes())
p.stdin.close(); p.wait(); print("done", out)
