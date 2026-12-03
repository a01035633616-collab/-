import sys, os, math, random, wave, subprocess
from multiprocessing import Pool
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from lib3 import *
from referee import draw_referee, speech

D = os.path.dirname(os.path.abspath(__file__))
LDC = (235, 80, 80)      # 예금 (red)
EXC = (90, 160, 255)     # 아파트 (blue)


# ---------- timeline ----------
def wav_read(p):
    with wave.open(p) as w:
        return w.getframerate(), np.frombuffer(w.readframes(w.getnframes()), dtype=np.int16).astype(np.float32) / 32768

NL = 7
LEAD, GAP, TAIL = 0.12, 0.1, 1.6
REF_FILES = {1: ("fight", "레디, 파이트!"), 5: ("judge", "판정!")}
REF = {}   # k -> (start, dur, data, text)
clips = []; t = LEAD
for i in range(1, NL + 1):
    k = i - 1
    if k in REF_FILES:
        rsr, rd = wav_read(f"{D}/ref/{REF_FILES[k][0]}.wav")
        t += 0.1
        REF[k] = (t, len(rd) / rsr, rd, REF_FILES[k][1]); t += len(rd) / rsr + 0.25
    sr, d = wav_read(f"{D}/g25/n{i}.wav")
    clips.append((t, len(d) / sr, d, sr)); t += len(d) / sr + GAP
TOTAL = t - GAP + TAIL
NF = int(TOTAL * FPS)
S = [(c[0], c[0] + c[1]) for c in clips]
BND = [0.0] + [(REF[k][0] - 0.12 if k in REF else S[k][0] - 0.06) for k in range(1, NL)] + [TOTAL]
def dur(k): return S[k][1] - S[k][0]

T_D1 = [S[1][0] + dur(1) * f for f in (0.4, 0.8)]           # R1 예금 punches
T_A2 = [S[2][0] + dur(2) * f for f in (0.45, 0.85)]          # R2 아파트 (주거비)
T_A3 = [S[3][0] + dur(3) * f for f in (0.4, 0.62, 0.85)]     # R3 아파트 combo (손익분기)
T_F4 = (S[4][0] + dur(4) * 0.45, S[4][0] + dur(4) * 0.85)    # R4: 예금 jab (지방 미분양), 아파트 punch (금리 인하)
T_KO = 9999
T_FOLLOW = S[6][0] + dur(6) * 0.5
T_TAP = S[6][1] + 0.15
T_LV = S[4][1]
LAND_PUNCH = T_D1 + [T_F4[0]]
EXEC_PUNCH = T_A2 + T_A3 + [T_F4[1]]
ALL_HITS = LAND_PUNCH + EXEC_PUNCH
T_C = T_A3

def hp_at(t):
    l, e = 100.0, 100.0   # l = 예금, e = 아파트
    for x in T_D1: e -= 14 * ease_out((t - x) / 0.3)
    for x in T_A2: l -= 10 * ease_out((t - x) / 0.3)
    for x in T_A3: l -= 11 * ease_out((t - x) / 0.25)
    e -= 8 * ease_out((t - T_F4[0]) / 0.3)
    l -= 10 * ease_out((t - T_F4[1]) / 0.3)
    return max(l, 0), e

def ko_fall(t):
    return clamp01((t - T_KO - 0.1) / 0.5)

def last_hit(t, who):
    ts = EXEC_PUNCH if who == "l" else LAND_PUNCH
    ps = [x for x in ts if x <= t]
    return t - max(ps) if ps else 99

ARENA = build_arena()
FLASHES = [(random.uniform(40, W - 40), random.uniform(1040, 1150), random.uniform(0, TOTAL)) for _ in range(70)]

# ---------- characters ----------
_char = {}
def sprite(kind, face, facing):
    if kind == "rent":
        return safe_sprite(face, facing)
    return house_sprite(kind, face, facing)

def safe_sprite(face, facing):
    key = ("safe", face, facing)
    if key in _char: return _char[key]
    s = SS
    Wc, Hc = 520 * s, 640 * s
    im = Image.new("RGBA", (Wc, Hc), (0, 0, 0, 0)); d = ImageDraw.Draw(im)
    cx = 260
    def R(*v): return tuple(int(x * s) for x in v)
    for lx in (-60, 60):
        d.rounded_rectangle(R(cx + lx - 22, 505, cx + lx + 22, 575), 10 * s, fill=(34, 30, 40))
        d.ellipse(R(cx + lx - 46, 552, cx + lx + 42, 592), fill=(25, 22, 30), outline=INK, width=4 * s)
    bm = Image.new("L", (Wc, Hc), 0)
    ImageDraw.Draw(bm).rounded_rectangle(R(cx - 170, 90, cx + 170, 525), 30 * s, fill=255)
    im.alpha_composite(shaded_fill(bm, (200, 205, 215), (120, 125, 140)))
    d = ImageDraw.Draw(im)
    d.rounded_rectangle(R(cx - 170, 90, cx + 170, 525), 30 * s, outline=INK, width=8 * s)
    d.rounded_rectangle(R(cx - 145, 115, cx + 145, 500), 20 * s, outline=(80, 85, 100), width=4 * s)
    # dial
    d.ellipse(R(cx - 50, 130, cx + 50, 230), fill=(230, 232, 240), outline=INK, width=6 * s)
    for a_ in range(0, 360, 30):
        x1 = cx + 40 * math.cos(math.radians(a_)); y1 = 180 + 40 * math.sin(math.radians(a_))
        d.line(R(x1, y1, cx + 32 * math.cos(math.radians(a_)), 180 + 32 * math.sin(math.radians(a_))), fill=INK, width=2 * s)
    d.ellipse(R(cx - 14, 166, cx + 14, 194), fill=(200, 160, 50), outline=INK, width=3 * s)
    d.rectangle(R(cx + 130, 250, cx + 150, 330), fill=(170, 175, 185), outline=INK, width=3 * s)
    ey = 300
    if face == "hurt":
        for ex in (-52, 52):
            for sg in (1, -1):
                d.line(R(cx + ex - 20, ey - 20 * sg, cx + ex + 20, ey + 20 * sg), fill=INK, width=10 * s)
        d.ellipse(R(cx - 20, ey + 34, cx + 20, ey + 70), fill=(140, 20, 30), outline=INK, width=5 * s)
    elif face == "happy":
        for ex in (-52, 52):
            d.arc(R(cx + ex - 26, ey - 18, cx + ex + 26, ey + 28), 200, 340, fill=INK, width=10 * s)
        d.chord(R(cx - 44, ey + 24, cx + 44, ey + 78), 0, 180, fill=(140, 20, 30), outline=INK, width=5 * s)
    else:
        for ex in (-52, 52):
            d.ellipse(R(cx + ex - 24, ey - 20, cx + ex + 24, ey + 26), fill=WHITE, outline=INK, width=5 * s)
            px = cx + ex + 7
            d.ellipse(R(px - 11, ey - 2, px + 11, ey + 20), fill=INK)
            sg = 1 if ex < 0 else -1
            d.line(R(cx + ex - 30, ey - 36 - 11 * sg, cx + ex + 30, ey - 36 + 11 * sg), fill=INK, width=11 * s)
        d.arc(R(cx - 36, ey + 24, cx + 36, ey + 68), 20, 160, fill=INK, width=8 * s)
    if facing < 0: im = im.transpose(Image.FLIP_LEFT_RIGHT)
    d = ImageDraw.Draw(im)
    d.rounded_rectangle(R(cx - 110, 422, cx + 110, 476), 14 * s, fill=(255, 255, 255, 240), outline=INK, width=4 * s)
    d.text((cx * s, 449 * s), "예금", font=font(40 * s), fill=INK, anchor="mm")
    im = im.resize((520, 640), Image.LANCZOS)
    _char[key] = im
    return im

def house_sprite(kind, face, facing):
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
    if kind == "buy":
        body0, body1, roof0, roof1 = (255, 230, 150), (215, 160, 60), (230, 70, 60), (160, 35, 30)
    else:
        body0, body1, roof0, roof1 = (220, 240, 255), (130, 180, 230), (120, 130, 150), (70, 80, 100)
    # chimney
    d.rectangle(R(cx + 75, 90, cx + 118, 175), fill=roof1, outline=INK, width=6 * s)
    # body
    bm = Image.new("L", (Wc, Hc), 0)
    ImageDraw.Draw(bm).rounded_rectangle(R(cx - 150, 205, cx + 150, 525), 26 * s, fill=255)
    im.alpha_composite(shaded_fill(bm, body0, body1))
    d = ImageDraw.Draw(im)
    d.rounded_rectangle(R(cx - 150, 205, cx + 150, 525), 26 * s, outline=INK, width=8 * s)
    # roof
    rm = Image.new("L", (Wc, Hc), 0)
    pts = R(cx - 195, 225, cx, 55, cx + 195, 225)
    ImageDraw.Draw(rm).polygon(pts, fill=255)
    im.alpha_composite(shaded_fill(rm, roof0, roof1))
    d = ImageDraw.Draw(im)
    d.line(list(pts) + [pts[0], pts[1]], fill=INK, width=8 * s, joint="curve")
    d.line(R(cx - 160, 205, cx - 10, 72), fill=(255, 255, 255, 120), width=4 * s)
    if kind == "buy":   # gold crown on roof peak = "내 집"
        d.polygon(R(cx - 40, 62, cx - 40, 18, cx - 20, 40, cx, 10, cx + 20, 40, cx + 40, 18, cx + 40, 62), fill=(255, 215, 60), outline=INK)
        plate, ey = "아파트", 285
    else:               # key tag hanging from roof = "전세"
        d.line(R(cx - 120, 205, cx - 150, 280), fill=INK, width=4 * s)
        d.ellipse(R(cx - 190, 270, cx - 140, 320), fill=(200, 200, 210), outline=INK, width=5 * s)
        d.ellipse(R(cx - 175, 285, cx - 155, 305), fill=body1, outline=INK, width=3 * s)
        d.rectangle(R(cx - 170, 318, cx - 160, 380), fill=(200, 200, 210), outline=INK, width=3 * s)
        d.rectangle(R(cx - 160, 350, cx - 145, 360), fill=(200, 200, 210), outline=INK, width=3 * s)
        d.rectangle(R(cx - 160, 368, cx - 148, 378), fill=(200, 200, 210), outline=INK, width=3 * s)
        plate, ey = "예금", 285
    if face == "hurt":
        for ex in (-52, 52):
            for sg in (1, -1):
                d.line(R(cx + ex - 22, ey - 22 * sg, cx + ex + 22, ey + 22 * sg), fill=INK, width=11 * s)
        d.ellipse(R(cx - 22, ey + 48, cx + 22, ey + 92), fill=(90, 15, 20), outline=INK, width=5 * s)
        d.ellipse(R(cx + 92, ey - 50, cx + 114, ey - 20), fill=(120, 200, 255))
    elif face == "happy":
        for ex in (-52, 52):
            d.arc(R(cx + ex - 28, ey - 20, cx + ex + 28, ey + 30), 200, 340, fill=INK, width=11 * s)
        d.chord(R(cx - 48, ey + 36, cx + 48, ey + 100), 0, 180, fill=(90, 15, 20), outline=INK, width=5 * s)
    else:
        for ex in (-52, 52):
            d.ellipse(R(cx + ex - 27, ey - 22, cx + ex + 27, ey + 30), fill=WHITE, outline=INK, width=5 * s)
            px = cx + ex + 8
            d.ellipse(R(px - 12, ey - 2, px + 12, ey + 22), fill=INK)
            d.ellipse(R(px - 6, ey + 1, px, ey + 7), fill=WHITE)
            sg = 1 if ex < 0 else -1
            d.line(R(cx + ex - 33, ey - 40 - 12 * sg, cx + ex + 33, ey - 40 + 12 * sg), fill=INK, width=12 * s)
        if kind == "buy":
            d.arc(R(cx - 40, ey + 36, cx + 40, ey + 86), 20, 160, fill=INK, width=9 * s)
        else:
            d.chord(R(cx - 34, ey + 44, cx + 34, ey + 88), 0, 180, fill=(90, 15, 20), outline=INK, width=5 * s)
    for ex in (-100, 100):
        d.ellipse(R(cx + ex - 18, ey + 46, cx + ex + 18, ey + 66), fill=(255, 130, 130, 140))
    if facing < 0: im = im.transpose(Image.FLIP_LEFT_RIGHT)
    d = ImageDraw.Draw(im)
    d.rounded_rectangle(R(cx - 110, 422, cx + 110, 474), 14 * s, fill=(255, 255, 255, 240), outline=INK, width=4 * s)
    d.text((cx * s, 448 * s), plate, font=font(42 * s), fill=INK, anchor="mm")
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
    badge(fr, "부동산 링  EP.21", W / 2, 180, 34, (160, 20, 30), WHITE, 1)
    if k >= 1 and t < T_FOLLOW:
        a = clamp01((t - BND[1]) / 0.3)
        av, sv = hp_at(t)
        for side, val, name, col in ((0, av, "예금 5억", LDC), (1, sv, "아파트 5억", EXC)):
            x0 = 50 if side == 0 else 610; x1 = x0 + 420
            rrect(fr, (x0, 255, x1, 305), 14, (15, 15, 20, int(235 * a)), (240, 240, 240, int(255 * a)), 4)
            fw = (x1 - x0 - 12) * clamp01(val / 100)
            c = col if val > 35 else RED
            if fw > 2:
                bx0, bx1 = (x0 + 6, x0 + 6 + fw) if side == 0 else (x1 - 6 - fw, x1 - 6)
                rrect(fr, (bx0, 261, bx1, 299), 10, c + (int(255 * a),))
                if fw > 12: rrect(fr, (bx0 + 4, 264, bx1 - 4, 274), 5, (255, 255, 255, int(90 * a)))
            if a > 0.5:
                nm = text_img(name, 46, fill=WHITE, stroke=4, stroke_fill=INK)
                fr.alpha_composite(nm, (x0 - 10, 312) if side == 0 else (x1 - nm.width + 10, 312))
        paste(fr, text_img("VS", 64, fill=RED, stroke=5, stroke_fill=WHITE), W / 2, 280, 1, a)

CAPS = [
    "같은 5억, 은행에 넣을까 집을 살까? 예금 vs 아파트",
    "R1 예금: 원금 보장 · 언제든 인출 · 1년 예금 약 3.5% · 보호 한도 1억",
    "R2 아파트: 내가 살면 월세·전세 이자 0 → 5억 아파트면 연 약 1천만 원 절약",
    "R3 손익분기: 투자용이면 연 3.2%↑ · 실거주면 연 1.2%만 올라도 아파트 승",
    "R4 앞으로: 서울 공급 부족 · 지방 미분양 · 금리 내리면 예금 이자도 ↓",
    "판정승 아파트(실거주) · 투자용 지방 아파트라면 예금이 나을 수도",
    "1 예금 · 2 아파트, 번호+이유 댓글로!",
]

def caption(fr, t, k):
    a = clamp01((t - S[k][0] + 0.1) / 0.12)
    if a <= 0: return
    im = text_img(CAPS[k], 48, fill=WHITE, stroke=6, stroke_fill=(0, 0, 0), shadow=False)
    if im.width > W - 80: im = im.resize((W - 80, int(im.height * (W - 80) / im.width)), Image.LANCZOS)
    bw = im.width + 20
    rrect(fr, (W / 2 - bw / 2, 1622 - 50, W / 2 + bw / 2, 1622 + 50), 26, (0, 0, 0, int(160 * a)))
    paste(fr, im, W / 2, 1622, 1, a)

def note(fr, txt, a):
    lines = txt.split("\n")
    ys = [1512] if len(lines) == 1 else [1496, 1536]
    for ln, y in zip(lines, ys):
        im = text_img(ln, 34, fill=(205, 205, 205), bold=False)
        if im.width > W - 60: im = im.resize((W - 60, int(im.height * (W - 60) / im.width)), Image.LANCZOS)
        paste(fr, im, W / 2, y, 1, a)

# ---------- scenes ----------
JX, WX, CY = 285, 795, 1095

def intro(fr, t):
    lt = t - S[0][0]
    e = ease_out(lt / 0.35)
    paste(fr, text_img("같은 5억, 어디에 둘까?", 86, glow=(255, 190, 80)), W / 2, 285, pop(lt, 0.0), clamp01(lt / 0.1))
    if lt > 0.4:
        badge(fr, "집값 연 몇 % 올라야 이길까?", W / 2, 385, 40, (160, 20, 30), WHITE, clamp01((lt - 0.4) / 0.15))
    for side in (0, 1):
        off = (1 - e) * (-W if side == 0 else W)
        if side == 0:
            poly = [(0 + off, 430), (W / 2 + 90 + off, 430), (W / 2 - 90 + off, 1390), (0 + off, 1390)]
            c0, c1, edge = (130, 30, 40), (40, 8, 12), LDC
        else:
            poly = [(W / 2 + 90 + off, 430), (W + off, 430), (W + off, 1390), (W / 2 - 90 + off, 1390)]
            c0, c1, edge = (25, 60, 130), (8, 18, 45), EXC
        m = Image.new("L", (W, H), 0); ImageDraw.Draw(m).polygon(poly, fill=235)
        g = vgrad(W, H, c0, c1).convert("RGBA"); g.putalpha(m); fr.alpha_composite(g)
        lay = Image.new("RGBA", (W, H), (0, 0, 0, 0))
        ImageDraw.Draw(lay).line(poly + [poly[0]], fill=edge + (255,), width=6); fr.alpha_composite(lay)
        cx = (285 if side == 0 else 795) + off
        name, subs, col = (("예금 5억", ("은행 1년 예금", "원금 보장"), LDC) if side == 0 else ("아파트 5억", ("실거주 · 투자", "시세 변동"), EXC))
        paste(fr, text_img(name, 76, fill=WHITE, stroke=5, stroke_fill=INK), cx, 530, 1, 1)
        paste(fr, text_img("5억", 160, fill=WHITE, stroke=6, stroke_fill=INK, glow=col), cx, 690, pop(lt, 0.3 + side * 0.2), 1)
        paste(fr, text_img(subs[0], 44, fill=(235, 235, 235)), cx, 830, 1, clamp01((lt - 0.6) / 0.2))
        paste(fr, text_img(subs[1], 44, fill=(235, 235, 235)), cx, 888, 1, clamp01((lt - 0.7) / 0.2))
        if lt > 0.8:
            fighter(fr, cx, 1180, "rent" if side == 0 else "buy", "angry", 1 if side == 0 else -1, 0, 0.45 * pop(lt, 0.8 + side * 0.1))
    tq = dur(0) * 0.55
    if 0.4 < lt < tq + 0.15:
        va = 1 - clamp01((lt - tq) / 0.15)
        star_burst(fr, W / 2, 1010, 110 * va, RED, 1, n=10, rot=lt * 2, outline=WHITE)
        paste(fr, text_img("VS", 110, fill=WHITE, stroke=6, stroke_fill=INK), W / 2, 1005, pop(lt, 0.4) * va, 1)
    if lt > tq:
        paste(fr, text_img("누가 이길까?", 140, fill=WHITE, stroke=10, stroke_fill=RED, glow=(255, 40, 40)), W / 2, 1030,
              pop(lt, tq) * (1 + 0.04 * math.sin(lt * 12)), 1, rot=-4)

def fighters(fr, t, k):
    bob = 12 * math.sin(t * 7)
    jx, wx = JX, WX
    if k == 1 and t < S[1][0] + 0.4:
        e = ease_back((t - BND[1]) / 0.4)
        jx = -300 + (JX + 300) * e; wx = W + 300 - (W + 300 - WX) * e
    lp = max(punch_curve(t, x) for x in LAND_PUNCH)
    ep = max(punch_curve(t, x) for x in EXEC_PUNCH)
    ll, le = last_hit(t, "l"), last_hit(t, "e")
    lf = "hurt" if ll < 0.6 else "angry"
    ef = "hurt" if le < 0.8 else "angry"
    if k == 1 and t > T_D1[1] + 0.5: lf = "happy"
    if k == 3 and t > T_A3[2] + 0.5: ef = "happy"
    if k >= 5: ef = "happy"
    fall = ko_fall(t)
    if fall > 0: ef = "hurt"; lf = "happy"
    lsh = (random.uniform(-14, 14) if ll < 0.25 else 0) - 40 * max(0, 1 - ll / 0.3)
    esh = (random.uniform(-14, 14) if le < 0.25 else 0) + 40 * max(0, 1 - le / 0.3)
    fighter(fr, jx + lsh, CY + bob, "rent", lf, +1, lp, 1.0, rot=(7 if ll < 0.3 else 0))
    if fall > 0:
        paste(fr, floor_shadow(), wx, CY + 300, 1.3, 0.9)
        paste(fr, sprite("apt", "hurt", -1), wx - 20 * fall, CY + 190 * fall, 0.95, 1, rot=-82 * ease_out(fall))
    else:
        fighter(fr, wx + esh, CY - bob, "buy", ef, -1, ep, 1.0, rot=(-7 if le < 0.3 else 0))
    for te in LAND_PUNCH: impact(fr, t, te, WX - 150, CY - 20)
    for te in EXEC_PUNCH: impact(fr, t, te, JX + 150, CY - 20)

def round_badge(fr, lt, txt):
    badge(fr, txt, W / 2, 470, 46, (160, 20, 30), WHITE, clamp01(lt / 0.12))

FORE = (130, 70, 200)

def card(fr, y, txt, col, bg, a, sz=44, scale=1.0):
    rrect(fr, (70, y - 36, 1010, y + 36), 20, bg + (int(220 * a),), col + (int(255 * a),), 3)
    im = text_img(txt, sz, fill=WHITE)
    if im.width > 920: im = im.resize((920, int(im.height * 920 / im.width)), Image.LANCZOS)
    paste(fr, im, W / 2, y, scale, a)

def overlay(fr, t, k):
    lt = t - S[k][0]; dk = dur(k)
    if k == 1:
        round_badge(fr, lt, "ROUND 1 · 예금의 선제공격")
        card(fr, 566, "1년 예금 금리 약 3.5% (원본 2.8%보다 높아요)", LDC, (50, 12, 12), clamp01((lt - 0.2) / 0.15), 42)
        card(fr, 651, "5억 → 세후 연 약 1,500만 원", LDC, (50, 12, 12), clamp01((lt - dk * 0.35) / 0.15), 46)
        card(fr, 736, "예금자보호 1억 원 (2025.9~) → 5개 은행에 나눠 넣기", (200, 170, 60), (40, 30, 8), clamp01((lt - dk * 0.6) / 0.15), 38)
        for i, (x, tx) in enumerate(zip(T_D1, ["원금 보장!", "언제든 인출!"])):
            dmg(fr, t, x + 0.03, tx, WX - 40, 860, (255, 190, 180), 70, rise=20)
        note(fr, "※ 한국은행 2026년 9월 1년 정기예금 3.57% · 원본의 '예금자보호 5천만 원'은 옛 기준", clamp01((lt - 0.3) / 0.3))
    elif k == 2:
        round_badge(fr, lt, "ROUND 2 · 아파트의 반격")
        card(fr, 566, "내가 살면 월세 · 전세 이자가 0원", EXC, (10, 25, 60), clamp01((lt - 0.2) / 0.15), 46)
        card(fr, 651, "5억 아파트(전세 약 3억) → 연 약 1,050만 원 절약", EXC, (10, 25, 60), clamp01((lt - dk * 0.45) / 0.15), 40)
        for i, (x, tx) in enumerate(zip(T_A2, ["월세 0원!", "연 1천만!"])):
            dmg(fr, t, x + 0.03, tx, JX + 60, 860, (170, 210, 255), 70, rise=20)
        note(fr, "※ 전세가율 약 60% × 전월세전환율 약 3.5% 가정 · 취득세 550만(1.1%)·보유세 연 약 70만 차감", clamp01((lt - 0.3) / 0.3))
    elif k == 3:
        round_badge(fr, lt, "ROUND 3 · 집값 몇 % 올라야 이길까?")
        card(fr, 566, "투자용(시세차익만 비교) → 연 약 3.2%↑ 올라야 승", (200, 170, 60), (40, 30, 8), clamp01((lt - 0.2) / 0.15), 40)
        card(fr, 651, "실거주라면 → 연 약 1.2%만 올라도 아파트 승", EXC, (10, 25, 60), clamp01((lt - dk * 0.35) / 0.15), 42)
        card(fr, 736, "10년 실제: 전국 +27% · 서울 +71% · 5대 광역시 +11%", EXC, (10, 25, 60), clamp01((lt - dk * 0.6) / 0.15), 40)
        for i, (x, tx) in enumerate(zip(T_A3, ["1.2%면 승!", "서울 +71%!", "주거비 0!"])):
            dmg(fr, t, x + 0.03, tx, JX + 60, 790 + i * 70, (170, 210, 255), 58, rise=0)
        note(fr, "※ 10년 비교 · 예금 3.57%(세후) 복리 vs 아파트 · KB 2015.8→2025.8", clamp01((lt - 0.3) / 0.3))
    elif k == 4:
        a = clamp01(lt / 0.15)
        rrect(fr, (70, 418, 1010, 470), 16, (130, 70, 200) + (int(235 * a),))
        paste(fr, text_img("ROUND 4 · 앞으로는?   ⚠ 예측", 40, fill=WHITE, shadow=False), W / 2, 444, 1, a)
        card(fr, 536, "서울: 2027 입주 물량 적정치의 1/3 → 상승 압력", EXC, (10, 25, 60), clamp01((lt - 0.15) / 0.15), 40)
        card(fr, 621, "지방: 준공 후 미분양 2.8만 호 → 하락 위험", LDC, (50, 12, 12), clamp01((lt - dk * 0.3) / 0.15), 42)
        card(fr, 706, "금리가 내리면 예금 이자도 줄어요", EXC, (10, 25, 60), clamp01((lt - dk * 0.6) / 0.15), 44)
        dmg(fr, t, T_F4[0] + 0.03, "미분양!", WX - 40, 880, (255, 190, 180), 64, rise=10)
        dmg(fr, t, T_F4[1] + 0.03, "이자 ↓", JX + 60, 880, (170, 210, 255), 64, rise=10)
        note(fr, "※ 예측은 예측일 뿐 · 금융소득 연 2천만 원 넘으면 종합과세", clamp01((lt - 0.3) / 0.3))
    elif k == 5:
        a = clamp01(lt / 0.2)
        paste(fr, text_img("판정승!", 210, fill=WHITE, stroke=12, stroke_fill=(40, 90, 200), glow=(90, 160, 255)), W / 2, 560, pop(lt, 0.0, 0.3), a, rot=-5)
        badge(fr, "승자: 아파트 (내가 살 집이라면)", W / 2, 745, 48, (30, 70, 160), WHITE, clamp01((lt - 0.3) / 0.2))
        badge(fr, "투자용 지방 아파트라면 → 예금이 나을 수도", W / 2, 840, 38, (150, 30, 30), WHITE, clamp01((lt - dk * 0.4) / 0.2))
        note(fr, "※ 같은 5억 · 10년 단순 시뮬레이션 · 지역·단지에 따라 결과는 달라요 · 투자 권유 아님", clamp01((lt - 0.3) / 0.3))
    elif k == 6:
        paste(fr, text_img("당신의 선택은?", 130, glow=(255, 190, 80)), W / 2, 500, pop(lt, 0), 1)
        for i, (num, x, col) in enumerate((("1", JX, LDC), ("2", WX, EXC))):
            t0 = 0.3 + i * 0.2
            if lt > t0:
                star_burst(fr, x, 680, 100, col, 1, n=10, rot=lt * 1.5 * (1 if i else -1))
                paste(fr, text_img(num, 130, fill=WHITE, stroke=7, stroke_fill=INK), x, 675, pop(lt, t0), 1)
                paste(fr, emoji("🏦" if i == 0 else "🏠", 96), x + 120, 620, pop(lt, t0 + 0.15), 1)
        if lt > 0.7:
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

def ref_pose(t, k):
    if k in REF and REF[k][0] - 0.1 <= t < REF[k][0] + REF[k][1] + 0.2:
        return "call"
    if k in (2, 3, 4) and S[k][0] - 0.1 <= t < S[k][0] + 0.55:
        return "whistle"
    if k == 5:
        return "hands_up"
    if k == 6:
        return "cheer"
    return "idle"

def ref_bubble(fr, t, k):
    if k in REF:
        st, du, _, txt = REF[k]
        if st - 0.05 <= t < st + du + 0.35:
            a = clamp01((t - st + 0.05) / 0.12)
            speech(fr, txt, 540, 1075, a, 64 if k == 1 else 80)
    if k in (2, 3, 4) and S[k][0] - 0.05 <= t < S[k][0] + 0.55:
        speech(fr, "삐익!", 610, 1110, 1, 46, (40, 40, 50))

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
    else:
        fighters(fr, t, k)
        draw_referee(fr, t, ref_pose(t, k), 540, 1478, 0.8, clamp01((t - BND[1]) / 0.3))
    hud(fr, t, k)
    overlay(fr, t, k)
    if k >= 1: ref_bubble(fr, t, k)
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
    for k_, (st, du, d, txt) in REF.items():
        i0 = int(st * SR); voice[i0:i0 + len(d)] += 1.1 * d[:N - i0]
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
    add(sfx, boing, S[0][0] + dur(0) * 0.55, 0.4)
    add(sfx, ching, S[2][0] + dur(2) * 0.3, 0.35)
    for te in ALL_HITS: add(sfx, punch, te, 0.9)
    add(sfx, crowd, S[5][0] + 0.2, 0.45); add(sfx, crowd, S[5][1], 0.4)
    add(sfx, bell, S[5][0] - 0.1, 0.5); add(sfx, bell, S[5][0] + 0.25, 0.45)
    for k in range(1, NL): add(sfx, wh, BND[k] - 0.12, 0.3)
    add(sfx, wh, T_FOLLOW - 0.1, 0.35)
    tw_ = np.arange(int(0.45 * SR)) / SR
    whistle_ref = (np.sin(2 * np.pi * 2900 * tw_) * (0.6 + 0.4 * np.sin(2 * np.pi * 38 * tw_))) * np.minimum(1, tw_ / 0.02) * np.exp(-tw_ * 2.5)
    for k_ in REF: add(sfx, whistle_ref, REF[k_][0] - 0.35, 0.28)
    for k_ in (2, 3, 4): add(sfx, whistle_ref, S[k_][0] - 0.05, 0.25)
    add(sfx, tap, T_TAP, 0.8); add(sfx, ding, T_TAP + 0.05, 0.45)
    mix = np.tanh((voice + bgm + sfx) * 1.1) * 0.92
    fl = int(0.6 * SR); mix[-fl:] *= np.linspace(1, 0, fl)
    with wave.open(f"{D}/mix35.wav", "w") as w:
        w.setnchannels(1); w.setsampwidth(2); w.setframerate(SR)
        w.writeframes((mix * 32767).astype(np.int16).tobytes())

if __name__ == "__main__":
    print("total", round(TOTAL, 2), [round(a, 2) for a, b in S], "follow", round(T_FOLLOW, 2))
    if sys.argv[1:]:
        for s in sys.argv[1:]:
            Image.frombytes("RGB", (W, H), render(int(float(s) * FPS))).save(f"{D}/p35_{s}.png")
        sys.exit()
    build_audio()
    out = f"{D}/reel35.mp4"
    p = subprocess.Popen(["ffmpeg", "-y", "-v", "error", "-f", "rawvideo", "-pix_fmt", "rgb24", "-s", f"{W}x{H}", "-r", str(FPS),
                          "-i", "-", "-i", f"{D}/mix35.wav", "-c:v", "libx264", "-preset", "slow", "-crf", "17",
                          "-pix_fmt", "yuv420p", "-c:a", "aac", "-b:a", "192k", "-movflags", "+faststart", "-shortest", out],
                         stdin=subprocess.PIPE)
    with Pool(4) as pool:
        for b in pool.imap(render, range(NF), chunksize=8): p.stdin.write(b)
    p.stdin.close(); p.wait(); print("done", out)
