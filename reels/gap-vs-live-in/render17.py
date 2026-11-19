import sys, os, math, random, wave, subprocess
from multiprocessing import Pool
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from lib3 import *

D = os.path.dirname(os.path.abspath(__file__))
LDC = (240, 175, 60)     # 갭투자 (gold)
EXC = (110, 195, 255)    # 실거주 (sky blue)


# ---------- timeline ----------
def wav_read(p):
    with wave.open(p) as w:
        return w.getframerate(), np.frombuffer(w.readframes(w.getnframes()), dtype=np.int16).astype(np.float32) / 32768

NL = 6
LEAD, GAP, TAIL = 0.12, 0.1, 1.6
clips = []; t = LEAD
for i in range(1, NL + 1):
    sr, d = wav_read(f"{D}/g8/n{i}.wav")
    clips.append((t, len(d) / sr, d, sr)); t += len(d) / sr + GAP
TOTAL = t - GAP + TAIL
NF = int(TOTAL * FPS)
S = [(c[0], c[0] + c[1]) for c in clips]
BND = [0.0] + [S[k][0] - 0.06 for k in range(1, NL)] + [TOTAL]
def dur(k): return S[k][1] - S[k][0]

T_G1 = [S[1][0] + dur(1) * f for f in (0.33, 0.48)]          # 갭 combo -> 실거주 (수익률)
T_L1 = S[1][0] + dur(1) * 0.85                               # 실거주 반격 (대출 쓰면 똑같다) -> 갭
T_G2 = [S[2][0] + dur(2) * f for f in (0.48, 0.82)]          # 갭 연타 (이자 0 빚, DSR 무관) -> 실거주
T_TB = S[3][0] + dur(3) * 0.38                               # 토허제 blocks -> 갭
T_L3 = S[3][0] + dur(3) * 0.8                                # 실거주 펀치 (비과세) -> 갭
T_FOLLOW = S[5][0] + dur(5) * 0.5
T_TAP = S[5][1] + 0.15
T_C = T_G1                       # (used by legacy sound cue)
LAND_PUNCH = T_G1 + T_G2         # 갭투자 punches
EXEC_PUNCH = [T_L1, T_L3]        # 실거주 punches
ALL_HITS = LAND_PUNCH + EXEC_PUNCH + [T_TB]

def hp_at(t):
    l, e = 100.0, 100.0   # l = 갭투자, e = 실거주
    for tg in T_G1: e -= 10 * ease_out((t - tg) / 0.25)
    l -= 12 * ease_out((t - T_L1) / 0.35)
    for tg in T_G2: e -= 16 * ease_out((t - tg) / 0.3)
    l -= 20 * ease_out((t - T_TB) / 0.35)
    l -= 20 * ease_out((t - T_L3) / 0.35)
    return l, e

def last_hit(t, who):
    ts = EXEC_PUNCH + [T_TB] if who == "l" else LAND_PUNCH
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
    if kind == "gap":
        body0, body1, roof0, roof1 = (255, 235, 175), (220, 170, 80), (215, 120, 50), (150, 75, 30)
    else:
        body0, body1, roof0, roof1 = (225, 242, 255), (135, 185, 235), (70, 95, 160), (40, 55, 105)
    d.rectangle(R(cx + 75, 90, cx + 118, 175), fill=roof1, outline=INK, width=6 * s)
    bm = Image.new("L", (Wc, Hc), 0)
    ImageDraw.Draw(bm).rounded_rectangle(R(cx - 150, 205, cx + 150, 525), 26 * s, fill=255)
    im.alpha_composite(shaded_fill(bm, body0, body1))
    d = ImageDraw.Draw(im)
    d.rounded_rectangle(R(cx - 150, 205, cx + 150, 525), 26 * s, outline=INK, width=8 * s)
    rm = Image.new("L", (Wc, Hc), 0)
    pts = R(cx - 195, 225, cx, 55, cx + 195, 225)
    ImageDraw.Draw(rm).polygon(pts, fill=255)
    im.alpha_composite(shaded_fill(rm, roof0, roof1))
    d = ImageDraw.Draw(im)
    d.line(list(pts) + [pts[0], pts[1]], fill=INK, width=8 * s, joint="curve")
    if kind == "gap":   # coin stack on the roof peak
        for k in range(5):
            y = 58 - k * 15
            d.ellipse(R(cx - 38, y - 10, cx + 38, y + 12), fill=(255, 205, 70), outline=INK, width=3 * s)
        plate, ey = "갭투자", 295
    else:               # attic window with a family inside
        d.ellipse(R(cx - 48, 110, cx + 48, 200), fill=(255, 235, 170), outline=INK, width=5 * s)
        for hx, hr, by in ((-22, 11, 182), (22, 11, 182), (0, 8, 186)):
            d.ellipse(R(cx + hx - hr, by - 38 - hr, cx + hx + hr, by - 38 + hr), fill=(90, 60, 50))
            d.rounded_rectangle(R(cx + hx - hr - 3, by - 26, cx + hx + hr + 3, by), 6 * s, fill=(230, 90, 80))
        plate, ey = "실거주", 295
    face_col = INK
    if face == "hurt":
        for ex in (-52, 52):
            for sg in (1, -1):
                d.line(R(cx + ex - 22, ey - 22 * sg, cx + ex + 22, ey + 22 * sg), fill=face_col, width=11 * s)
        d.ellipse(R(cx - 22, ey + 40, cx + 22, ey + 84), fill=(140, 20, 30), outline=face_col, width=5 * s)
        d.ellipse(R(cx + 92, ey - 50, cx + 114, ey - 20), fill=(120, 200, 255))
    elif face == "happy":
        for ex in (-52, 52):
            d.arc(R(cx + ex - 28, ey - 20, cx + ex + 28, ey + 30), 200, 340, fill=face_col, width=11 * s)
        d.chord(R(cx - 48, ey + 30, cx + 48, ey + 94), 0, 180, fill=(140, 20, 30), outline=face_col, width=5 * s)
    else:
        for ex in (-52, 52):
            d.ellipse(R(cx + ex - 27, ey - 22, cx + ex + 27, ey + 30), fill=WHITE, outline=INK, width=5 * s)
            px = cx + ex + 8
            d.ellipse(R(px - 12, ey - 2, px + 12, ey + 22), fill=INK)
            d.ellipse(R(px - 6, ey + 1, px, ey + 7), fill=WHITE)
            sg = 1 if ex < 0 else -1
            d.line(R(cx + ex - 33, ey - 40 - 12 * sg, cx + ex + 33, ey - 40 + 12 * sg), fill=face_col, width=12 * s)
        d.arc(R(cx - 40, ey + 30, cx + 40, ey + 80), 20, 160, fill=face_col, width=9 * s)
    if True:
        for ex in (-100, 100):
            d.ellipse(R(cx + ex - 18, ey + 44, cx + ex + 18, ey + 64), fill=(255, 130, 130, 140))
    if facing < 0: im = im.transpose(Image.FLIP_LEFT_RIGHT)
    d = ImageDraw.Draw(im)
    if kind == "gap":   # tenant tag (after flip so text reads correctly)
        d.rounded_rectangle(R(cx + 62, 222, cx + 146, 266), 8 * s, fill=(255, 255, 255, 230), outline=(200, 120, 30), width=4 * s)
        d.text(((cx + 104) * s, 244 * s), "세입자", font=font(24 * s), fill=(160, 90, 20), anchor="mm")
    d.rounded_rectangle(R(cx - 100, 412, cx + 100, 466), 14 * s, fill=(255, 255, 255, 240), outline=INK, width=4 * s)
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
    badge(fr, "부동산 링  EP.8", W / 2, 180, 34, (160, 20, 30), WHITE, 1)
    if k >= 1 and t < T_FOLLOW:
        a = clamp01((t - BND[1]) / 0.3)
        av, sv = hp_at(t)
        for side, val, name, col in ((0, av, "전세 끼고 (갭투자)", LDC), (1, sv, "실거주", EXC)):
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
    "똑같은 8억 아파트, 전세 끼고 사기 vs 실거주로 사기",
    "R1 수익률: +10%면 갭 26.7% · 실거주도 대출 5억이면 26.7% (같아요!)",
    "R2 빚의 비용: 대출이자 연 약 2,440만 vs 내 집 월세 연 약 1,750만",
    "R3 규제: 서울 전역 토지거래허가구역 → 갭투자 사실상 금지 · 실거주 비과세",
    "서울은 실거주 · 규제 밖은 대출 어려우면 갭, 금리 감당되면 실거주",
    "1 갭투자 · 2 실거주, 번호+이유 댓글로!",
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
    paste(fr, text_img("똑같은 8억 아파트", 84, glow=(255, 190, 80)), W / 2, 285, pop(lt, 0.0), clamp01(lt / 0.1))
    if lt > 0.5:
        badge(fr, "같은 내 돈 3억으로 비교", W / 2, 385, 40, (160, 20, 30), WHITE, clamp01((lt - 0.5) / 0.15))
    for side in (0, 1):
        off = (1 - e) * (-W if side == 0 else W)
        if side == 0:
            poly = [(0 + off, 430), (W / 2 + 90 + off, 430), (W / 2 - 90 + off, 1390), (0 + off, 1390)]
            c0, c1, edge = (130, 90, 25), (40, 26, 8), LDC
        else:
            poly = [(W / 2 + 90 + off, 430), (W + off, 430), (W + off, 1390), (W / 2 - 90 + off, 1390)]
            c0, c1, edge = (30, 70, 130), (8, 20, 45), EXC
        m = Image.new("L", (W, H), 0); ImageDraw.Draw(m).polygon(poly, fill=235)
        g = vgrad(W, H, c0, c1).convert("RGBA"); g.putalpha(m); fr.alpha_composite(g)
        lay = Image.new("RGBA", (W, H), (0, 0, 0, 0))
        ImageDraw.Draw(lay).line(poly + [poly[0]], fill=edge + (255,), width=6); fr.alpha_composite(lay)
        cx = (285 if side == 0 else 795) + off
        if side == 0:
            paste(fr, text_img("전세 끼고", 80, fill=WHITE, stroke=5, stroke_fill=INK), cx, 530, 1, 1)
            paste(fr, text_img("8억", 160, glow=(255, 190, 80)), cx, 690, pop(lt, 0.3), 1)
            subs = ("전세 5억 + 내 돈 3억", "세입자가 거주")
        else:
            paste(fr, text_img("실거주", 80, fill=WHITE, stroke=5, stroke_fill=INK), cx, 530, 1, 1)
            paste(fr, text_img("8억", 160, fill=(200, 230, 255), stroke=6, stroke_fill=INK, glow=EXC), cx, 690, pop(lt, 0.55), 1)
            subs = ("대출 5억 + 내 돈 3억", "내가 거주")
        paste(fr, text_img(subs[0], 42, fill=(235, 235, 235)), cx, 830, 1, clamp01((lt - 0.7) / 0.2))
        paste(fr, text_img(subs[1], 44, fill=(235, 235, 235)), cx, 888, 1, clamp01((lt - 0.8) / 0.2))
        if lt > 0.9:
            fighter(fr, cx, 1180, "gap" if side == 0 else "live", "angry", 1 if side == 0 else -1, 0, 0.45 * pop(lt, 0.9 + side * 0.1))
    tq = dur(0) * 0.5
    if 0.45 < lt < tq + 0.15:
        va = 1 - clamp01((lt - tq) / 0.15)
        star_burst(fr, W / 2, 1010, 110 * va, RED, 1, n=10, rot=lt * 2, outline=WHITE)
        paste(fr, text_img("VS", 110, fill=WHITE, stroke=6, stroke_fill=INK), W / 2, 1005, pop(lt, 0.45) * va, 1)
    if lt > tq:
        sh = math.sin(lt * 40) * 6 if lt - tq < 0.3 else 0
        paste(fr, text_img("누가 더 남을까?", 130, fill=WHITE, stroke=10, stroke_fill=RED, glow=(255, 40, 40)), W / 2 + sh, 1030,
              pop(lt, tq) * (1 + 0.04 * math.sin(lt * 12)), 1, rot=-4)
    note(fr, "※ 실거주를 '내 돈 8억'으로 보면 착시! 대출 5억을 쓰면 갭투자와 같은 내 돈 3억이에요", clamp01((lt - 1) / 0.3))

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
    if k == 2 and t > T_G2[1] + 0.5: lf = "happy"
    if k == 3 and t > T_L3 + 0.5: ef = "happy"
    if k == 5: lf = ef = "happy"
    lsh = (random.uniform(-14, 14) if ll < 0.25 else 0) - 40 * max(0, 1 - ll / 0.3)
    esh = (random.uniform(-14, 14) if le < 0.25 else 0) + 40 * max(0, 1 - le / 0.3)
    fighter(fr, jx + lsh, CY + bob, "gap", lf, +1, lp, 1.0, rot=(7 if ll < 0.3 else 0))
    fighter(fr, wx + esh, CY - bob, "live", ef, -1, ep, 1.0, rot=(-7 if le < 0.3 else 0))
    for te in LAND_PUNCH: impact(fr, t, te, WX - 150, CY - 20)
    for te in EXEC_PUNCH: impact(fr, t, te, JX + 150, CY - 20)
    impact(fr, t, T_TB, jx, CY - 230, (255, 90, 60))
    drop_blocks(fr, t, T_TB, jx, CY - 240, "토허제", (200, 40, 50))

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
        round_badge(fr, lt, "ROUND 1 · 수익률 착시")
        card(fr, 566, "집값 +10%(8천만) → 갭투자 내 돈 3억 기준 +26.7%", LDC, (50, 35, 8), clamp01((lt - 0.2) / 0.15), 42)
        card(fr, 651, "실거주도 대출 5억이면 내 돈 3억 → +26.7% (같아요!)", EXC, (10, 30, 60), clamp01((lt - dk * 0.6) / 0.15), 40)
        for i, (tg, tx) in enumerate(zip(T_G1, ["+26.7%!", "내 돈 3억!"])):
            dmg(fr, t, tg + 0.03, tx, WX - 40, 790 + i * 90, (255, 210, 80), 72, rise=0)
        dmg(fr, t, T_L1 + 0.05, "대출 쓰면 똑같다!", JX + 70, 860, (150, 210, 255), 66, rise=30)
        note(fr, "※ 실거주를 '내 돈 8억'으로 보면 +10%라 착시 · 레버리지는 둘 다 5억 (전세금 vs 대출)\n※ 반대로 집값 -10%면 둘 다 내 돈 기준 -26.7%", clamp01((lt - 0.3) / 0.3))
    elif k == 2:
        round_badge(fr, lt, "ROUND 2 · 빚의 비용")
        card(fr, 566, "실거주: 대출 5억 이자 연 약 2,440만 (금리 4.88%)", EXC, (10, 30, 60), clamp01((lt - 0.2) / 0.15), 42)
        card(fr, 651, "갭투자: 전세금 이자 0 · 내가 살 집 월세 연 약 1,750만", LDC, (50, 35, 8), clamp01((lt - dk * 0.3) / 0.15), 40)
        card(fr, 736, "실거주 대출 5억 → 연소득 약 8천만 필요 (DSR 40%)", EXC, (10, 30, 60), clamp01((lt - dk * 0.65) / 0.15), 40)
        for i, (tg, tx) in enumerate(zip(T_G2, ["연 690만 차이!", "DSR 무관!"])):
            dmg(fr, t, tg + 0.03, tx, WX - 40, 880, (255, 210, 80), 70, rise=20)
        note(fr, "※ 월세: 전세 5억 상당을 서울 아파트 전월세전환율 약 3.5%(민간 집계)로 환산\n※ 금리: 한국은행 2026년 9월 주담대 신규취급 4.88% · 30년 원리금균등 월 약 265만", clamp01((lt - 0.3) / 0.3))
    elif k == 3:
        round_badge(fr, lt, "ROUND 3 · 규제 & 세금")
        card(fr, 566, "서울 전역·경기 15곳 토허구역 → 2년 실거주 의무", (200, 80, 80), (50, 10, 10), clamp01((lt - 0.2) / 0.15), 42)
        card(fr, 651, "갭투자 사실상 금지 (무주택자 입주 유예 최장 2년)", (200, 80, 80), (50, 10, 10), clamp01((lt - dk * 0.3) / 0.15), 40)
        card(fr, 736, "실거주 2년 → 12억까지 양도세 비과세", EXC, (10, 30, 60), clamp01((lt - dk * 0.62) / 0.15), 44)
        dmg(fr, t, T_L3 + 0.05, "비과세!", JX + 70, 900, (150, 210, 255), 80, rise=20)
        note(fr, "※ 토허구역 2026년 12월 31일까지(연장 검토) · 입주 유예는 2026년 5월 도입, 2028년 5월까지 입주\n※ 갭투자 리스크: 역전세 시 보증금 차액 반환 · 실거주 리스크: 금리 상승", clamp01((lt - 0.3) / 0.3))
    elif k == 4:
        e = ease_out(lt / 0.3)
        rrect(fr, (50, 400 + (1 - e) * 60, 1030, 990), 36, (10, 10, 14, int(238 * e)), GOLD[1] + (int(255 * e),), 5)
        badge(fr, "심판 판정: 박빙!", W / 2, 465, 44, (160, 20, 30), WHITE, e)
        rows = [("서울 (토지거래허가구역)", "실거주", EXC, 0.3), ("규제 밖 · 대출이 어려우면", "갭투자", LDC, dk * 0.42),
                ("규제 밖 · 금리 감당 가능", "실거주", EXC, dk * 0.7), ("공통 체크", "역전세 · 금리 · DSR", GOLD[1], dk * 0.85)]
        for i, (a_, b_, col, t0) in enumerate(rows):
            if lt < t0: continue
            y = 560 + i * 100
            rrect(fr, (80, y - 42, 1000, y + 42), 22, col + (60,), col + (255,), 3)
            im1 = text_img(a_, 38, fill=WHITE)
            fr.alpha_composite(im1, (100, int(y - im1.height / 2)))
            im2 = text_img(b_, 46 if len(b_) < 8 else 36, fill=WHITE, stroke=4, stroke_fill=INK)
            paste(fr, im2, 990 - im2.width / 2, y, pop(lt, t0), 1)
        note(fr, "※ 집값이 똑같이 오르면 수익률도 같아요 → 차이는 빚의 비용 · 규제 · 세금 · 투자 권유 아님", clamp01((lt - 0.5) / 0.3))
    elif k == 5:
        paste(fr, text_img("당신의 선택은?", 130, glow=(255, 190, 80)), W / 2, 500, pop(lt, 0), 1)
        for i, (num, x, col) in enumerate((("1", JX, LDC), ("2", WX, EXC))):
            t0 = 0.4 + i * 0.25
            if lt > t0:
                star_burst(fr, x, 680, 100, col, 1, n=10, rot=lt * 1.5 * (1 if i else -1))
                paste(fr, text_img(num, 130, fill=WHITE, stroke=7, stroke_fill=INK), x, 675, pop(lt, t0) * (1 + 0.07 * math.sin(lt * 9 + i * 3)), 1)
                paste(fr, emoji("💰" if i == 0 else "🏡", 96), x + 120, 620, pop(lt, t0 + 0.15), 1, rot=12 * math.sin(lt * 6 + i))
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
    for k in (1, 2, 3): add(sfx, bell, S[k][0] + 0.02, 0.45)
    add(sfx, bell, S[4][0] + 0.02, 0.4); add(sfx, bell, S[4][0] + 0.3, 0.35); add(sfx, crowd, T_L3 + 0.1, 0.3)
    add(sfx, ching, S[1][0] + 0.45, 0.3); add(sfx, ching, S[1][0] + dur(1) * 0.35, 0.3)
    add(sfx, whistle, T_TB - 0.55, 0.4)
    for te in ALL_HITS: add(sfx, punch, te, 0.9)
    add(sfx, crowd, T_G1[-1] + 0.2, 0.3); add(sfx, crowd, T_G2[1] + 0.1, 0.3); add(sfx, crowd, S[4][0] + 0.2, 0.3)
    for k in range(1, NL): add(sfx, wh, BND[k] - 0.12, 0.3)
    add(sfx, wh, T_FOLLOW - 0.1, 0.35)
    add(sfx, tap, T_TAP, 0.8); add(sfx, ding, T_TAP + 0.05, 0.45)
    mix = np.tanh((voice + bgm + sfx) * 1.1) * 0.92
    fl = int(0.6 * SR); mix[-fl:] *= np.linspace(1, 0, fl)
    with wave.open(f"{D}/mix17.wav", "w") as w:
        w.setnchannels(1); w.setsampwidth(2); w.setframerate(SR)
        w.writeframes((mix * 32767).astype(np.int16).tobytes())

if __name__ == "__main__":
    print("total", round(TOTAL, 2), [round(a, 2) for a, b in S], "follow", round(T_FOLLOW, 2))
    if sys.argv[1:]:
        for s in sys.argv[1:]:
            Image.frombytes("RGB", (W, H), render(int(float(s) * FPS))).save(f"{D}/p17_{s}.png")
        sys.exit()
    build_audio()
    out = f"{D}/reel17.mp4"
    p = subprocess.Popen(["ffmpeg", "-y", "-v", "error", "-f", "rawvideo", "-pix_fmt", "rgb24", "-s", f"{W}x{H}", "-r", str(FPS),
                          "-i", "-", "-i", f"{D}/mix17.wav", "-c:v", "libx264", "-preset", "slow", "-crf", "17",
                          "-pix_fmt", "yuv420p", "-c:a", "aac", "-b:a", "192k", "-movflags", "+faststart", "-shortest", out],
                         stdin=subprocess.PIPE)
    with Pool(4) as pool:
        for b in pool.imap(render, range(NF), chunksize=8): p.stdin.write(b)
    p.stdin.close(); p.wait(); print("done", out)
