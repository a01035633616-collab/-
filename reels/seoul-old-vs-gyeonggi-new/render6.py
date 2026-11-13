import sys, os, math, random, wave, subprocess
from multiprocessing import Pool
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from lib3 import *

D = os.path.dirname(os.path.abspath(__file__))
OLDC = (205, 170, 120)   # 서울 구축 theme (warm)
NEWC = (70, 150, 255)    # 경기 신축 theme (blue)

# ---------- timeline ----------
def wav_read(p):
    with wave.open(p) as w:
        return w.getframerate(), np.frombuffer(w.readframes(w.getnframes()), dtype=np.int16).astype(np.float32) / 32768

NL = 6
LEAD, GAP, TAIL = 0.12, 0.1, 1.6
clips = []; t = LEAD
for i in range(1, NL + 1):
    sr, d = wav_read(f"{D}/mh/h{i}.wav")
    clips.append((t, len(d) / sr, d, sr)); t += len(d) / sr + GAP
TOTAL = t - GAP + TAIL
NF = int(TOTAL * FPS)
S = [(c[0], c[0] + c[1]) for c in clips]
BND = [0.0] + [S[k][0] - 0.06 for k in range(1, NL)] + [TOTAL]
def dur(k): return S[k][1] - S[k][0]

T_BELL = S[1][0] + 0.05
T_R1 = S[1][0] + dur(1) * 0.52                     # 서울 -> 경기
T_C = [S[2][0] + dur(2) * f for f in (0.47, 0.64, 0.8)]  # 경기 combo -> 서울
T_R3A = S[3][0] + dur(3) * 0.3                     # 서울 재건축 -> 경기
T_R3B = S[3][0] + dur(3) * 0.56                    # 경기 교통호재 -> 서울
T_R3C = S[3][0] + dur(3) * 0.86                    # 입주 물량 폭탄 -> 경기
T_FOLLOW = S[5][0] + dur(5) * 0.5
T_TAP = S[5][1] + 0.15
OLD_PUNCH = [T_R1, T_R3A]          # 서울 punches (hits 경기)
NEW_PUNCH = T_C + [T_R3B]          # 경기 punches (hits 서울)
ALL_HITS = OLD_PUNCH + NEW_PUNCH + [T_R3C]

def hp_at(t):
    o, n = 100.0, 100.0
    n -= 30 * ease_out((t - T_R1) / 0.35)
    for tc in T_C: o -= 16 * ease_out((t - tc) / 0.25)
    n -= 16 * ease_out((t - T_R3A) / 0.35)
    n -= 12 * ease_out((t - T_R3C) / 0.35)
    o -= 10 * ease_out((t - T_R3B) / 0.35)
    return o, n

def last_hit(t, who):
    ts = NEW_PUNCH if who == "o" else OLD_PUNCH + [T_R3C]
    ps = [x for x in ts if x <= t]
    return t - max(ps) if ps else 99

ARENA = build_arena()
FLASHES = [(random.uniform(40, W - 40), random.uniform(1040, 1150), random.uniform(0, TOTAL)) for _ in range(70)]

# ---------- apartment characters ----------
_char = {}
def apt_sprite(kind, face, facing):
    key = (kind, face, facing)
    if key in _char: return _char[key]
    s = SS
    Wc, Hc = 520 * s, 640 * s
    im = Image.new("RGBA", (Wc, Hc), (0, 0, 0, 0)); d = ImageDraw.Draw(im)
    cx = 260
    def R(*v): return tuple(int(x * s) for x in v)
    # legs
    for lx in (-60, 60):
        d.rounded_rectangle(R(cx + lx - 22, 505, cx + lx + 22, 575), 10 * s, fill=(34, 30, 40))
        d.ellipse(R(cx + lx - 46, 552, cx + lx + 42, 592), fill=(25, 22, 30), outline=INK, width=4 * s)
        d.ellipse(R(cx + lx - 34, 558, cx + lx - 4, 572), fill=(90, 90, 110))
    if kind == "old":
        top, bot, hw = 150, 525, 150
        # rooftop water tank + antenna
        d.rectangle(R(cx - 110, 92, cx - 20, 150), fill=(150, 160, 170), outline=INK, width=6 * s)
        d.line(R(cx - 100, 112, cx - 30, 112), fill=(110, 120, 130), width=4 * s)
        d.line(R(cx + 70, 150, cx + 70, 70), fill=INK, width=6 * s)
        d.line(R(cx + 45, 88, cx + 95, 88), fill=INK, width=5 * s)
        d.line(R(cx + 52, 104, cx + 88, 104), fill=INK, width=5 * s)
        bm = Image.new("L", (Wc, Hc), 0)
        ImageDraw.Draw(bm).rounded_rectangle(R(cx - hw, top, cx + hw, bot), 14 * s, fill=255)
        im.alpha_composite(shaded_fill(bm, (232, 220, 198), (170, 152, 128)))
        d = ImageDraw.Draw(im)
        # stains
        for sx in (-120, 30, 115):
            d.line(R(cx + sx, top + 8, cx + sx + 4, top + 140), fill=(150, 135, 112), width=7 * s)
        # windows: top row and bottom rows
        for wy in (172,):
            for wx in range(-120, 121, 60):
                d.rectangle(R(cx + wx - 20, wy, cx + wx + 20, wy + 26), fill=(120, 150, 170), outline=INK, width=3 * s)
        for wy in (478,):
            for wx in (-120, 120):
                d.rectangle(R(cx + wx - 18, wy, cx + wx + 18, wy + 26), fill=(120, 150, 170), outline=INK, width=3 * s)
        # crack
        d.line(R(cx + 128, 380, cx + 112, 400, cx + 126, 418, cx + 108, 440), fill=INK, width=4 * s)
        d.rounded_rectangle(R(cx - hw, top, cx + hw, bot), 14 * s, outline=INK, width=8 * s)
        d.line(R(cx - hw, top, cx + hw, top), fill=INK, width=10 * s)
        plate, ey = "서울 구축", 270
    else:
        top, bot, hw = 40, 525, 130
        # spire
        d.line(R(cx, 40, cx, -0 + 2), fill=INK, width=8 * s)
        d.line(R(cx, 40, cx, 4), fill=(255, 220, 120), width=4 * s)
        bm = Image.new("L", (Wc, Hc), 0)
        ImageDraw.Draw(bm).rounded_rectangle(R(cx - hw, top, cx + hw, bot), 26 * s, fill=255)
        im.alpha_composite(shaded_fill(bm, (200, 235, 255), (60, 120, 210)))
        # glass reflection diagonal
        rm = Image.new("L", (Wc, Hc), 0)
        ImageDraw.Draw(rm).polygon(R(cx - hw, top + 60, cx - hw + 70, top, cx - hw + 120, top, cx - hw, top + 170), fill=110)
        rm = Image.fromarray(np.minimum(np.asarray(rm), np.asarray(bm)))
        hl = Image.new("RGBA", (Wc, Hc), (255, 255, 255, 0)); hl.putalpha(rm); im.alpha_composite(hl)
        d = ImageDraw.Draw(im)
        for wy in range(70, 180, 36):
            d.line(R(cx - hw + 12, wy, cx + hw - 12, wy), fill=(255, 255, 255, 120), width=3 * s)
        for wx in (-hw + 28, hw - 28):
            d.line(R(cx + wx, 190, cx + wx, bot - 15), fill=(255, 255, 255, 140), width=3 * s)
        # gold crown band
        d.rounded_rectangle(R(cx - hw, top, cx + hw, top + 22), 10 * s, fill=(240, 195, 90))
        d.rounded_rectangle(R(cx - hw, top, cx + hw, bot), 26 * s, outline=INK, width=8 * s)
        # sparkles
        for (px, py, r) in ((cx + 175, 90, 22), (cx - 180, 200, 15)):
            d.polygon(R(px, py - r, px + r * 0.3, py - r * 0.3, px + r, py, px + r * 0.3, py + r * 0.3,
                        px, py + r, px - r * 0.3, py + r * 0.3, px - r, py, px - r * 0.3, py - r * 0.3), fill=(255, 245, 200))
        plate, ey = "경기 신축", 270
    # face
    if face == "hurt":
        for ex in (-52, 52):
            for sg in (1, -1):
                d.line(R(cx + ex - 22, ey - 22 * sg, cx + ex + 22, ey + 22 * sg), fill=INK, width=11 * s)
        d.ellipse(R(cx - 26, 330, cx + 26, 382), fill=(90, 15, 20), outline=INK, width=5 * s)
        d.ellipse(R(cx + 95, 215, cx + 117, 245), fill=(120, 200, 255))
    elif face == "happy":
        for ex in (-52, 52):
            d.arc(R(cx + ex - 28, ey - 20, cx + ex + 28, ey + 30), 200, 340, fill=INK, width=11 * s)
        d.chord(R(cx - 52, 310, cx + 52, 390), 0, 180, fill=(90, 15, 20), outline=INK, width=5 * s)
        d.chord(R(cx - 30, 352, cx + 30, 388), 180, 360, fill=(255, 120, 130))
    else:
        if kind == "new":  # sunglasses
            for ex in (-52, 52):
                d.rounded_rectangle(R(cx + ex - 40, ey - 22, cx + ex + 40, ey + 26), 18 * s, fill=(15, 15, 20), outline=INK, width=4 * s)
                d.line(R(cx + ex - 26, ey - 10, cx + ex - 6, ey - 16), fill=(200, 230, 255), width=5 * s)
            d.line(R(cx - 12, ey - 6, cx + 12, ey - 6), fill=INK, width=7 * s)
            d.arc(R(cx - 40, 310, cx + 40, 360), 20, 160, fill=INK, width=9 * s)  # smirk
        else:  # old: round glasses + thick brows + mustache
            for ex in (-52, 52):
                d.ellipse(R(cx + ex - 30, ey - 26, cx + ex + 30, ey + 32), fill=WHITE, outline=INK, width=6 * s)
                px = cx + ex + 6
                d.ellipse(R(px - 11, ey - 2, px + 11, ey + 20), fill=INK)
                sg = 1 if ex < 0 else -1
                d.line(R(cx + ex - 34, ey - 46 - 10 * sg, cx + ex + 34, ey - 46 + 10 * sg), fill=(235, 235, 235), width=16 * s)
                d.line(R(cx + ex - 34, ey - 46 - 10 * sg, cx + ex + 34, ey - 46 + 10 * sg), fill=INK, width=4 * s)
            d.line(R(cx - 22, ey, cx + 22, ey), fill=INK, width=5 * s)
            d.chord(R(cx - 60, 318, cx + 60, 372), 180, 360, fill=(240, 240, 240), outline=INK, width=5 * s)  # mustache
    for ex in (-100, 100):
        d.ellipse(R(cx + ex - 18, 318, cx + ex + 18, 338), fill=(255, 130, 130, 140))
    if facing < 0: im = im.transpose(Image.FLIP_LEFT_RIGHT)
    d = ImageDraw.Draw(im)
    d.rounded_rectangle(R(cx - 105, 412, cx + 105, 466), 14 * s, fill=(255, 255, 255, 240), outline=INK, width=4 * s)
    d.text((cx * s, 439 * s), plate, font=font(40 * s), fill=INK, anchor="mm")
    im = im.resize((520, 640), Image.LANCZOS)
    _char[key] = im
    return im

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

_mini = None
def mini_apt():
    global _mini
    if _mini is None:
        s = SS; w, h = 110 * s, 150 * s
        im = Image.new("RGBA", (w, h), (0, 0, 0, 0)); d = ImageDraw.Draw(im)
        d.rounded_rectangle((3 * s, 3 * s, w - 3 * s, h - 3 * s), 10 * s, fill=(235, 235, 240), outline=INK, width=5 * s)
        for yy in range(16, 100, 26):
            for xx in (22, 55, 88):
                d.rectangle(((xx - 9) * s, yy * s, (xx + 9) * s, (yy + 14) * s), fill=(110, 160, 220))
        d.rounded_rectangle((10 * s, 104 * s, 100 * s, 140 * s), 8 * s, fill=RED)
        d.text((55 * s, 122 * s), "입주", font=font(26 * s), fill=WHITE, anchor="mm")
        _mini = im.resize((110, 150), Image.LANCZOS)
    return _mini

def fighter(fr, cx, cy, kind, face, facing, punch, s=1.0, rot=0, alpha=1.0):
    paste(fr, floor_shadow(), cx, cy + 300 * s, s, 0.9 * alpha)
    paste(fr, apt_sprite(kind, face, facing), cx, cy, s, alpha, rot)
    g = glove(66)
    back = (cx - facing * 172 * s, cy + 40 * s)
    front = (cx + facing * (172 + 230 * punch) * s, cy + 20 * s - 25 * punch * s)
    paste(fr, g, *back, s, alpha)
    paste(fr, g, *front, s * (1 + 0.1 * punch), alpha)
    if punch > 0.4:
        lay = Image.new("RGBA", fr.size, (0, 0, 0, 0)); dd = ImageDraw.Draw(lay)
        for k in range(4):
            yy = front[1] - 45 * s + k * 30 * s
            dd.line((front[0] - facing * (90 + 150 * punch) * s, yy, front[0] - facing * 80 * s, yy), fill=(255, 255, 255, 170), width=5)
        fr.alpha_composite(lay)

# ---------- HUD / captions ----------
def hud(fr, t, k):
    rrect(fr, (60, 112, 60 + (W - 120) * (t / TOTAL), 120), 4, GOLD[1] + (255,))
    badge(fr, "부동산 링  EP.2", W / 2, 180, 34, (160, 20, 30), WHITE, 1)
    if k >= 1 and t < T_FOLLOW:
        a = clamp01((t - BND[1]) / 0.3)
        o, n = hp_at(t)
        for side, val, name, col in ((0, o, "서울 구축", OLDC), (1, n, "경기 신축", NEWC)):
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
    "같은 10억, 입지냐 삶의 질이냐? 서울 구축 vs 경기 신축",
    "R1 입지: 서울 구축의 직주근접 펀치",
    "R2 삶의 질: 지하주차장 · 커뮤니티 · 넓은 평수",
    "R3 미래가치: 재건축 vs 교통 호재 · 입주 물량 주의",
    "출퇴근 중요 → 서울 구축  |  육아·차 생활 → 경기 신축",
    "1 서울 구축 · 2 경기 신축, 번호+이유 댓글로!",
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
    paste(fr, text_img(txt, 34, fill=(205, 205, 205), bold=False), W / 2, 1470, 1, a)

# ---------- scenes ----------
JX, WX, CY = 285, 795, 1095

def intro(fr, t):
    lt = t - S[0][0]
    e = ease_out(lt / 0.35)
    paste(fr, text_img("같은 10억이면?", 90, glow=(255, 190, 80)), W / 2, 285, pop(lt, 0.0), clamp01(lt / 0.1))
    if lt > 0.5:
        badge(fr, "입지 vs 삶의 질", W / 2, 385, 40, (160, 20, 30), WHITE, clamp01((lt - 0.5) / 0.15))
    for side in (0, 1):
        off = (1 - e) * (-W if side == 0 else W)
        if side == 0:
            poly = [(0 + off, 430), (W / 2 + 90 + off, 430), (W / 2 - 90 + off, 1390), (0 + off, 1390)]
            c0, c1, edge = (110, 85, 55), (38, 28, 18), OLDC
        else:
            poly = [(W / 2 + 90 + off, 430), (W + off, 430), (W + off, 1390), (W / 2 - 90 + off, 1390)]
            c0, c1, edge = (25, 60, 140), (8, 18, 45), NEWC
        m = Image.new("L", (W, H), 0); ImageDraw.Draw(m).polygon(poly, fill=235)
        g = vgrad(W, H, c0, c1).convert("RGBA"); g.putalpha(m); fr.alpha_composite(g)
        lay = Image.new("RGBA", (W, H), (0, 0, 0, 0))
        ImageDraw.Draw(lay).line(poly + [poly[0]], fill=edge + (255,), width=6); fr.alpha_composite(lay)
        cx = (285 if side == 0 else 795) + off
        if side == 0:
            paste(fr, text_img("서울 구축", 78, fill=WHITE, stroke=5, stroke_fill=INK), cx, 530, 1, 1)
            paste(fr, text_img("24평", 160, glow=(255, 190, 80)), cx, 690, pop(lt, 0.3), 1)
            subs = ("30년차 · 역세권", "주차·녹물은 각오")
        else:
            paste(fr, text_img("경기 신축", 78, fill=WHITE, stroke=5, stroke_fill=INK), cx, 530, 1, 1)
            paste(fr, text_img("34평", 160, fill=(190, 220, 255), stroke=6, stroke_fill=INK, glow=NEWC), cx, 690, pop(lt, 0.55), 1)
            subs = ("입주 3년차 · 커뮤니티", "출퇴근은 각오")
        paste(fr, text_img(subs[0], 44, fill=(235, 235, 235)), cx, 830, 1, clamp01((lt - 0.7) / 0.2))
        paste(fr, text_img(subs[1], 44, fill=(235, 235, 235)), cx, 888, 1, clamp01((lt - 0.8) / 0.2))
        if lt > 0.9:
            fighter(fr, cx, 1180, "old" if side == 0 else "new", "angry", 1 if side == 0 else -1, 0, 0.45 * pop(lt, 0.9 + side * 0.1))
    tq = dur(0) * 0.6
    if 0.45 < lt < tq + 0.15:
        va = 1 - clamp01((lt - tq) / 0.15)
        star_burst(fr, W / 2, 1010, 110 * va, RED, 1, n=10, rot=lt * 2, outline=WHITE)
        paste(fr, text_img("VS", 110, fill=WHITE, stroke=6, stroke_fill=INK), W / 2, 1005, pop(lt, 0.45) * va, 1)
    if lt > tq:
        sh = math.sin(lt * 40) * 6 if lt - tq < 0.3 else 0
        paste(fr, text_img("어디 살래?", 150, fill=WHITE, stroke=10, stroke_fill=RED, glow=(255, 40, 40)), W / 2 + sh, 1030,
              pop(lt, tq) * (1 + 0.04 * math.sin(lt * 12)), 1, rot=-4)
    note(fr, "※ 평형·연식은 이해를 돕기 위한 예시", clamp01((lt - 1) / 0.3))

def fighters(fr, t, k):
    bob = 12 * math.sin(t * 7)
    jx, wx, sc = JX, WX, 1.0
    if k == 1:
        e = ease_back((t - BND[1]) / 0.4)
        jx = -300 + (JX + 300) * e; wx = W + 300 - (W + 300 - WX) * e
    op = max(punch_curve(t, x) for x in OLD_PUNCH)
    np_ = max(punch_curve(t, x) for x in NEW_PUNCH)
    lo, ln = last_hit(t, "o"), last_hit(t, "n")
    of = "hurt" if lo < 0.6 else "angry"
    nf = "hurt" if ln < 0.8 else "angry"
    if k == 2 and t > T_C[2] + 0.5: nf = "happy"
    if k == 5: of = nf = "happy"
    osh = (random.uniform(-14, 14) if lo < 0.25 else 0) - 40 * max(0, 1 - lo / 0.3)
    nsh = (random.uniform(-14, 14) if ln < 0.25 else 0) + 40 * max(0, 1 - ln / 0.3)
    fighter(fr, jx + osh, CY + bob, "old", of, +1, op, sc, rot=(7 if lo < 0.3 else 0))
    fighter(fr, wx + nsh, CY - bob, "new", nf, -1, np_, sc, rot=(-7 if ln < 0.3 else 0))
    for te in OLD_PUNCH: impact(fr, t, te, WX - 150, CY - 20)
    for te in NEW_PUNCH: impact(fr, t, te, JX + 150, CY - 20)
    impact(fr, t, T_R3C, WX, CY - 260, (255, 90, 60))
    # 입주 물량 폭탄: falling apartment blocks
    for i, (dx, lag) in enumerate(((-90, 0.0), (0, 0.07), (90, 0.14))):
        tl = t - (T_R3C - 0.55 + lag)
        if 0 <= tl < 0.55:
            y = -150 + (CY - 300 + 150) * (tl / 0.55) ** 2
            paste(fr, mini_apt(), wx + dx, y, 1, 1, rot=10 * math.sin(tl * 9 + i))
        elif 0.55 <= tl < 1.1:
            q = (tl - 0.55) / 0.55
            paste(fr, mini_apt(), wx + dx + (dx or 40) * 3 * q, CY - 300 - 260 * q + 500 * q * q, 1, 1 - q, rot=200 * q * (1 if dx >= 0 else -1))

def round_badge(fr, lt, txt):
    badge(fr, txt, W / 2, 470, 46, (160, 20, 30), WHITE, clamp01(lt / 0.12))

def overlay(fr, t, k):
    lt = t - S[k][0]; dk = dur(k)
    if k == 1:
        round_badge(fr, lt, "ROUND 1 · 입지")
        paste(fr, text_img("직주근접 펀치!", 104, glow=(255, 190, 80)), W / 2, 590, pop(lt, 0.3), clamp01((lt - 0.3) / 0.1))
        dmg(fr, t, T_R1 + 0.05, "출퇴근 지옥!", WX - 40, 840, RED, 88)
        if lt > dk * 0.8:
            paste(fr, text_img("탈출!", 110, fill=WHITE, stroke=8, stroke_fill=(150, 100, 40)), JX - 20, 760, pop(lt, dk * 0.8), 1, rot=-8)
    elif k == 2:
        round_badge(fr, lt, "ROUND 2 · 삶의 질")
        paste(fr, text_img("신축의 3연타", 96, fill=(190, 220, 255), stroke=6, stroke_fill=INK, glow=NEWC), W / 2, 590, pop(lt, 0.2), clamp01((lt - 0.2) / 0.1))
        for i, (tc, tx) in enumerate(zip(T_C, ["지하주차장!", "커뮤니티!", "+10평 넓게!"])):
            dmg(fr, t, tc + 0.03, tx, JX + 40, 700 + i * 95, RED, 64 + i * 5, rise=0)
        if t > T_C[2]:
            paste(fr, text_img("3 HIT COMBO!", 64, fill=(255, 225, 60), stroke=5, stroke_fill=INK), WX, 720, pop(t, T_C[2]), 1, rot=6)
        if lt > 0.3:
            note(fr, "구축 현실: 이중주차 · 낡은 배관 · 층간소음", clamp01((lt - 0.3) / 0.3))
    elif k == 3:
        round_badge(fr, lt, "ROUND 3 · 미래가치")
        dmg(fr, t, T_R3A + 0.05, "재건축 카드!", 700, 640, (255, 210, 80), 84, rise=40)
        dmg(fr, t, T_R3B + 0.05, "교통 호재 반격!", JX + 40, 800, NEWC, 76, rise=40)
        dmg(fr, t, T_R3C + 0.05, "입주 물량 폭탄!", 640, 600, RED, 84, rise=30)
        if lt > 0.3:
            note(fr, "※ 재건축 사업성 · 교통 개통 일정 · 입주 물량 꼭 확인", clamp01((lt - 0.3) / 0.3))
    elif k == 4:
        e = ease_out(lt / 0.3)
        rrect(fr, (60, 410 + (1 - e) * 60, 1020, 950), 36, (10, 10, 14, int(238 * e)), GOLD[1] + (int(255 * e),), 5)
        badge(fr, "심판 판정", W / 2, 480, 46, (160, 20, 30), WHITE, e)
        paste(fr, text_img("박빙!", 150, fill=WHITE, stroke=8, stroke_fill=RED, glow=(255, 40, 40)), W / 2, 610,
              pop(lt, 0.1) * (1 + 0.04 * math.sin(lt * 12)), 1)
        rows = [("출퇴근 · 학군 · 환금성", "서울 구축", OLDC, dk * 0.32), ("육아 · 주차 · 넓은 집", "경기 신축", NEWC, dk * 0.62)]
        for i, (a_, b_, col, t0) in enumerate(rows):
            if lt < t0: continue
            y = 760 + i * 100
            p = pop(lt, t0)
            rrect(fr, (100, y - 42, 980, y + 42), 22, col + (60,), col + (255,), 3)
            im1 = text_img(a_, 44, fill=WHITE)
            fr.alpha_composite(im1, (int(120), int(y - im1.height / 2)))
            paste(fr, text_img("→ " + b_, 50, fill=col if i else (255, 215, 140), stroke=3, stroke_fill=INK), 820, y, p, 1)
        note(fr, "※ 정답은 없음 · 같은 가격도 단지마다 미래 가치는 달라요", clamp01((lt - 0.5) / 0.3))
    elif k == 5:
        paste(fr, text_img("당신의 선택은?", 130, glow=(255, 190, 80)), W / 2, 500, pop(lt, 0), 1)
        for i, (num, x, col) in enumerate((("1", JX, (255, 200, 90)), ("2", WX, NEWC))):
            t0 = 0.4 + i * 0.25
            if lt > t0:
                star_burst(fr, x, 680, 100, col, 1, n=10, rot=lt * 1.5 * (1 if i else -1))
                paste(fr, text_img(num, 130, fill=WHITE, stroke=7, stroke_fill=INK), x, 675, pop(lt, t0) * (1 + 0.07 * math.sin(lt * 9 + i * 3)), 1)
                paste(fr, emoji("❤️" if i == 0 else "🔥", 96), x + 120, 620, pop(lt, t0 + 0.15), 1, rot=12 * math.sin(lt * 6 + i))
        if lt > 0.9:
            badge(fr, "번호 + 이유 댓글로!", W / 2, 820, 58, (160, 20, 30), WHITE, 1)

def follow_card(fr, t):
    lt = t - T_FOLLOW
    if lt < 0: return
    e = ease_out(lt / 0.35)
    fr.alpha_composite(Image.new("RGBA", (W, H), (0, 0, 0, int(170 * e))))
    y0 = 520 + (1 - e) * 200
    rrect(fr, (90, y0, 990, y0 + 820), 44, (18, 18, 24, int(245 * e)), GOLD[1] + (int(255 * e),), 5)
    cx, cy = W / 2, y0 + 150
    lay = Image.new("RGBA", (W, H), (0, 0, 0, 0)); d = ImageDraw.Draw(lay)
    d.ellipse((cx - 98, cy - 98, cx + 98, cy + 98), outline=(255, 120, 60, int(255 * e)), width=8)
    d.ellipse((cx - 86, cy - 86, cx + 86, cy + 86), fill=(14, 14, 18, int(255 * e)), outline=GOLD[1] + (int(255 * e),), width=4)
    fr.alpha_composite(lay)
    paste(fr, text_img("RV", 90, glow=(255, 190, 80)), cx, cy, 1, e)
    paste(fr, text_img("REALTY VAULT", 64, fill=WHITE), cx, y0 + 315, 1, e)
    paste(fr, text_img("헷갈리는 부동산 선택, 링 위에서 결판", 40, fill=(210, 210, 210), bold=False), cx, y0 + 390, 1, e)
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
    a2 = clamp01((lt - 0.6) / 0.3)
    badge(fr, "NEXT 대결 · EP.3", cx, y0 + 670, 36, (160, 20, 30), WHITE, a2)
    paste(fr, text_img("매매 vs 전세, 진짜 승자는?", 56, glow=(255, 190, 80)), cx, y0 + 750, 1 if a2 < 1 else 1 + 0.03 * math.sin(t * 8), a2)

def render(fi):
    random.seed(fi)
    t = fi / FPS
    k = max(i for i in range(NL) if BND[i] <= t)
    pz = 0
    for te in ALL_HITS + [T_BELL]:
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
    rng = np.random.default_rng(4)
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
    notes = [49, 49, 58.3, 43.65, 49, 49, 65.4, 55]
    b = 0; i = 0
    while b < TOTAL:
        n0 = int(b * SR); n1 = min(N, int((b + beat / 2) * SR)); x = np.arange(n1 - n0) / SR
        f = notes[(i // 2) % 8]
        bgm[n0:n1] += 0.12 * (2 * ((f * x) % 1) - 1 + np.sin(2 * np.pi * f * x)) * np.exp(-x * 5)
        b += beat / 2; i += 1
    bgm *= 0.3 / np.abs(bgm).max()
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
    tc = np.arange(int(2.0 * SR)) / SR
    crowd = np.convolve(rng.standard_normal(len(tc)), np.ones(6) / 6, mode="same") * np.minimum(1, tc / 0.3) * np.exp(-tc * 1.5)
    tk = np.arange(int(0.08 * SR)) / SR
    tap = np.sin(2 * np.pi * 900 * tk) * np.exp(-tk * 60)
    add(sfx, bell, S[0][0] + 0.05, 0.3)
    add(sfx, punch, S[0][0] + 0.45, 0.6)
    add(sfx, boing, S[0][0] + dur(0) * 0.6, 0.4)
    for k in (1, 2, 3):
        add(sfx, bell, S[k][0] + 0.02, 0.45)
    add(sfx, bell, S[4][0] + 0.02, 0.4); add(sfx, bell, S[4][0] + 0.3, 0.35)
    for te in ALL_HITS: add(sfx, punch, te, 0.9)
    add(sfx, crowd, T_R1 + 0.1, 0.25); add(sfx, crowd, T_C[2] + 0.2, 0.3); add(sfx, crowd, S[4][0] + 0.2, 0.3)
    for k in range(1, NL): add(sfx, wh, BND[k] - 0.12, 0.3)
    add(sfx, wh, T_FOLLOW - 0.1, 0.35)
    tf_ = np.arange(int(0.55 * SR)) / SR
    whistle = np.sin(2 * np.pi * np.cumsum(1800 - 1300 * tf_ / tf_[-1]) / SR) * 0.5
    add(sfx, whistle, T_R3C - 0.55, 0.35)
    add(sfx, tap, T_TAP, 0.8); add(sfx, ding, T_TAP + 0.05, 0.45)
    mix = np.tanh((voice + bgm + sfx) * 1.1) * 0.92
    fl = int(0.6 * SR); mix[-fl:] *= np.linspace(1, 0, fl)
    with wave.open(f"{D}/mix6.wav", "w") as w:
        w.setnchannels(1); w.setsampwidth(2); w.setframerate(SR)
        w.writeframes((mix * 32767).astype(np.int16).tobytes())

if __name__ == "__main__":
    print("total", round(TOTAL, 2), [round(a, 2) for a, b in S], "follow", round(T_FOLLOW, 2))
    if sys.argv[1:]:
        for s in sys.argv[1:]:
            Image.frombytes("RGB", (W, H), render(int(float(s) * FPS))).save(f"{D}/p6_{s}.png")
        sys.exit()
    build_audio()
    out = f"{D}/reel6.mp4"
    p = subprocess.Popen(["ffmpeg", "-y", "-v", "error", "-f", "rawvideo", "-pix_fmt", "rgb24", "-s", f"{W}x{H}", "-r", str(FPS),
                          "-i", "-", "-i", f"{D}/mix6.wav", "-c:v", "libx264", "-preset", "slow", "-crf", "17",
                          "-pix_fmt", "yuv420p", "-c:a", "aac", "-b:a", "192k", "-movflags", "+faststart", "-shortest", out],
                         stdin=subprocess.PIPE)
    with Pool(4) as pool:
        for b in pool.imap(render, range(NF), chunksize=8): p.stdin.write(b)
    p.stdin.close(); p.wait(); print("done", out)
