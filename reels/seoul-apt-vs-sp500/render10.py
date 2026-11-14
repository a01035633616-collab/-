import sys, os, math, random, wave, subprocess
from multiprocessing import Pool
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from lib3 import *

D = os.path.dirname(os.path.abspath(__file__))
APC = (235, 180, 80)     # 서울 아파트 (gold)
SPC = (60, 205, 120)     # S&P500 (green)

# ---------- timeline ----------
def wav_read(p):
    with wave.open(p) as w:
        return w.getframerate(), np.frombuffer(w.readframes(w.getnframes()), dtype=np.int16).astype(np.float32) / 32768

NL = 6
LEAD, GAP, TAIL = 0.12, 0.1, 1.6
clips = []; t = LEAD
for i in range(1, NL + 1):
    sr, d = wav_read(f"{D}/g2/k{i}.wav")
    clips.append((t, len(d) / sr, d, sr)); t += len(d) / sr + GAP
TOTAL = t - GAP + TAIL
NF = int(TOTAL * FPS)
S = [(c[0], c[0] + c[1]) for c in clips]
BND = [0.0] + [S[k][0] - 0.06 for k in range(1, NL)] + [TOTAL]
def dur(k): return S[k][1] - S[k][0]

T_C = [S[1][0] + dur(1) * f for f in (0.62, 0.75, 0.88)]   # S&P combo -> 아파트 (past returns)
T_LEV = S[2][0] + dur(2) * 0.55                             # 아파트 레버리지 -> S&P
T_F1 = S[3][0] + dur(3) * 0.33                              # 공급 부족 전망 -> S&P
T_F2 = S[3][0] + dur(3) * 0.55                              # 월가 상승 전망 -> 아파트
T_FC = S[3][0] + dur(3) * 0.82                              # "예측은 예측일 뿐" stamp
T_FOLLOW = S[5][0] + dur(5) * 0.5
T_TAP = S[5][1] + 0.15
APT_PUNCH = [T_LEV, T_F1]
SPX_PUNCH = T_C + [T_F2]
ALL_HITS = APT_PUNCH + SPX_PUNCH

def hp_at(t):
    a, s = 100.0, 100.0
    for tc in T_C: a -= 15 * ease_out((t - tc) / 0.25)
    s -= 30 * ease_out((t - T_LEV) / 0.35)
    s -= 8 * ease_out((t - T_F1) / 0.35)
    a -= 8 * ease_out((t - T_F2) / 0.35)
    return a, s

def last_hit(t, who):
    ts = SPX_PUNCH if who == "a" else APT_PUNCH
    ps = [x for x in ts if x <= t]
    return t - max(ps) if ps else 99

ARENA = build_arena()
FLASHES = [(random.uniform(40, W - 40), random.uniform(1040, 1150), random.uniform(0, TOTAL)) for _ in range(70)]

# ---------- characters ----------
_char = {}
def sprite(kind, face, facing):
    key = (kind, face, facing)
    if key in _char: return _char[key]
    s = SS
    Wc, Hc = 520 * s, 640 * s
    im = Image.new("RGBA", (Wc, Hc), (0, 0, 0, 0)); d = ImageDraw.Draw(im)
    cx = 260
    def R(*v): return tuple(int(x * s) for x in v)
    for lx in (-60, 60):
        d.rounded_rectangle(R(cx + lx - 22, 505, cx + lx + 22, 575), 10 * s, fill=(34, 30, 40))
        d.ellipse(R(cx + lx - 46, 552, cx + lx + 42, 592), fill=(25, 22, 30), outline=INK, width=4 * s)
        d.ellipse(R(cx + lx - 34, 558, cx + lx - 4, 572), fill=(90, 90, 110))
    if kind == "apt":   # 서울 아파트: warm modern tower + mini N-tower antenna
        top, bot, hw = 40, 525, 135
        d.line(R(cx + 60, 40, cx + 60, 2), fill=INK, width=7 * s)
        d.ellipse(R(cx + 48, 8, cx + 72, 26), fill=(255, 90, 90), outline=INK, width=3 * s)
        bm = Image.new("L", (Wc, Hc), 0)
        ImageDraw.Draw(bm).rounded_rectangle(R(cx - hw, top, cx + hw, bot), 22 * s, fill=255)
        im.alpha_composite(shaded_fill(bm, (255, 238, 200), (215, 160, 80)))
        d = ImageDraw.Draw(im)
        for wy in range(62, 182, 34):          # lit windows rows (top)
            for wx in range(-105, 106, 42):
                d.rectangle(R(cx + wx - 13, wy, cx + wx + 13, wy + 18), fill=(255, 220, 120), outline=(150, 100, 40), width=2 * s)
        for wx in (-hw + 26, hw - 26):
            for wy in range(200, 400, 34):
                d.rectangle(R(cx + wx - 10, wy, cx + wx + 10, wy + 18), fill=(255, 220, 120), outline=(150, 100, 40), width=2 * s)
        d.rounded_rectangle(R(cx - hw, top, cx + hw, bot), 22 * s, outline=INK, width=8 * s)
        plate, ey = "서울 아파트", 270
    else:               # S&P500: classical exchange building
        top, bot, hw = 175, 525, 150
        # pediment
        pm = Image.new("L", (Wc, Hc), 0)
        ImageDraw.Draw(pm).polygon(R(cx - 175, 180, cx, 70, cx + 175, 180), fill=255)
        im.alpha_composite(shaded_fill(pm, (250, 250, 245), (190, 190, 185)))
        d = ImageDraw.Draw(im)
        d.line(R(cx - 175, 180, cx, 70, cx + 175, 180, cx - 175, 180), fill=INK, width=7 * s, joint="curve")
        # green up chart on pediment
        d.line(R(cx - 70, 160, cx - 30, 138, cx + 5, 150, cx + 55, 108), fill=(30, 170, 90), width=8 * s, joint="curve")
        d.polygon(R(cx + 55, 96, cx + 72, 118, cx + 44, 120), fill=(30, 170, 90))
        bm = Image.new("L", (Wc, Hc), 0)
        ImageDraw.Draw(bm).rectangle(R(cx - hw, top, cx + hw, bot), fill=255)
        im.alpha_composite(shaded_fill(bm, (245, 245, 240), (175, 178, 175)))
        d = ImageDraw.Draw(im)
        d.rectangle(R(cx - hw - 12, top - 4, cx + hw + 12, top + 18), fill=(225, 225, 220), outline=INK, width=5 * s)
        for k in range(5):  # columns (lower part)
            x = cx - 120 + k * 60
            d.rectangle(R(x - 13, 395, x + 13, bot - 8), fill=(230, 230, 225), outline=(140, 140, 140), width=2 * s)
        d.rectangle(R(cx - hw, top, cx + hw, bot), outline=INK, width=8 * s)
        d.rectangle(R(cx - hw - 14, bot - 14, cx + hw + 14, bot + 4), fill=(200, 200, 195), outline=INK, width=5 * s)
        plate, ey = "S&P500", 285
    # face
    if face == "hurt":
        for ex in (-52, 52):
            for sg in (1, -1):
                d.line(R(cx + ex - 22, ey - 22 * sg, cx + ex + 22, ey + 22 * sg), fill=INK, width=11 * s)
        d.ellipse(R(cx - 24, ey + 50, cx + 24, ey + 98), fill=(90, 15, 20), outline=INK, width=5 * s)
        d.ellipse(R(cx + 95, ey - 55, cx + 117, ey - 25), fill=(120, 200, 255))
    elif face == "happy":
        for ex in (-52, 52):
            d.arc(R(cx + ex - 28, ey - 20, cx + ex + 28, ey + 30), 200, 340, fill=INK, width=11 * s)
        d.chord(R(cx - 50, ey + 38, cx + 50, ey + 112), 0, 180, fill=(90, 15, 20), outline=INK, width=5 * s)
        d.chord(R(cx - 28, ey + 78, cx + 28, ey + 110), 180, 360, fill=(255, 120, 130))
    else:
        for ex in (-52, 52):
            d.ellipse(R(cx + ex - 27, ey - 22, cx + ex + 27, ey + 30), fill=WHITE, outline=INK, width=5 * s)
            px = cx + ex + 8
            d.ellipse(R(px - 12, ey - 2, px + 12, ey + 22), fill=INK)
            d.ellipse(R(px - 6, ey + 1, px, ey + 7), fill=WHITE)
            sg = 1 if ex < 0 else -1
            d.line(R(cx + ex - 33, ey - 40 - 12 * sg, cx + ex + 33, ey - 40 + 12 * sg), fill=INK, width=12 * s)
        if kind == "spx":
            d.arc(R(cx - 40, ey + 40, cx + 40, ey + 90), 20, 160, fill=INK, width=9 * s)   # smug smirk
            d.ellipse(R(cx + 26, ey - 26, cx + 80, ey + 28), outline=(200, 160, 40), width=5 * s)  # monocle
        else:
            d.line(R(cx - 34, ey + 72, cx + 34, ey + 66), fill=INK, width=9 * s)
    for ex in (-100, 100):
        d.ellipse(R(cx + ex - 18, ey + 48, cx + ex + 18, ey + 68), fill=(255, 130, 130, 140))
    if facing < 0: im = im.transpose(Image.FLIP_LEFT_RIGHT)
    d = ImageDraw.Draw(im)
    d.rounded_rectangle(R(cx - 112, 412, cx + 112, 466), 14 * s, fill=(255, 255, 255, 240), outline=INK, width=4 * s)
    d.text((cx * s, 439 * s), plate, font=font(40 * s), fill=INK, anchor="mm")
    im = im.resize((520, 640), Image.LANCZOS)
    _char[key] = im
    return im

def fighter(fr, cx, cy, kind, face, facing, punch, s=1.0, rot=0, alpha=1.0):
    paste(fr, floor_shadow(), cx, cy + 300 * s, s, 0.9 * alpha)
    paste(fr, sprite(kind, face, facing), cx, cy, s, alpha, rot)
    g = glove(66)
    back = (cx - facing * 178 * s, cy + 40 * s)
    front = (cx + facing * (178 + 230 * punch) * s, cy + 20 * s - 25 * punch * s)
    paste(fr, g, *back, s, alpha)
    paste(fr, g, *front, s * (1 + 0.1 * punch), alpha)
    if punch > 0.4:
        lay = Image.new("RGBA", fr.size, (0, 0, 0, 0)); dd = ImageDraw.Draw(lay)
        for k in range(4):
            yy = front[1] - 45 * s + k * 30 * s
            dd.line((front[0] - facing * (90 + 150 * punch) * s, yy, front[0] - facing * 80 * s, yy), fill=(255, 255, 255, 170), width=5)
        fr.alpha_composite(lay)

_emo = {}
def emoji(ch, size):
    k = (ch, size)
    if k not in _emo:
        f = ImageFont.truetype("/usr/share/fonts/truetype/noto/NotoColorEmoji.ttf", 109)
        im = Image.new("RGBA", (200, 160), (0, 0, 0, 0))
        ImageDraw.Draw(im).text((10, 10), ch, font=f, embedded_color=True)
        im = im.crop(im.getbbox())
        _emo[k] = im.resize((size, int(im.height * size / im.width)), Image.LANCZOS)
    return _emo[k]

_tax = None
def tax_block():
    global _tax
    if _tax is None:
        s = SS; w, h = 130 * s, 90 * s
        im = Image.new("RGBA", (w, h), (0, 0, 0, 0)); d = ImageDraw.Draw(im)
        d.rounded_rectangle((3 * s, 3 * s, w - 3 * s, h - 3 * s), 12 * s, fill=(220, 40, 50), outline=INK, width=5 * s)
        d.text((w / 2, h / 2), "TAX", font=font(44 * s), fill=WHITE, anchor="mm")
        _tax = im.resize((130, 90), Image.LANCZOS)
    return _tax

# ---------- HUD ----------
def hud(fr, t, k):
    rrect(fr, (60, 112, 60 + (W - 120) * (t / TOTAL), 120), 4, GOLD[1] + (255,))
    badge(fr, "부동산 링  EP.3", W / 2, 180, 34, (160, 20, 30), WHITE, 1)
    if k >= 1 and t < T_FOLLOW:
        a = clamp01((t - BND[1]) / 0.3)
        av, sv = hp_at(t)
        for side, val, name, col in ((0, av, "서울 아파트", APC), (1, sv, "S&P500", SPC)):
            x0 = 50 if side == 0 else 610; x1 = x0 + 420
            rrect(fr, (x0, 255, x1, 305), 14, (15, 15, 20, int(235 * a)), (240, 240, 240, int(255 * a)), 4)
            fw = (x1 - x0 - 12) * clamp01(val / 100)
            c = col if val > 35 else RED
            if fw > 2:
                bx0, bx1 = (x0 + 6, x0 + 6 + fw) if side == 0 else (x1 - 6 - fw, x1 - 6)
                rrect(fr, (bx0, 261, bx1, 299), 10, c + (int(255 * a),))
                rrect(fr, (bx0 + 4, 264, bx1 - 4, 274), 5, (255, 255, 255, int(90 * a)))
            if a > 0.5:
                nm = text_img(name, 46, fill=WHITE, stroke=4, stroke_fill=INK)
                fr.alpha_composite(nm, (x0 - 10, 312) if side == 0 else (x1 - nm.width + 10, 312))
        paste(fr, text_img("VS", 64, fill=RED, stroke=5, stroke_fill=WHITE), W / 2, 280, 1, a)

CAPS = [
    "10년 전 같은 5억: 이미 오른 것 vs 앞으로의 전망",
    "[실제] 아파트 약 2~2.8배 vs S&P500 약 4.7배 (원화·배당·세전)",
    "[실제] 전세가율 74% → 1.3억으로 5억 집, 내 돈 대비 5~8배",
    "[예측] 서울 입주 급감 vs 월가 상승 전망 · 폭락 경고도",
    "지난 10년은 S&P500 우세 · 앞으로는 아무도 모른다",
    "1 서울 아파트 · 2 S&P500, 번호+이유 댓글로!",
]
def caption(fr, t, k):
    a = clamp01((t - S[k][0] + 0.1) / 0.12)
    if a <= 0: return
    im = text_img(CAPS[k], 48, fill=WHITE, stroke=6, stroke_fill=(0, 0, 0), shadow=False)
    if im.width > W - 80: im = im.resize((W - 80, int(im.height * (W - 80) / im.width)), Image.LANCZOS)
    bw = im.width + 20
    rrect(fr, (W / 2 - bw / 2, 1600 - 50, W / 2 + bw / 2, 1600 + 50), 26, (0, 0, 0, int(160 * a)))
    paste(fr, im, W / 2, 1600, 1, a)

def note(fr, txt, a):
    lines = txt.split("\n")
    ys = [1470] if len(lines) == 1 else [1445, 1492]
    for ln, y in zip(lines, ys):
        im = text_img(ln, 34, fill=(205, 205, 205), bold=False)
        if im.width > W - 60: im = im.resize((W - 60, int(im.height * (W - 60) / im.width)), Image.LANCZOS)
        paste(fr, im, W / 2, y, 1, a)

# ---------- scenes ----------
JX, WX, CY = 285, 795, 1095

def intro(fr, t):
    lt = t - S[0][0]
    e = ease_out(lt / 0.35)
    paste(fr, text_img("10년 전 같은 돈이라면?", 84, glow=(255, 190, 80)), W / 2, 285, pop(lt, 0.0), clamp01(lt / 0.1))
    if lt > 0.5:
        badge(fr, "이미 오른 것 vs 앞으로", W / 2, 385, 40, (160, 20, 30), WHITE, clamp01((lt - 0.5) / 0.15))
    for side in (0, 1):
        off = (1 - e) * (-W if side == 0 else W)
        if side == 0:
            poly = [(0 + off, 430), (W / 2 + 90 + off, 430), (W / 2 - 90 + off, 1390), (0 + off, 1390)]
            c0, c1, edge = (120, 85, 30), (40, 26, 8), APC
        else:
            poly = [(W / 2 + 90 + off, 430), (W + off, 430), (W + off, 1390), (W / 2 - 90 + off, 1390)]
            c0, c1, edge = (20, 95, 60), (6, 30, 20), SPC
        m = Image.new("L", (W, H), 0); ImageDraw.Draw(m).polygon(poly, fill=235)
        g = vgrad(W, H, c0, c1).convert("RGBA"); g.putalpha(m); fr.alpha_composite(g)
        lay = Image.new("RGBA", (W, H), (0, 0, 0, 0))
        ImageDraw.Draw(lay).line(poly + [poly[0]], fill=edge + (255,), width=6); fr.alpha_composite(lay)
        cx = (285 if side == 0 else 795) + off
        if side == 0:
            paste(fr, text_img("서울 아파트", 74, fill=WHITE, stroke=5, stroke_fill=INK), cx, 530, 1, 1)
            paste(fr, text_img("5억", 170, glow=(255, 190, 80)), cx, 690, pop(lt, 0.3), 1)
            subs = ("실거주 가능", "레버리지(전세·대출)")
        else:
            paste(fr, text_img("미국 S&P500", 74, fill=WHITE, stroke=5, stroke_fill=INK), cx, 530, 1, 1)
            paste(fr, text_img("5억", 170, fill=(170, 255, 200), stroke=6, stroke_fill=INK, glow=SPC), cx, 690, pop(lt, 0.55), 1)
            subs = ("미국 500개 기업 분산", "배당 재투자")
        paste(fr, text_img(subs[0], 44, fill=(235, 235, 235)), cx, 830, 1, clamp01((lt - 0.7) / 0.2))
        paste(fr, text_img(subs[1], 44, fill=(235, 235, 235)), cx, 888, 1, clamp01((lt - 0.8) / 0.2))
        if lt > 0.9:
            fighter(fr, cx, 1180, "apt" if side == 0 else "spx", "angry", 1 if side == 0 else -1, 0, 0.45 * pop(lt, 0.9 + side * 0.1))
    tq = dur(0) * 0.6
    if 0.45 < lt < tq + 0.15:
        va = 1 - clamp01((lt - tq) / 0.15)
        star_burst(fr, W / 2, 1010, 110 * va, RED, 1, n=10, rot=lt * 2, outline=WHITE)
        paste(fr, text_img("VS", 110, fill=WHITE, stroke=6, stroke_fill=INK), W / 2, 1005, pop(lt, 0.45) * va, 1)
    if lt > tq:
        sh = math.sin(lt * 40) * 6 if lt - tq < 0.3 else 0
        paste(fr, text_img("누가 더 벌었을까?", 120, fill=WHITE, stroke=10, stroke_fill=RED, glow=(255, 40, 40)), W / 2 + sh, 1030,
              pop(lt, tq) * (1 + 0.04 * math.sin(lt * 12)), 1, rot=-4)
    note(fr, "※ 2016년 말 → 2026년 10~11월 기준 · 실제 수익률은 시점·환율·세금·비용에 따라 달라요", clamp01((lt - 1) / 0.3))

def fighters(fr, t, k):
    bob = 12 * math.sin(t * 7)
    jx, wx = JX, WX
    if k == 1:
        e = ease_back((t - BND[1]) / 0.4)
        jx = -300 + (JX + 300) * e; wx = W + 300 - (W + 300 - WX) * e
    ap = max(punch_curve(t, x) for x in APT_PUNCH)
    sp = max(punch_curve(t, x) for x in SPX_PUNCH)
    la, ls = last_hit(t, "a"), last_hit(t, "s")
    af = "hurt" if la < 0.6 else "angry"
    sf_ = "hurt" if ls < 0.8 else "angry"
    if k == 1 and t > T_C[2] + 0.5: sf_ = "happy"
    if k == 2 and t > T_LEV + 0.6: af = "happy" if la > 0.6 else af
    if k == 5: af = sf_ = "happy"
    ash = (random.uniform(-14, 14) if la < 0.25 else 0) - 40 * max(0, 1 - la / 0.3)
    ssh = (random.uniform(-14, 14) if ls < 0.25 else 0) + 40 * max(0, 1 - ls / 0.3)
    fighter(fr, jx + ash, CY + bob, "apt", af, +1, ap, 1.0, rot=(7 if la < 0.3 else 0))
    fighter(fr, wx + ssh, CY - bob, "spx", sf_, -1, sp, 1.0, rot=(-7 if ls < 0.3 else 0))
    for te in APT_PUNCH: impact(fr, t, te, WX - 150, CY - 20)
    for te in SPX_PUNCH: impact(fr, t, te, JX + 150, CY - 20)

def round_badge(fr, lt, txt):
    badge(fr, txt, W / 2, 470, 46, (160, 20, 30), WHITE, clamp01(lt / 0.12))

def part_banner(fr, lt, txt, col, sub):
    a = clamp01(lt / 0.15)
    rrect(fr, (70, 418, 1010, 470), 16, col + (int(235 * a),))
    paste(fr, text_img(txt, 40, fill=WHITE, shadow=False), W / 2 - 120, 444, 1, a)
    paste(fr, text_img(sub, 36, fill=(30, 20, 4) if col == GOLD[1] else WHITE, shadow=False), W / 2 + 290, 444, 1, a)

FACT = (200, 150, 40); FORE = (130, 70, 200)

def overlay(fr, t, k):
    lt = t - S[k][0]; dk = dur(k)
    if k == 1:
        part_banner(fr, lt, "PART 1 · 지난 10년 수익률", FACT, "✓ 실제 기록")
        a1 = clamp01((lt - dk * 0.25) / 0.15)
        rrect(fr, (70, 500, 1010, 572), 20, (40, 28, 8, int(220 * a1)), APC + (int(255 * a1),), 3)
        paste(fr, text_img("서울 아파트  5억 → 약 10~14억  (×2~2.8)", 44, fill=(255, 225, 160)), W / 2, 536, 1, a1)
        t2 = dk * 0.5
        a2 = clamp01((lt - t2) / 0.15)
        rrect(fr, (70, 585, 1010, 657), 20, (8, 40, 24, int(220 * a2)), SPC + (int(255 * a2),), 3)
        paste(fr, text_img("S&P500  5억 → 약 23.5억  (×4.7)", 48, fill=(180, 255, 210)), W / 2, 621, pop(lt, t2), a2)
        for i, (tc, tx) in enumerate(zip(T_C, ["배당 재투자!", "환율 상승!", "약 4.7배!"])):
            dmg(fr, t, tc + 0.03, tx, JX + 40, 760 + i * 92, RED, 62 + i * 6, rise=0)
        if t > T_C[2]:
            paste(fr, text_img("크리티컬!", 80, fill=(255, 225, 60), stroke=6, stroke_fill=INK), WX, 760, pop(t, T_C[2]), 1, rot=6)
        note(fr, "※ 2016말→2026.10 · 아파트: KB 평균가 약 5.8억→16.35억(×2.8), 지수 기준 약 2배\n※ S&P500: 연 15.35%(배당 재투자, S&P DJI) + 환율 약 1,180→1,337원 · 세전", clamp01((lt - 0.3) / 0.3))
    elif k == 2:
        part_banner(fr, lt, "PART 1 · 레버리지", FACT, "✓ 실제 기록")
        paste(fr, text_img("아파트의 반격!", 100, glow=(255, 190, 80)), W / 2, 560, pop(lt, 0.15), clamp01((lt - 0.15) / 0.1))
        a = clamp01((lt - dk * 0.3) / 0.15)
        paste(fr, text_img("5억 집 − 전세 3.7억 = 내 돈 1.3억", 52, fill=WHITE, stroke=4, stroke_fill=INK), W / 2, 665, 1, a)
        dmg(fr, t, T_LEV + 0.05, "내 돈 대비 5~8배!", WX - 60, 820, (255, 210, 80), 76, rise=40)
        note(fr, "※ 2016년 초 서울 아파트 전세가율 74.2%(KB) · 취득세·이자 제외 · 역전세·깡통전세 위험", clamp01((lt - 0.3) / 0.3))
    elif k == 3:
        part_banner(fr, lt, "PART 2 · 앞으로의 전망", FORE, "⚠ 예측")
        a1 = clamp01((lt - 0.2) / 0.15)
        rrect(fr, (70, 500, 1010, 572), 20, (40, 28, 8, int(220 * a1)), APC + (int(255 * a1),), 3)
        paste(fr, text_img("서울: 2027 입주 약 1.5만 가구 (적정치의 1/3)", 42, fill=(255, 225, 160)), W / 2, 536, 1, a1)
        a2 = clamp01((lt - dk * 0.45) / 0.15)
        rrect(fr, (70, 585, 1010, 657), 20, (8, 40, 24, int(220 * a2)), SPC + (int(255 * a2),), 3)
        paste(fr, text_img("S&P: 월가 2027 목표 8,600~9,000 (현재 약 7,600)", 40, fill=(180, 255, 210)), W / 2, 621, 1, a2)
        dmg(fr, t, T_F1 + 0.05, "공급 부족!", WX - 30, 800, (255, 210, 80), 76, rise=30)
        dmg(fr, t, T_F2 + 0.05, "상승 전망!", JX + 30, 800, SPC, 76, rise=30)
        if lt > dk * 0.68:
            paste(fr, text_img("※ 비관론: AI 버블 땐 5,000 · 규제·대출 제한", 40, fill=WHITE, stroke=3, stroke_fill=RED), W / 2, 700, pop(lt, dk * 0.68), 1)
        if t > T_FC:
            paste(fr, text_img("예측은 예측일 뿐!", 110, fill=WHITE, stroke=9, stroke_fill=FORE, glow=FORE), W / 2, 880,
                  pop(t, T_FC) * (1 + 0.03 * math.sin(t * 12)), 1, rot=-5)
        note(fr, "※ 입주 전망: 한국부동산원·부동산R114\n※ 월가 목표: Goldman·Barclays·UBS·Jefferies 등 (2026년 9~11월 보도)", clamp01((lt - 0.3) / 0.3))
    elif k == 4:
        e = ease_out(lt / 0.3)
        rrect(fr, (60, 410 + (1 - e) * 60, 1020, 960), 36, (10, 10, 14, int(238 * e)), GOLD[1] + (int(255 * e),), 5)
        badge(fr, "심판 판정", W / 2, 480, 46, (160, 20, 30), WHITE, e)
        rows = [("✓ 지난 10년 (실제)", "S&P500 우세", SPC, 0.15), ("⚠ 앞으로 (예측)", "아무도 모름", FORE, dk * 0.45),
                ("세금", "1주택 12억 비과세 vs 해외주식 22%", APC, dk * 0.7)]
        for i, (a_, b_, col, t0) in enumerate(rows):
            if lt < t0: continue
            y = 590 + i * 115
            rrect(fr, (90, y - 48, 990, y + 48), 22, col + (60,), col + (255,), 3)
            im1 = text_img(a_, 40, fill=WHITE)
            fr.alpha_composite(im1, (110, int(y - im1.height / 2)))
            im2 = text_img(b_, 44 if i < 2 else 34, fill=WHITE, stroke=3, stroke_fill=INK)
            paste(fr, im2, 980 - im2.width / 2, y, pop(lt, t0), 1)
        note(fr, "※ 과거 수익률이 미래를 보장하지 않아요 · 투자 권유 아님", clamp01((lt - 0.5) / 0.3))
    elif k == 5:
        paste(fr, text_img("당신의 선택은?", 130, glow=(255, 190, 80)), W / 2, 500, pop(lt, 0), 1)
        for i, (num, x, col) in enumerate((("1", JX, APC), ("2", WX, SPC))):
            t0 = 0.4 + i * 0.25
            if lt > t0:
                star_burst(fr, x, 680, 100, col, 1, n=10, rot=lt * 1.5 * (1 if i else -1))
                paste(fr, text_img(num, 130, fill=WHITE, stroke=7, stroke_fill=INK), x, 675, pop(lt, t0) * (1 + 0.07 * math.sin(lt * 9 + i * 3)), 1)
                paste(fr, emoji("🏠" if i == 0 else "📈", 96), x + 120, 620, pop(lt, t0 + 0.15), 1, rot=12 * math.sin(lt * 6 + i))
        if lt > 0.9:
            badge(fr, "번호 + 이유 댓글로!", W / 2, 820, 58, (160, 20, 30), WHITE, 1)

def follow_card(fr, t):
    lt = t - T_FOLLOW
    if lt < 0: return
    e = ease_out(lt / 0.35)
    fr.alpha_composite(Image.new("RGBA", (W, H), (0, 0, 0, int(170 * e))))
    y0 = 560 + (1 - e) * 200
    rrect(fr, (90, y0, 990, y0 + 640), 44, (18, 18, 24, int(245 * e)), GOLD[1] + (int(255 * e),), 5)
    cx, cy = W / 2, y0 + 150
    lay = Image.new("RGBA", (W, H), (0, 0, 0, 0)); d = ImageDraw.Draw(lay)
    d.ellipse((cx - 98, cy - 98, cx + 98, cy + 98), outline=(255, 120, 60, int(255 * e)), width=8)
    d.ellipse((cx - 86, cy - 86, cx + 86, cy + 86), fill=(14, 14, 18, int(255 * e)), outline=GOLD[1] + (int(255 * e),), width=4)
    fr.alpha_composite(lay)
    paste(fr, text_img("RV", 90, glow=(255, 190, 80)), cx, cy, 1, e)
    paste(fr, text_img("REALTY VAULT", 64, fill=WHITE), cx, y0 + 315, 1, e)
    paste(fr, text_img("헷갈리는 돈 선택, 링 위에서 결판", 40, fill=(210, 210, 210), bold=False), cx, y0 + 390, 1, e)
    tapped = t >= T_TAP
    bs = 1 - 0.08 * max(0, 1 - abs(t - T_TAP) / 0.1)
    col = (60, 60, 70) if tapped else IGBLUE
    bw, bh = 520 * bs, 110 * bs
    by = y0 + 520
    rrect(fr, (cx - bw / 2, by - bh / 2, cx + bw / 2, by + bh / 2), 24, col + (int(255 * e),))
    paste(fr, text_img("팔로잉 ✓" if tapped else "팔로우", 56, fill=WHITE, shadow=False), cx, by, bs, e)
    if lt > 0.4:
        pe = ease_out((t - (T_TAP - 0.5)) / 0.45)
        px = cx + 380 - 210 * pe; py = by + 250 - 220 * pe
        if t >= T_TAP:
            rp = clamp01((t - T_TAP) / 0.5)
            lay = Image.new("RGBA", (W, H), (0, 0, 0, 0))
            ImageDraw.Draw(lay).ellipse((px - 30 - 120 * rp, py - 30 - 120 * rp, px + 30 + 120 * rp, py + 30 + 120 * rp),
                                        outline=(255, 255, 255, int(220 * (1 - rp))), width=8)
            fr.alpha_composite(lay)
        lay = Image.new("RGBA", (W, H), (0, 0, 0, 0))
        ImageDraw.Draw(lay).ellipse((px - 34, py - 34, px + 34, py + 34), fill=(255, 255, 255, 200), outline=(0, 0, 0, 200), width=4)
        fr.alpha_composite(lay)

def render(fi):
    random.seed(fi)
    t = fi / FPS
    k = max(i for i in range(NL) if BND[i] <= t)
    pz = 0
    for te in ALL_HITS + [S[1][0] + 0.05]:
        if 0 <= t - te < 0.18: pz = max(pz, 0.045 * (1 - (t - te) / 0.18))
    fr = ARENA.copy()
    lay = Image.new("RGBA", (W, H), (0, 0, 0, 0)); d = ImageDraw.Draw(lay)
    for (x, y, t0) in FLASHES:
        ph = (t - t0) % 2.2
        if ph < 0.12:
            a = 1 - ph / 0.12
            d.ellipse((x - 14, y - 14, x + 14, y + 14), fill=(255, 255, 255, int(220 * a)))
            d.line((x - 40 * a, y, x + 40 * a, y), fill=(255, 255, 255, int(200 * a)), width=3)
    fr.alpha_composite(lay)
    if k == 0: intro(fr, t)
    else: fighters(fr, t, k)
    hud(fr, t, k)
    overlay(fr, t, k)
    if t >= T_FOLLOW: follow_card(fr, t)
    else: caption(fr, t, k)
    fl = max(0, 1 - (t - BND[k]) / 0.1) if k > 0 else 0
    if fl > 0: fr.alpha_composite(Image.new("RGBA", (W, H), (255, 240, 210, int(150 * fl))))
    z = 1.0 + pz + 0.04 * max(0, 1 - (t - BND[k]) / 0.25) * (k > 0)
    if z > 1.001:
        cw, ch = int(W / z), int(H / z)
        dx = random.randint(-8, 8) if pz > 0.02 else 0
        x0 = (W - cw) // 2 + dx; y0 = (H - ch) // 2 + (random.randint(-8, 8) if pz > 0.02 else 0)
        fr = fr.crop((x0, y0, x0 + cw, y0 + ch)).resize((W, H), Image.BICUBIC)
    return fr.convert("RGB").tobytes()

def build_audio():
    SR = 44100; N = int(TOTAL * SR)
    rng = np.random.default_rng(9)
    voice = np.zeros(N, np.float32)
    for (st, du, d, sr) in clips:
        i0 = int(st * SR); voice[i0:i0 + len(d)] += d[:N - i0]
    voice *= 0.95 / np.abs(voice).max()
    def add(buf, x, t0, g):
        i0 = int(t0 * SR)
        if i0 >= N or i0 < 0: return
        n = min(len(x), N - i0); buf[i0:i0 + n] += g * x[:n]
    bgm = np.zeros(N, np.float32); beat = 60 / 128
    tt = np.arange(int(0.4 * SR)) / SR
    kick = np.sin(2 * np.pi * (45 + 140 * np.exp(-tt * 35)) * tt) * np.exp(-tt * 8)
    th = np.arange(int(0.05 * SR)) / SR
    hat = np.diff(rng.standard_normal(len(th)) * np.exp(-th * 80), prepend=0)
    ts = np.arange(int(0.22 * SR)) / SR
    clap = rng.standard_normal(len(ts)) * np.exp(-ts * 22)
    b = 0; i = 0
    while b < TOTAL - 0.3:
        add(bgm, kick, b, 0.9)
        if i % 2 == 1: add(bgm, clap, b, 0.3)
        add(bgm, hat, b + beat / 2, 0.22)
        b += beat; i += 1
    notes = [55, 55, 65.4, 49, 58.3, 58.3, 73.4, 65.4]
    b = 0; i = 0
    while b < TOTAL:
        n0 = int(b * SR); n1 = min(N, int((b + beat / 2) * SR)); x = np.arange(n1 - n0) / SR
        f = notes[(i // 2) % 8]
        bgm[n0:n1] += 0.12 * (2 * ((f * x) % 1) - 1 + np.sin(2 * np.pi * f * x)) * np.exp(-x * 5)
        b += beat / 2; i += 1
    bgm *= 0.3 / np.abs(bgm).max()
    env = np.convolve(np.abs(voice), np.ones(2205) / 2205, mode="same")
    bgm *= 1 - 0.65 * np.clip(env / 0.04, 0, 1)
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
    tc = np.arange(int(2.0 * SR)) / SR
    crowd = np.convolve(rng.standard_normal(len(tc)), np.ones(6) / 6, mode="same") * np.minimum(1, tc / 0.3) * np.exp(-tc * 1.5)
    tk = np.arange(int(0.08 * SR)) / SR
    tap = np.sin(2 * np.pi * 900 * tk) * np.exp(-tk * 60)
    tf_ = np.arange(int(0.55 * SR)) / SR
    whistle = np.sin(2 * np.pi * np.cumsum(1800 - 1300 * tf_ / tf_[-1]) / SR) * 0.5
    # cash register "ka-ching" for money reveals
    tr = np.arange(int(0.5 * SR)) / SR
    ching = (np.sin(2 * np.pi * 2637 * tr) + 0.7 * np.sin(2 * np.pi * 3520 * tr)) * np.exp(-tr * 9)
    add(sfx, bell, S[0][0] + 0.05, 0.3)
    add(sfx, punch, S[0][0] + 0.45, 0.6)
    add(sfx, boing, S[0][0] + dur(0) * 0.6, 0.4)
    for k in (1, 3): add(sfx, bell, S[k][0] + 0.02, 0.45)
    add(sfx, bell, S[4][0] + 0.02, 0.4); add(sfx, bell, S[4][0] + 0.3, 0.35)
    add(sfx, ching, S[1][0] + dur(1) * 0.25, 0.3); add(sfx, ching, S[1][0] + dur(1) * 0.5, 0.35)
    add(sfx, boing, T_FC, 0.4)
    for te in ALL_HITS: add(sfx, punch, te, 0.9)
    add(sfx, crowd, T_C[2] + 0.2, 0.3); add(sfx, crowd, T_LEV + 0.1, 0.3); add(sfx, crowd, S[4][0] + 0.2, 0.3)
    for k in range(1, NL): add(sfx, wh, BND[k] - 0.12, 0.3)
    add(sfx, wh, T_FOLLOW - 0.1, 0.35)
    add(sfx, tap, T_TAP, 0.8); add(sfx, ding, T_TAP + 0.05, 0.45)
    mix = np.tanh((voice + bgm + sfx) * 1.1) * 0.92
    fl = int(0.6 * SR); mix[-fl:] *= np.linspace(1, 0, fl)
    with wave.open(f"{D}/mix10.wav", "w") as w:
        w.setnchannels(1); w.setsampwidth(2); w.setframerate(SR)
        w.writeframes((mix * 32767).astype(np.int16).tobytes())

if __name__ == "__main__":
    print("total", round(TOTAL, 2), [round(a, 2) for a, b in S], "follow", round(T_FOLLOW, 2))
    if sys.argv[1:]:
        for s in sys.argv[1:]:
            Image.frombytes("RGB", (W, H), render(int(float(s) * FPS))).save(f"{D}/p10_{s}.png")
        sys.exit()
    build_audio()
    out = f"{D}/reel10.mp4"
    p = subprocess.Popen(["ffmpeg", "-y", "-v", "error", "-f", "rawvideo", "-pix_fmt", "rgb24", "-s", f"{W}x{H}", "-r", str(FPS),
                          "-i", "-", "-i", f"{D}/mix10.wav", "-c:v", "libx264", "-preset", "slow", "-crf", "17",
                          "-pix_fmt", "yuv420p", "-c:a", "aac", "-b:a", "192k", "-movflags", "+faststart", "-shortest", out],
                         stdin=subprocess.PIPE)
    with Pool(4) as pool:
        for b in pool.imap(render, range(NF), chunksize=8): p.stdin.write(b)
    p.stdin.close(); p.wait(); print("done", out)
