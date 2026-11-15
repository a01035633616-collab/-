import sys, os, math, random, wave, subprocess
from multiprocessing import Pool
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from lib3 import *

D = os.path.dirname(os.path.abspath(__file__))
LDC = (225, 120, 80)     # 건물주 (brick)
EXC = (90, 150, 255)     # 대기업 임원 (navy/blue)


# ---------- timeline ----------
def wav_read(p):
    with wave.open(p) as w:
        return w.getframerate(), np.frombuffer(w.readframes(w.getnframes()), dtype=np.int16).astype(np.float32) / 32768

NL = 7
LEAD, GAP, TAIL = 0.12, 0.1, 1.6
clips = []; t = LEAD
for i in range(1, NL + 1):
    sr, d = wav_read(f"{D}/g4/n{i}.wav")
    clips.append((t, len(d) / sr, d, sr)); t += len(d) / sr + GAP
TOTAL = t - GAP + TAIL
NF = int(TOTAL * FPS)
S = [(c[0], c[0] + c[1]) for c in clips]
BND = [0.0] + [S[k][0] - 0.06 for k in range(1, NL)] + [TOTAL]
def dur(k): return S[k][1] - S[k][0]

T_C = [S[1][0] + dur(1) * f for f in (0.62, 0.75, 0.88)]   # 임원 combo -> 건물주
T_FREE = S[2][0] + dur(2) * 0.5                              # 건물주 자유 펀치 -> 임원
T_R1 = S[3][0] + dur(3) * 0.38                               # 퇴임 blocks -> 임원
T_R2 = S[3][0] + dur(3) * 0.82                               # 공실 blocks -> 건물주
T_OLD = S[4][0] + dur(4) * 0.55                              # 건물주 노후 펀치 -> 임원
T_FOLLOW = S[6][0] + dur(6) * 0.5
T_TAP = S[6][1] + 0.15
LAND_PUNCH = [T_FREE, T_OLD]
EXEC_PUNCH = T_C
ALL_HITS = LAND_PUNCH + EXEC_PUNCH + [T_R1, T_R2]

def hp_at(t):
    l, e = 100.0, 100.0
    for tc in T_C: l -= 14 * ease_out((t - tc) / 0.25)
    e -= 22 * ease_out((t - T_FREE) / 0.35)
    e -= 15 * ease_out((t - T_R1) / 0.35)
    l -= 10 * ease_out((t - T_R2) / 0.35)
    e -= 15 * ease_out((t - T_OLD) / 0.35)
    return l, e

def last_hit(t, who):
    ts = EXEC_PUNCH + [T_R2] if who == "l" else LAND_PUNCH + [T_R1]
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
    if kind == "land":   # 꼬마빌딩 건물주: brick, rooftop, 임대 banner
        top, bot, hw = 130, 525, 148
        d.rectangle(R(cx - 60, 95, cx + 40, 130), fill=(150, 150, 160), outline=INK, width=5 * s)
        bm = Image.new("L", (Wc, Hc), 0)
        ImageDraw.Draw(bm).rectangle(R(cx - hw, top, cx + hw, bot), fill=255)
        im.alpha_composite(shaded_fill(bm, (220, 130, 95), (150, 72, 50)))
        d = ImageDraw.Draw(im)
        for yy in range(top + 18, bot, 22):    # brick lines
            d.line(R(cx - hw + 6, yy, cx + hw - 6, yy), fill=(130, 60, 40), width=2 * s)
        for wx in (-100, -34, 34, 100):
            d.rectangle(R(cx + wx - 22, 150, cx + wx + 22, 192), fill=(255, 225, 140), outline=INK, width=4 * s)
        d.rectangle(R(cx - hw, top, cx + hw, bot), outline=INK, width=8 * s)
        d.rectangle(R(cx - hw - 10, top - 10, cx + hw + 10, top + 6), fill=(120, 120, 130), outline=INK, width=5 * s)
        # 임대 banner hanging on side
        d.rectangle(R(cx + hw - 8, 200, cx + hw + 52, 330), fill=(230, 40, 50), outline=INK, width=4 * s)
        d.text((int((cx + hw + 22) * s), int(238 * s)), "임", font=font(36 * s), fill=WHITE, anchor="mm")
        d.text((int((cx + hw + 22) * s), int(290 * s)), "대", font=font(36 * s), fill=WHITE, anchor="mm")
        plate, ey = "건물주", 275
    else:                # 대기업 임원: navy glass tower with necktie
        top, bot, hw = 30, 525, 128
        d.line(R(cx, 30, cx, 0), fill=INK, width=7 * s)
        bm = Image.new("L", (Wc, Hc), 0)
        ImageDraw.Draw(bm).rounded_rectangle(R(cx - hw, top, cx + hw, bot), 18 * s, fill=255)
        im.alpha_composite(shaded_fill(bm, (170, 200, 240), (40, 60, 120)))
        d = ImageDraw.Draw(im)
        for wy in range(50, 200, 30):
            d.line(R(cx - hw + 10, wy, cx + hw - 10, wy), fill=(230, 240, 255, 150), width=3 * s)
        for wx in range(-hw + 32, hw - 20, 48):
            d.line(R(cx + wx, 45, cx + wx, 200), fill=(230, 240, 255, 120), width=2 * s)
        # collar + tie
        d.polygon(R(cx - 60, 362, cx, 395, cx - 10, 420), fill=WHITE, outline=INK)
        d.polygon(R(cx + 60, 362, cx, 395, cx + 10, 420), fill=WHITE, outline=INK)
        d.polygon(R(cx - 14, 392, cx + 14, 392, cx + 9, 410, cx - 9, 410), fill=(210, 30, 40), outline=INK)
        d.rounded_rectangle(R(cx - hw, top, cx + hw, bot), 18 * s, outline=INK, width=8 * s)
        plate, ey = "대기업 임원", 260
    if face == "hurt":
        for ex in (-52, 52):
            for sg in (1, -1):
                d.line(R(cx + ex - 22, ey - 22 * sg, cx + ex + 22, ey + 22 * sg), fill=INK, width=11 * s)
        d.ellipse(R(cx - 22, ey + 48, cx + 22, ey + 92), fill=(90, 15, 20), outline=INK, width=5 * s)
        d.ellipse(R(cx + 92, ey - 55, cx + 114, ey - 25), fill=(120, 200, 255))
    elif face == "happy":
        for ex in (-52, 52):
            d.arc(R(cx + ex - 28, ey - 20, cx + ex + 28, ey + 30), 200, 340, fill=INK, width=11 * s)
        d.chord(R(cx - 48, ey + 36, cx + 48, ey + 100), 0, 180, fill=(90, 15, 20), outline=INK, width=5 * s)
    else:
        if kind == "land":   # relaxed: sunglasses + grin
            for ex in (-52, 52):
                d.rounded_rectangle(R(cx + ex - 40, ey - 22, cx + ex + 40, ey + 26), 18 * s, fill=(15, 15, 20), outline=INK, width=4 * s)
                d.line(R(cx + ex - 26, ey - 10, cx + ex - 6, ey - 16), fill=(200, 230, 255), width=5 * s)
            d.line(R(cx - 12, ey - 6, cx + 12, ey - 6), fill=INK, width=7 * s)
            d.arc(R(cx - 42, ey + 30, cx + 42, ey + 84), 20, 160, fill=INK, width=9 * s)
        else:                # serious exec: rectangle glasses + firm mouth
            for ex in (-52, 52):
                d.ellipse(R(cx + ex - 22, ey - 16, cx + ex + 22, ey + 26), fill=WHITE, outline=INK, width=4 * s)
                d.ellipse(R(cx + ex - 8, ey - 2, cx + ex + 12, ey + 18), fill=INK)
                d.rectangle(R(cx + ex - 34, ey - 24, cx + ex + 34, ey + 32), outline=INK, width=5 * s)
                sg = 1 if ex < 0 else -1
                d.line(R(cx + ex - 30, ey - 44 - 10 * sg, cx + ex + 30, ey - 44 + 10 * sg), fill=INK, width=11 * s)
            d.line(R(cx - 18, ey, cx + 18, ey), fill=INK, width=5 * s)
            d.line(R(cx - 30, ey + 70, cx + 30, ey + 70), fill=INK, width=9 * s)
    for ex in (-100, 100):
        d.ellipse(R(cx + ex - 18, ey + 46, cx + ex + 18, ey + 66), fill=(255, 130, 130, 140))
    if facing < 0: im = im.transpose(Image.FLIP_LEFT_RIGHT)
    d = ImageDraw.Draw(im)
    d.rounded_rectangle(R(cx - 112, 422, cx + 112, 474), 14 * s, fill=(255, 255, 255, 240), outline=INK, width=4 * s)
    d.text((cx * s, 448 * s), plate, font=font(40 * s), fill=INK, anchor="mm")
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

_blk = {}
def block(txt, col):
    k = (txt, col)
    if k not in _blk:
        s = SS; w, h = 140 * s, 90 * s
        im = Image.new("RGBA", (w, h), (0, 0, 0, 0)); d = ImageDraw.Draw(im)
        d.rounded_rectangle((3 * s, 3 * s, w - 3 * s, h - 3 * s), 12 * s, fill=col, outline=INK, width=5 * s)
        d.text((w / 2, h / 2), txt, font=font(40 * s), fill=WHITE, anchor="mm")
        _blk[k] = im.resize((140, 90), Image.LANCZOS)
    return _blk[k]

def drop_blocks(fr, t, t_hit, cx, top_y, txt, col):
    for i, (dx, lag) in enumerate(((-85, 0.0), (10, 0.08), (100, 0.16))):
        tl = t - (t_hit - 0.55 + lag)
        if 0 <= tl < 0.55:
            y = -120 + (top_y + 120) * (tl / 0.55) ** 2
            paste(fr, block(txt, col), cx + dx, y, 1, 1, rot=10 * math.sin(tl * 9 + i))
        elif 0.55 <= tl < 1.1:
            q = (tl - 0.55) / 0.55
            paste(fr, block(txt, col), cx + dx + (dx or 40) * 3 * q, top_y - 240 * q + 500 * q * q, 1, 1 - q, rot=200 * q * (1 if dx >= 0 else -1))


# ---------- HUD ----------
def hud(fr, t, k):
    rrect(fr, (60, 112, 60 + (W - 120) * (t / TOTAL), 120), 4, GOLD[1] + (255,))
    badge(fr, "부동산 링  EP.4", W / 2, 180, 34, (160, 20, 30), WHITE, 1)
    if k >= 1 and t < T_FOLLOW:
        a = clamp01((t - BND[1]) / 0.3)
        av, sv = hp_at(t)
        for side, val, name, col in ((0, av, "건물주", LDC), (1, sv, "대기업 임원", EXC)):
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
    "같은 순자산 10억, 5년 뒤 건물주 vs 대기업 임원",
    "R1 현금흐름: 임원 실수령 월 약 1,124만 vs 10억 건물 월 약 175만",
    "R2 자유: 출근 없는 삶, 시간은 건물주 승",
    "R3 리스크: 임원 확률 0.83%·재임 2년 남짓 vs 공실·금리",
    "R4 노후: 임원은 퇴임하면 월급 끝, 건물주는 월세가 계속",
    "5년 뒤: 임원 약 12~16억 · 건물주 약 8.5~14억 → 돈은 임원, 시간·노후는 건물주",
    "1 건물주 · 2 대기업 임원, 번호+이유 댓글로!",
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
    paste(fr, text_img("같은 순자산 10억, 5년 뒤?", 84, glow=(255, 190, 80)), W / 2, 285, pop(lt, 0.0), clamp01(lt / 0.1))
    if lt > 0.5:
        badge(fr, "건물주 환상 vs 현실", W / 2, 385, 40, (160, 20, 30), WHITE, clamp01((lt - 0.5) / 0.15))
    for side in (0, 1):
        off = (1 - e) * (-W if side == 0 else W)
        if side == 0:
            poly = [(0 + off, 430), (W / 2 + 90 + off, 430), (W / 2 - 90 + off, 1390), (0 + off, 1390)]
            c0, c1, edge = (120, 55, 35), (40, 18, 10), LDC
        else:
            poly = [(W / 2 + 90 + off, 430), (W + off, 430), (W + off, 1390), (W / 2 - 90 + off, 1390)]
            c0, c1, edge = (25, 55, 130), (8, 16, 45), EXC
        m = Image.new("L", (W, H), 0); ImageDraw.Draw(m).polygon(poly, fill=235)
        g = vgrad(W, H, c0, c1).convert("RGBA"); g.putalpha(m); fr.alpha_composite(g)
        lay = Image.new("RGBA", (W, H), (0, 0, 0, 0))
        ImageDraw.Draw(lay).line(poly + [poly[0]], fill=edge + (255,), width=6); fr.alpha_composite(lay)
        cx = (285 if side == 0 else 795) + off
        if side == 0:
            paste(fr, text_img("건물주", 78, fill=WHITE, stroke=5, stroke_fill=INK), cx, 530, 1, 1)
            paste(fr, text_img("건물 10억", 110, glow=(255, 190, 80)), cx, 690, pop(lt, 0.3), 1)
            subs = ("월세 받는 삶", "출근 없음")
        else:
            paste(fr, text_img("대기업 임원", 78, fill=WHITE, stroke=5, stroke_fill=INK), cx, 530, 1, 1)
            paste(fr, text_img("연봉 2억", 110, fill=(190, 215, 255), stroke=6, stroke_fill=INK, glow=EXC), cx, 690, pop(lt, 0.55), 1)
            subs = ("+ 금융자산 10억", "매일 출근")
        paste(fr, text_img(subs[0], 44, fill=(235, 235, 235)), cx, 830, 1, clamp01((lt - 0.7) / 0.2))
        paste(fr, text_img(subs[1], 44, fill=(235, 235, 235)), cx, 888, 1, clamp01((lt - 0.8) / 0.2))
        if lt > 0.9:
            fighter(fr, cx, 1180, "land" if side == 0 else "exec", "angry", 1 if side == 0 else -1, 0, 0.45 * pop(lt, 0.9 + side * 0.1))
    tq = dur(0) * 0.5
    if 0.45 < lt < tq + 0.15:
        va = 1 - clamp01((lt - tq) / 0.15)
        star_burst(fr, W / 2, 1010, 110 * va, RED, 1, n=10, rot=lt * 2, outline=WHITE)
        paste(fr, text_img("VS", 110, fill=WHITE, stroke=6, stroke_fill=INK), W / 2, 1005, pop(lt, 0.45) * va, 1)
    if lt > tq:
        sh = math.sin(lt * 40) * 6 if lt - tq < 0.3 else 0
        paste(fr, text_img("누가 더 부자?", 140, fill=WHITE, stroke=10, stroke_fill=RED, glow=(255, 40, 40)), W / 2 + sh, 1030,
              pop(lt, tq) * (1 + 0.04 * math.sin(lt * 12)), 1, rot=-4)
    note(fr, "※ 출발 순자산 10억 동일 · 5년 시뮬레이션은 가정에 따라 달라져요", clamp01((lt - 1) / 0.3))

def fighters(fr, t, k):
    bob = 12 * math.sin(t * 7)
    jx, wx = JX, WX
    if k == 1:
        e = ease_back((t - BND[1]) / 0.4)
        jx = -300 + (JX + 300) * e; wx = W + 300 - (W + 300 - WX) * e
    lp = max(punch_curve(t, x) for x in LAND_PUNCH)
    ep = max(punch_curve(t, x) for x in EXEC_PUNCH)
    ll, le = last_hit(t, "l"), last_hit(t, "e")
    lf = "hurt" if ll < 0.6 else "angry"
    ef = "hurt" if le < 0.8 else "angry"
    if k == 1 and t > T_C[2] + 0.5: ef = "happy"
    if k == 2 and t > T_FREE + 0.5: lf = "happy"
    if k == 6: lf = ef = "happy"
    if k == 4 and t > T_OLD + 0.5: lf = "happy"
    lsh = (random.uniform(-14, 14) if ll < 0.25 else 0) - 40 * max(0, 1 - ll / 0.3)
    esh = (random.uniform(-14, 14) if le < 0.25 else 0) + 40 * max(0, 1 - le / 0.3)
    fighter(fr, jx + lsh, CY + bob, "land", lf, +1, lp, 1.0, rot=(7 if ll < 0.3 else 0))
    fighter(fr, wx + esh, CY - bob, "exec", ef, -1, ep, 1.0, rot=(-7 if le < 0.3 else 0))
    for te in LAND_PUNCH: impact(fr, t, te, WX - 150, CY - 20)
    for te in EXEC_PUNCH: impact(fr, t, te, JX + 150, CY - 20)
    impact(fr, t, T_R1, wx, CY - 250, (255, 90, 60))
    impact(fr, t, T_R2, jx, CY - 160, (255, 90, 60))
    drop_blocks(fr, t, T_R1, wx, CY - 260, "퇴임", (90, 90, 110))
    drop_blocks(fr, t, T_R2, jx, CY - 170, "공실", (220, 40, 50))

def round_badge(fr, lt, txt):
    badge(fr, txt, W / 2, 470, 46, (160, 20, 30), WHITE, clamp01(lt / 0.12))

def overlay(fr, t, k):
    lt = t - S[k][0]; dk = dur(k)
    if k == 1:
        round_badge(fr, lt, "ROUND 1 · 현금흐름")
        a1 = clamp01((lt - 0.4) / 0.15)
        rrect(fr, (70, 530, 1010, 602), 20, (10, 25, 60, int(220 * a1)), EXC + (int(255 * a1),), 3)
        paste(fr, text_img("임원  연봉 2억 → 실수령 월 약 1,124만", 46, fill=(200, 220, 255)), W / 2, 566, 1, a1)
        t2 = dk * 0.35
        a2 = clamp01((lt - t2) / 0.15)
        rrect(fr, (70, 615, 1010, 687), 20, (50, 20, 10, int(220 * a2)), LDC + (int(255 * a2),), 3)
        paste(fr, text_img("건물주  10억 × 수익률 3% → 월 약 175만(순)", 42, fill=(255, 210, 190)), W / 2, 651, pop(lt, t2), a2)
        for i, (tc, tx) in enumerate(zip(T_C, ["월 1,124만!", "매달 꽂힘!", "6배 차이!"])):
            dmg(fr, t, tc + 0.03, tx, JX + 40, 770 + i * 90, RED, 62 + i * 6, rise=0)
        if t > T_C[2]:
            paste(fr, text_img("크리티컬!", 80, fill=(255, 225, 60), stroke=6, stroke_fill=INK), WX, 760, pop(t, T_C[2]), 1, rot=6)
        note(fr, "※ 실수령: 2026년 4대보험·소득세 기준 추정 / 임대수익률: 서울 상권 1.8~2.7%(부동산원 2분기)\n※ 건물주 순수익: 공실·관리비·세금 30% 차감 가정 · 서울 꼬마빌딩 평균 거래가는 약 44억", clamp01((lt - 0.3) / 0.3))
    elif k == 2:
        round_badge(fr, lt, "ROUND 2 · 시간 자유")
        paste(fr, text_img("건물주의 반격!", 100, glow=(255, 190, 80)), W / 2, 590, pop(lt, 0.15), clamp01((lt - 0.15) / 0.1))
        a = clamp01((lt - dk * 0.25) / 0.15)
        paste(fr, text_img("출근 0일 · 회의 0번 · 상사 0명", 54, fill=WHITE, stroke=4, stroke_fill=INK), W / 2, 690, 1, a)
        dmg(fr, t, T_FREE + 0.05, "시간 = 내 것!", WX - 30, 830, (255, 210, 80), 80, rise=40)
        note(fr, "※ 단, 임대차·세무·수리 관리는 직접 챙겨야 해요", clamp01((lt - 0.3) / 0.3))
    elif k == 3:
        round_badge(fr, lt, "ROUND 3 · 리스크")
        a1 = clamp01((lt - 0.3) / 0.15)
        paste(fr, text_img("임원 될 확률 0.83% (121명 중 1명)", 50, fill=(200, 220, 255), stroke=4, stroke_fill=INK), W / 2, 580, 1, a1)
        a2 = clamp01((lt - dk * 0.28) / 0.15)
        paste(fr, text_img("평균 재임 2년 남짓", 50, fill=(200, 220, 255), stroke=4, stroke_fill=INK), W / 2, 650, 1, a2)
        a3 = clamp01((lt - dk * 0.62) / 0.15)
        paste(fr, text_img("건물주: 서울 상가 공실률 9.6% · 금리 부담", 46, fill=(255, 210, 190), stroke=4, stroke_fill=INK), W / 2, 730, 1, a3)
        note(fr, "※ 임원 비율: 한국CXO연구소(2026, 100대 기업) / 공실률: 한국부동산원 2026년 3분기 서울 일반 상가", clamp01((lt - 0.3) / 0.3))
    elif k == 4:
        round_badge(fr, lt, "ROUND 4 · 노후")
        a1 = clamp01((lt - 0.3) / 0.15)
        rrect(fr, (70, 530, 1010, 602), 20, (10, 25, 60, int(220 * a1)), EXC + (int(255 * a1),), 3)
        paste(fr, text_img("임원  퇴임하면 월급 0원", 48, fill=(200, 220, 255)), W / 2, 566, 1, a1)
        a2 = clamp01((lt - dk * 0.4) / 0.15)
        rrect(fr, (70, 615, 1010, 687), 20, (50, 20, 10, int(220 * a2)), LDC + (int(255 * a2),), 3)
        paste(fr, text_img("건물주  월세는 평생 + 건물은 상속 가능", 44, fill=(255, 210, 190)), W / 2, 651, pop(lt, dk * 0.4), a2)
        dmg(fr, t, T_OLD + 0.05, "월세는 평생!", WX - 30, 900, (255, 210, 80), 76, rise=30)
        if t > T_OLD + 0.35:
            paste(fr, text_img("건물주의 역습!", 76, fill=WHITE, stroke=6, stroke_fill=LDC), JX + 60, 735, pop(t, T_OLD + 0.35), 1, rot=-6)
        note(fr, "※ 단, 노후에도 공실·수리비·세금은 변수 / 임원은 퇴직금·재취업 가능성도 있어요", clamp01((lt - 0.3) / 0.3))
    elif k == 5:
        e = ease_out(lt / 0.3)
        rrect(fr, (50, 400 + (1 - e) * 60, 1030, 990), 36, (10, 10, 14, int(238 * e)), GOLD[1] + (int(255 * e),), 5)
        badge(fr, "심판 판정: 박빙!", W / 2, 465, 44, (160, 20, 30), WHITE, e)
        rows = [("임원 (2~5년 재직)", "약 12~16억", EXC, 0.3), ("건물주 (대출·건물값 따라)", "약 8.5~14억", LDC, dk * 0.3),
                ("돈", "임원 우세", EXC, dk * 0.68), ("시간 · 노후", "건물주 우세", LDC, dk * 0.82)]
        for i, (a_, b_, col, t0) in enumerate(rows):
            if lt < t0: continue
            y = 560 + i * 100
            rrect(fr, (80, y - 42, 1000, y + 42), 22, col + (60,), col + (255,), 3)
            im1 = text_img(a_, 40, fill=WHITE)
            fr.alpha_composite(im1, (100, int(y - im1.height / 2)))
            im2 = text_img(b_, 50, fill=WHITE, stroke=4, stroke_fill=INK)
            paste(fr, im2, 990 - im2.width / 2, y, pop(lt, t0), 1)
        note(fr, "※ 5년 뒤 순자산, 생활비 월 500만 동일 차감 · 임원 실수령 연 1.35억, 금융자산 연 4%\n※ 건물주: 건물 연 2~6% 상승 · 대출 없음 또는 15억(금리 4.5%) · 순임대수익률 2.1%", clamp01((lt - 0.5) / 0.3))
    elif k == 6:
        paste(fr, text_img("당신의 선택은?", 130, glow=(255, 190, 80)), W / 2, 500, pop(lt, 0), 1)
        for i, (num, x, col) in enumerate((("1", JX, LDC), ("2", WX, EXC))):
            t0 = 0.4 + i * 0.25
            if lt > t0:
                star_burst(fr, x, 680, 100, col, 1, n=10, rot=lt * 1.5 * (1 if i else -1))
                paste(fr, text_img(num, 130, fill=WHITE, stroke=7, stroke_fill=INK), x, 675, pop(lt, t0) * (1 + 0.07 * math.sin(lt * 9 + i * 3)), 1)
                paste(fr, emoji("🏢" if i == 0 else "💼", 96), x + 120, 620, pop(lt, t0 + 0.15), 1, rot=12 * math.sin(lt * 6 + i))
        if lt > 0.9:
            badge(fr, "번호 + 이유 댓글로!", W / 2, 820, 58, (160, 20, 30), WHITE, 1)


_av = {}
def avatar(size):
    """Profile logo cropped into a circle (supersampled for smooth edges)."""
    if size not in _av:
        src = Image.open(os.path.join(D, "profile_logo.png")).convert("RGB")
        m = min(src.size); l = (src.width - m) // 2; tp = (src.height - m) // 2
        big = src.crop((l, tp, l + m, tp + m)).resize((size * 4, size * 4), Image.LANCZOS).convert("RGBA")
        mask = Image.new("L", big.size, 0)
        ImageDraw.Draw(mask).ellipse((0, 0, size * 4 - 1, size * 4 - 1), fill=255)
        big.putalpha(mask)
        _av[size] = big.resize((size, size), Image.LANCZOS)
    return _av[size]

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
    paste(fr, avatar(172), cx, cy, 1, e)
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
    for k in (1, 2, 3, 4): add(sfx, bell, S[k][0] + 0.02, 0.45)
    add(sfx, bell, S[5][0] + 0.02, 0.4); add(sfx, bell, S[5][0] + 0.3, 0.35); add(sfx, crowd, T_OLD + 0.1, 0.3)
    add(sfx, ching, S[1][0] + 0.45, 0.3); add(sfx, ching, S[1][0] + dur(1) * 0.35, 0.3)
    add(sfx, whistle, T_R1 - 0.55, 0.35); add(sfx, whistle, T_R2 - 0.55, 0.35)
    for te in ALL_HITS: add(sfx, punch, te, 0.9)
    add(sfx, crowd, T_C[2] + 0.2, 0.3); add(sfx, crowd, T_FREE + 0.1, 0.3); add(sfx, crowd, S[5][0] + 0.2, 0.3)
    for k in range(1, NL): add(sfx, wh, BND[k] - 0.12, 0.3)
    add(sfx, wh, T_FOLLOW - 0.1, 0.35)
    add(sfx, tap, T_TAP, 0.8); add(sfx, ding, T_TAP + 0.05, 0.45)
    mix = np.tanh((voice + bgm + sfx) * 1.1) * 0.92
    fl = int(0.6 * SR); mix[-fl:] *= np.linspace(1, 0, fl)
    with wave.open(f"{D}/mix13.wav", "w") as w:
        w.setnchannels(1); w.setsampwidth(2); w.setframerate(SR)
        w.writeframes((mix * 32767).astype(np.int16).tobytes())

if __name__ == "__main__":
    print("total", round(TOTAL, 2), [round(a, 2) for a, b in S], "follow", round(T_FOLLOW, 2))
    if sys.argv[1:]:
        for s in sys.argv[1:]:
            Image.frombytes("RGB", (W, H), render(int(float(s) * FPS))).save(f"{D}/p13_{s}.png")
        sys.exit()
    build_audio()
    out = f"{D}/reel13.mp4"
    p = subprocess.Popen(["ffmpeg", "-y", "-v", "error", "-f", "rawvideo", "-pix_fmt", "rgb24", "-s", f"{W}x{H}", "-r", str(FPS),
                          "-i", "-", "-i", f"{D}/mix13.wav", "-c:v", "libx264", "-preset", "slow", "-crf", "17",
                          "-pix_fmt", "yuv420p", "-c:a", "aac", "-b:a", "192k", "-movflags", "+faststart", "-shortest", out],
                         stdin=subprocess.PIPE)
    with Pool(4) as pool:
        for b in pool.imap(render, range(NF), chunksize=8): p.stdin.write(b)
    p.stdin.close(); p.wait(); print("done", out)
