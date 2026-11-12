import sys, os, math, random, wave, subprocess
from multiprocessing import Pool
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from common import *

D = os.path.dirname(os.path.abspath(__file__))
BLUE = (70, 150, 255)
BLUE_L = (170, 210, 255)
GREEN = (90, 230, 120)
INK = (22, 18, 26)
IGBLUE = (0, 149, 246)

# ---------- narration / timeline ----------
for i in range(1, 8):
    g = f"{D}/c/g{i}.wav"
    if not os.path.exists(g):
        subprocess.run(["ffmpeg", "-y", "-v", "error", "-i", f"{D}/c/f{i}.wav", "-af", "atempo=1.05", g], check=True)

def wav_read(p):
    with wave.open(p) as w:
        return w.getframerate(), np.frombuffer(w.readframes(w.getnframes()), dtype=np.int16).astype(np.float32) / 32768

LEAD, GAP, TAIL = 0.12, 0.1, 1.6
clips = []; t = LEAD
for i in range(1, 8):
    sr, d = wav_read(f"{D}/c/g{i}.wav")
    clips.append((t, len(d) / sr, d, sr)); t += len(d) / sr + GAP
TOTAL = t - GAP + TAIL
NF = int(TOTAL * FPS)
S = [(c[0], c[0] + c[1]) for c in clips]
BND = [0.0] + [S[k][0] - 0.06 for k in range(1, 7)] + [TOTAL]
def dur(k): return S[k][1] - S[k][0]

T_FIGHT = S[1][0] + dur(1) * 0.72
T_P1 = S[2][0] + 0.55
T_C = [S[3][0] + dur(3) * f for f in (0.45, 0.62, 0.78)]
T_TW = [S[5][0] + 0.45, S[5][0] + dur(5) * 0.5, S[5][0] + dur(5) * 0.8]
T_FOLLOW = S[6][0] + dur(6) * 0.5          # follow card appears
T_TAP = S[6][1] + 0.15                      # tap on follow button

def hp_at(t):
    j, w = 100.0, 100.0
    w -= 45 * ease_out((t - T_P1) / 0.4)
    for tc in T_C: j -= 17 * ease_out((t - tc) / 0.25)
    j -= 10 * ease_out((t - T_TW[0]) / 0.3)
    j -= 8 * ease_out((t - T_TW[1]) / 0.3)
    w += 12 * ease_out((t - T_TW[2]) / 0.4)
    return j, w

def last_hit(t, who):
    ts = [T_P1] if who == "w" else T_C + T_TW[:2]
    ps = [x for x in ts if x <= t]
    return t - max(ps) if ps else 99

# ---------- helpers ----------
def vgrad(w, h, c0, c1):
    a = np.linspace(0, 1, h)[:, None, None]
    arr = np.array(c0, np.float32)[None, None] * (1 - a) + np.array(c1, np.float32)[None, None] * a
    return Image.fromarray(np.repeat(arr, w, 1).astype(np.uint8))

def shaded_fill(mask, c_top, c_bot):
    g = vgrad(mask.width, mask.height, c_top, c_bot).convert("RGBA"); g.putalpha(mask); return g

def lighten(c, f): return tuple(int(min(255, v + (255 - v) * f)) for v in c)
def darken(c, f): return tuple(int(v * (1 - f)) for v in c)

# ---------- arena background (static) ----------
def build_arena():
    base = vgrad(W, H, (8, 8, 16), (24, 16, 10)).convert("RGBA")
    # city bokeh top
    cb = BG.crop((0, 0, W, int(H * 0.6))).convert("RGBA")
    m = Image.fromarray((np.linspace(140, 0, cb.height)[:, None] * np.ones((1, W))).astype(np.uint8))
    cb.putalpha(m); base.alpha_composite(cb)
    # light beams
    lay = Image.new("RGBA", (W, H), (0, 0, 0, 0)); d = ImageDraw.Draw(lay)
    for (x0, x1, col) in ((180, 420, (255, 210, 140)), (900, 640, (150, 190, 255)), (540, 540, (255, 240, 210))):
        d.polygon([(x0 - 30, 0), (x0 + 30, 0), (x1 + 260, 1450), (x1 - 260, 1450)], fill=col + (38,))
    lay = lay.filter(ImageFilter.GaussianBlur(30)); base.alpha_composite(lay)
    # crowd silhouettes
    lay = Image.new("RGBA", (W, H), (0, 0, 0, 0)); d = ImageDraw.Draw(lay)
    rnd = random.Random(5)
    for row, (y, sc, col) in enumerate(((1060, 0.8, (14, 12, 20)), (1110, 1.0, (9, 8, 13)))):
        x = -30
        while x < W + 40:
            r = rnd.uniform(22, 30) * sc
            hy = y + rnd.uniform(-10, 10)
            d.ellipse((x - r, hy - r, x + r, hy + r), fill=col + (255,))
            d.rounded_rectangle((x - r * 1.9, hy + r * 0.8, x + r * 1.9, hy + r * 5), int(r), fill=col + (255,))
            x += r * 2.6 + rnd.uniform(0, 12)
    base.alpha_composite(lay)
    # ring floor
    fl = Image.new("L", (W, H), 0)
    ImageDraw.Draw(fl).polygon([(-200, 1330), (W + 200, 1330), (W + 600, H), (-600, H)], fill=255)
    floor = vgrad(W, H, (60, 46, 34), (20, 14, 10)).convert("RGBA")
    floor.putalpha(fl); base.alpha_composite(floor)
    lay = Image.new("RGBA", (W, H), (0, 0, 0, 0)); d = ImageDraw.Draw(lay)
    d.line((-200, 1330, W + 200, 1330), fill=(255, 220, 160, 120), width=4)
    # ropes + posts (behind fighters)
    for (y, col) in ((1170, (200, 40, 55)), (1235, (235, 235, 235)), (1300, (40, 80, 200))):
        d.line((0, y, W, y), fill=darken(col, 0.4) + (255,), width=14)
        d.line((0, y - 3, W, y - 3), fill=col + (255,), width=7)
    for px in (30, W - 30):
        d.rounded_rectangle((px - 20, 1120, px + 20, 1360), 8, fill=(190, 190, 200, 255), outline=(40, 40, 50, 255), width=4)
    base.alpha_composite(lay)
    # spotlight on floor
    sp = Image.new("L", (W, H), 0)
    ImageDraw.Draw(sp).ellipse((W / 2 - 560, 1280, W / 2 + 560, 1620), fill=90)
    sp = sp.filter(ImageFilter.GaussianBlur(60))
    l2 = Image.new("RGBA", (W, H), (255, 225, 170, 0)); l2.putalpha(sp); base.alpha_composite(l2)
    # vignette
    yy = np.linspace(-1, 1, H)[:, None]; xx = np.linspace(-1, 1, W)[None, :]
    v = np.clip((xx ** 2 * 0.6 + yy ** 2 * 0.5) - 0.15, 0, 1) * 200
    vg = Image.new("RGBA", (W, H), (0, 0, 0, 0)); vg.putalpha(Image.fromarray(v.astype(np.uint8)))
    base.alpha_composite(vg)
    return base
ARENA = build_arena()
FLASHES = [(random.uniform(40, W - 40), random.uniform(1040, 1150), random.uniform(0, TOTAL)) for _ in range(70)]

# ---------- characters (supersampled, cached) ----------
SS = 2
_char = {}
def char_sprite(body, roof, face, label, facing):
    key = (body, face, label, facing)
    if key in _char: return _char[key]
    Wc, Hc = 520 * SS, 600 * SS
    s = SS
    im = Image.new("RGBA", (Wc, Hc), (0, 0, 0, 0)); d = ImageDraw.Draw(im)
    ox = Wc // 2
    def R(*v): return tuple(int(x * s) for x in v)
    # legs + shoes
    for lx in (-60, 60):
        d.rounded_rectangle((ox + (lx - 22) * s, 460 * s, ox + (lx + 22) * s, 535 * s), 10 * s, fill=(34, 30, 40))
        d.ellipse((ox + (lx - 46) * s, 512 * s, ox + (lx + 42) * s, 552 * s), fill=(25, 22, 30), outline=INK, width=4 * s)
        d.ellipse((ox + (lx - 34) * s, 518 * s, ox + (lx - 4) * s, 532 * s), fill=(90, 90, 110))
    # body gradient
    bm = Image.new("L", (Wc, Hc), 0)
    ImageDraw.Draw(bm).rounded_rectangle((ox - 140 * s, 195 * s, ox + 140 * s, 475 * s), 30 * s, fill=255)
    im.alpha_composite(shaded_fill(bm, lighten(body, 0.25), darken(body, 0.18)))
    # side shade
    sm = Image.new("L", (Wc, Hc), 0)
    ImageDraw.Draw(sm).rounded_rectangle((ox + 85 * s, 195 * s, ox + 140 * s, 475 * s), 30 * s, fill=70)
    sm = Image.fromarray(np.minimum(np.asarray(sm), np.asarray(bm)))
    sh = Image.new("RGBA", (Wc, Hc), (0, 0, 0, 0)); sh.putalpha(sm); im.alpha_composite(sh)
    d = ImageDraw.Draw(im)
    d.rounded_rectangle((ox - 140 * s, 195 * s, ox + 140 * s, 475 * s), 30 * s, outline=INK, width=8 * s)
    # chimney
    d.rectangle((ox + 70 * s, 80 * s, ox + 112 * s, 165 * s), fill=darken(roof, 0.1), outline=INK, width=6 * s)
    # roof gradient
    rm = Image.new("L", (Wc, Hc), 0)
    pts = [(ox - 185 * s, 220 * s), (ox, 55 * s), (ox + 185 * s, 220 * s)]
    ImageDraw.Draw(rm).polygon(pts, fill=255)
    im.alpha_composite(shaded_fill(rm, lighten(roof, 0.3), darken(roof, 0.2)))
    d = ImageDraw.Draw(im)
    for k in range(1, 4):  # tile lines
        y = (55 + k * 41) * s; half = (y - 55 * s) / (165 * s) * 185 * s
        d.line((ox - half + 10 * s, y, ox + half - 10 * s, y), fill=darken(roof, 0.3), width=3 * s)
    d.line(pts + [pts[0]], fill=INK, width=8 * s, joint="curve")
    d.line((ox - 150 * s, 200 * s, ox - 10 * s, 75 * s), fill=lighten(roof, 0.6), width=4 * s)  # highlight
    # face
    ey = 262
    if face == "hurt":
        for ex in (-55, 55):
            for sg in (1, -1):
                d.line(R(ox / s + ex - 22, ey - 22 * sg, ox / s + ex + 22, ey + 22 * sg), fill=INK, width=11 * s)
        d.ellipse(R(ox / s - 26, 318, ox / s + 26, 370), fill=(90, 15, 20), outline=INK, width=5 * s)
        d.ellipse(R(ox / s + 100, 210, ox / s + 122, 240), fill=(120, 200, 255))  # sweat
    elif face == "happy":
        for ex in (-55, 55):
            d.arc(R(ox / s + ex - 28, ey - 20, ox / s + ex + 28, ey + 30), 200, 340, fill=INK, width=11 * s)
        d.chord(R(ox / s - 52, 298, ox / s + 52, 378), 0, 180, fill=(90, 15, 20), outline=INK, width=5 * s)
        d.chord(R(ox / s - 30, 340, ox / s + 30, 376), 180, 360, fill=(255, 120, 130))
    else:
        for ex in (-55, 55):
            d.ellipse(R(ox / s + ex - 27, ey - 22, ox / s + ex + 27, ey + 30), fill=WHITE, outline=INK, width=5 * s)
            px = ox / s + ex + 8
            d.ellipse(R(px - 12, ey - 2, px + 12, ey + 22), fill=INK)
            d.ellipse(R(px - 6, ey + 1, px, ey + 7), fill=WHITE)
            sg = 1 if ex < 0 else -1
            d.line(R(ox / s + ex - 33, ey - 40 - 12 * sg, ox / s + ex + 33, ey - 40 + 12 * sg), fill=INK, width=12 * s)
        d.line(R(ox / s - 34, 342, ox / s + 34, 336), fill=INK, width=9 * s)
    # cheeks
    for ex in (-95, 95):
        d.ellipse(R(ox / s + ex - 18, 300, ox / s + ex + 18, 322), fill=(255, 130, 130, 140))
    if facing < 0: im = im.transpose(Image.FLIP_LEFT_RIGHT)
    # label plate
    d = ImageDraw.Draw(im)
    d.rounded_rectangle(R(ox / s - 80, 400, ox / s + 80, 458), 14 * s, fill=(255, 255, 255, 235), outline=INK, width=4 * s)
    f = font(46 * s)
    d.text((ox, 429 * s), label, font=f, fill=INK, anchor="mm")
    im = im.resize((520, 600), Image.LANCZOS)
    _char[key] = im
    return im

_glove = {}
def glove(r):
    r = int(r)
    if r in _glove: return _glove[r]
    S2 = r * 2 * SS + 8 * SS
    im = Image.new("RGBA", (S2, S2), (0, 0, 0, 0))
    m = Image.new("L", (S2, S2), 0); ImageDraw.Draw(m).ellipse((4 * SS, 4 * SS, S2 - 4 * SS, S2 - 4 * SS), fill=255)
    yy, xx = np.mgrid[0:S2, 0:S2] / S2
    dist = np.sqrt((xx - 0.35) ** 2 + (yy - 0.3) ** 2)
    shade = np.clip(1.25 - dist * 1.3, 0.35, 1.25)
    arr = np.stack([np.clip(230 * shade, 0, 255), np.clip(40 * shade, 0, 255), np.clip(50 * shade, 0, 255)], -1).astype(np.uint8)
    g = Image.fromarray(arr).convert("RGBA"); g.putalpha(m); im.alpha_composite(g)
    d = ImageDraw.Draw(im)
    d.ellipse((4 * SS, 4 * SS, S2 - 4 * SS, S2 - 4 * SS), outline=INK, width=6 * SS)
    d.ellipse((S2 * 0.25, S2 * 0.17, S2 * 0.45, S2 * 0.33), fill=(255, 210, 210, 200))
    d.rounded_rectangle((S2 * 0.3, S2 * 0.78, S2 * 0.7, S2 * 0.98), 6 * SS, fill=(245, 245, 245), outline=INK, width=4 * SS)
    im = im.resize((S2 // SS, S2 // SS), Image.LANCZOS)
    _glove[r] = im
    return im

_shadow = None
def floor_shadow():
    global _shadow
    if _shadow is None:
        im = Image.new("RGBA", (420, 90), (0, 0, 0, 0))
        ImageDraw.Draw(im).ellipse((20, 15, 400, 75), fill=(0, 0, 0, 170))
        _shadow = im.filter(ImageFilter.GaussianBlur(12))
    return _shadow

def fighter(fr, cx, cy, body, roof, face, label, facing, punch, s=1.0, rot=0, alpha=1.0):
    paste(fr, floor_shadow(), cx, cy + 270 * s, s, 0.9 * alpha)
    paste(fr, char_sprite(body, roof, face, label, facing), cx, cy, s, alpha, rot)
    g = glove(70)
    back = (cx - facing * 168 * s, cy + 15 * s)
    front = (cx + facing * (168 + 230 * punch) * s, cy - 25 * punch * s)
    paste(fr, g, *back, s, alpha)
    paste(fr, g, *front, s * (1 + 0.1 * punch), alpha)
    if punch > 0.4:  # speed lines
        lay = Image.new("RGBA", fr.size, (0, 0, 0, 0)); dd = ImageDraw.Draw(lay)
        for k in range(4):
            yy = front[1] - 45 * s + k * 30 * s
            dd.line((front[0] - facing * (90 + 150 * punch) * s, yy, front[0] - facing * 80 * s, yy), fill=(255, 255, 255, 170), width=5)
        fr.alpha_composite(lay)

def punch_curve(t, t0):
    x = t - t0
    if x < -0.12 or x > 0.35: return 0
    if x < 0: return ease_out((x + 0.12) / 0.12)
    return 1 - clamp01((x - 0.08) / 0.27)

def star_burst(fr, cx, cy, r, col, a=1.0, n=12, rot=0, outline=INK):
    pts = []
    for i in range(n * 2):
        ang = rot + i * math.pi / n
        rr = r if i % 2 == 0 else r * 0.55
        pts.append((cx + rr * math.cos(ang), cy + rr * math.sin(ang)))
    lay = Image.new("RGBA", fr.size, (0, 0, 0, 0)); dd = ImageDraw.Draw(lay)
    dd.polygon(pts, fill=col + (int(255 * a),))
    dd.line(pts + [pts[0]], fill=outline + (int(255 * a),), width=6, joint="curve")
    fr.alpha_composite(lay)

def impact(fr, t, t0, x, y, col=(255, 225, 60)):
    x_ = t - t0
    if not (0 <= x_ < 0.32): return
    p = x_ / 0.32
    star_burst(fr, x, y, 90 + 90 * ease_out(p), col, 1 - p * 0.6, rot=t0 * 3)
    lay = Image.new("RGBA", fr.size, (0, 0, 0, 0)); dd = ImageDraw.Draw(lay)
    rr = 60 + 260 * ease_out(p)
    dd.ellipse((x - rr, y - rr, x + rr, y + rr), outline=(255, 255, 255, int(220 * (1 - p))), width=10)
    fr.alpha_composite(lay)
    paste(fr, text_img("POW!" if int(t0 * 10) % 2 else "BAM!", 90, fill=WHITE, stroke=8, stroke_fill=INK), x, y, pop(t, t0, 0.15), 1 - p * 0.5, rot=-10)

def dmg(fr, t, t0, txt, x, y, col=RED, sz=96, rise=120):
    x_ = t - t0
    if x_ < 0 or x_ > 2.2: return
    a = 1 if x_ < 1.6 else 1 - (x_ - 1.6) / 0.6
    paste(fr, text_img(txt, sz, fill=col, stroke=7, stroke_fill=WHITE if col != WHITE else INK, glow=col if col != WHITE else None),
          x, y - rise * ease_out(x_ / 0.8), pop(t, t0, 0.22), a)

def badge(fr, txt, cx, cy, sz, bg, fg, a=1.0, pad=(30, 14), r=None):
    im = text_img(txt, sz, fill=fg, shadow=False)
    w, h = im.width - sz * 0.5 + pad[0] * 2, sz * 1.15 + pad[1] * 2
    rrect(fr, (cx - w / 2, cy - h / 2, cx + w / 2, cy + h / 2), int(r if r is not None else h / 2), bg + (int(255 * a),))
    paste(fr, im, cx, cy, 1, a)

# ---------- HUD ----------
def hud(fr, t, k):
    rrect(fr, (60, 112, 60 + (W - 120) * (t / TOTAL), 120), 4, GOLD[1] + (255,))
    badge(fr, "부동산 링  EP.1", W / 2, 180, 34, (160, 20, 30), WHITE, 1)
    if k >= 1 and t < T_FOLLOW:
        a = clamp01((t - BND[1]) / 0.3)
        j, w = hp_at(t)
        for side, val, name, col in ((0, j, "전세 5억", GOLD[1]), (1, w, "월세 150만", BLUE)):
            x0 = 50 if side == 0 else 610; x1 = x0 + 420
            rrect(fr, (x0, 255, x1, 305), 14, (15, 15, 20, int(235 * a)), (240, 240, 240, int(255 * a)), 4)
            fw = (x1 - x0 - 12) * clamp01(val / 100)
            c = col if val > 35 else RED
            if fw > 2:
                bx0, bx1 = (x0 + 6, x0 + 6 + fw) if side == 0 else (x1 - 6 - fw, x1 - 6)
                rrect(fr, (bx0, 261, bx1, 299), 10, c + (int(255 * a),))
                rrect(fr, (bx0 + 4, 264, bx1 - 4, 274), 5, (255, 255, 255, int(90 * a)))
            nm = text_img(name, 46, fill=WHITE, stroke=4, stroke_fill=INK)
            fr.alpha_composite(nm, (x0 - 10, 312) if side == 0 else (x1 - nm.width + 10, 312)) if a > 0.5 else None
        paste(fr, text_img("VS", 64, fill=RED, stroke=5, stroke_fill=WHITE), W / 2, 280, 1, a)

CAPS = [
    "전세 5억 vs 월세 150만 원, 뭐가 이득?",
    "오늘 결판 냅니다. FIGHT!",
    "월세 150만 × 12개월 = 1년 1,800만 원",
    "전세 5억 묶인 기회비용, 세후 4%면 연 2,000만 원",
    "판정 기준 세후 3.6% · 예금이면 세전 약 4.3%",
    "변수: 대출 이자 · 보증금 리스크 · 월세 세액공제",
    "승자는? 댓글로 1 · 2  |  다음 대결은 팔로우!",
]
def caption(fr, t, k):
    a = clamp01((t - S[k][0] + 0.1) / 0.12)
    if a <= 0: return
    im = text_img(CAPS[k], 48, fill=WHITE, stroke=6, stroke_fill=(0, 0, 0), shadow=False)
    if im.width > W - 80: im = im.resize((W - 80, int(im.height * (W - 80) / im.width)), Image.LANCZOS)
    bw = im.width + 20
    rrect(fr, (W / 2 - bw / 2, 1600 - 50, W / 2 + bw / 2, 1600 + 50), 26, (0, 0, 0, int(160 * a)))
    paste(fr, im, W / 2, 1600, 1, a)

# ---------- scenes ----------
JX, WX, CY = 285, 795, 1120
J_BODY, J_ROOF = (245, 200, 100), (190, 125, 35)
W_BODY, W_ROOF = (150, 200, 255), (55, 100, 215)

def intro(fr, t):
    lt = t - S[0][0]
    e = ease_out(lt / 0.35)
    # diagonal split panels
    for side in (0, 1):
        off = (1 - e) * (-W if side == 0 else W)
        lay = Image.new("RGBA", (W, H), (0, 0, 0, 0)); d = ImageDraw.Draw(lay)
        if side == 0:
            poly = [(0 + off, 400), (W / 2 + 90 + off, 400), (W / 2 - 90 + off, 1390), (0 + off, 1390)]
            c0, c1 = (120, 80, 20), (40, 26, 8)
        else:
            poly = [(W / 2 + 90 + off, 400), (W + off, 400), (W + off, 1390), (W / 2 - 90 + off, 1390)]
            c0, c1 = (25, 60, 140), (8, 18, 45)
        m = Image.new("L", (W, H), 0); ImageDraw.Draw(m).polygon(poly, fill=235)
        g = vgrad(W, H, c0, c1).convert("RGBA"); g.putalpha(m); fr.alpha_composite(g)
        d.line(poly + [poly[0]], fill=(GOLD[1] if side == 0 else BLUE) + (255,), width=6)
        fr.alpha_composite(lay)
        cx = (290 if side == 0 else 790) + off
        nm, amt, sub1, sub2 = (("전세", "5억", "보증금 5억 원", "월세 0원") if side == 0 else ("월세", "150만", "보증금 0원", "1년 1,800만 원"))
        paste(fr, text_img(nm, 84, fill=WHITE, stroke=5, stroke_fill=INK), cx, 520, 1, 1)
        if side == 0:
            paste(fr, text_img(amt, 165, glow=(255, 190, 80)), cx, 690, pop(lt, 0.3), 1)
        else:
            paste(fr, text_img(amt, 118, fill=BLUE_L, stroke=6, stroke_fill=INK, glow=BLUE), cx - 20, 690, pop(lt, 0.55), 1)
            paste(fr, text_img("/월", 50, fill=WHITE), cx + 175, 735, pop(lt, 0.55), 1)
        paste(fr, text_img(sub1, 46, fill=(235, 235, 235)), cx, 830, 1, clamp01((lt - 0.7) / 0.2))
        paste(fr, text_img(sub2, 46, fill=(235, 235, 235)), cx, 890, 1, clamp01((lt - 0.8) / 0.2))
        # mini character
        if lt > 0.9:
            fighter(fr, cx, 1190, J_BODY if side == 0 else W_BODY, J_ROOF if side == 0 else W_ROOF, "angry",
                    "전세" if side == 0 else "월세", 1 if side == 0 else -1, 0, 0.5 * pop(lt, 0.9 + side * 0.1))
    tq = dur(0) * 0.55
    if 0.45 < lt < tq + 0.15:
        va = 1 - clamp01((lt - tq) / 0.15)
        star_burst(fr, W / 2, 1030, 110 * va, RED, 1, n=10, rot=lt * 2, outline=WHITE)
        paste(fr, text_img("VS", 110, fill=WHITE, stroke=6, stroke_fill=INK), W / 2, 1025, pop(lt, 0.45) * va, 1)
    if lt > tq:
        sh = math.sin(lt * 40) * 6 if lt - tq < 0.3 else 0
        paste(fr, text_img("뭐가 이득?", 150, fill=WHITE, stroke=10, stroke_fill=RED, glow=(255, 40, 40)), W / 2 + sh, 1045,
              pop(lt, tq) * (1 + 0.04 * math.sin(lt * 12)), 1, rot=-4)
    paste(fr, text_img("※ 월세 보증금 0원 가정", 34, fill=(200, 200, 200), bold=False), W / 2, 1450, 1, clamp01((lt - 1) / 0.3))

def fighters(fr, t, k):
    bob = 12 * math.sin(t * 7)
    jx, wx, sc = JX, WX, 1.08
    if k == 1:
        e = ease_back((t - BND[1]) / 0.4)
        jx = -300 + (JX + 300) * e; wx = W + 300 - (W + 300 - WX) * e
    jp = punch_curve(t, T_P1)
    wp = max(punch_curve(t, tc) for tc in T_C)
    lj, lw = last_hit(t, "j"), last_hit(t, "w")
    jf = "hurt" if lj < 0.6 else "angry"
    wf = "hurt" if lw < 0.9 else "angry"
    if t > T_TW[2] + 0.1: wf = "happy"
    jsh = (random.uniform(-14, 14) if lj < 0.25 else 0) - 40 * max(0, 1 - lj / 0.3)
    wsh = (random.uniform(-14, 14) if lw < 0.25 else 0) + 40 * max(0, 1 - lw / 0.3)
    fighter(fr, jx + jsh, CY + bob, J_BODY, J_ROOF, jf, "전세", +1, jp, sc, rot=(7 if lj < 0.3 else 0))
    fighter(fr, wx + wsh, CY - bob, W_BODY, W_ROOF, wf, "월세", -1, wp, sc, rot=(-7 if lw < 0.3 else 0))
    impact(fr, t, T_P1, WX - 150, CY - 40)
    for tc in T_C: impact(fr, t, tc, JX + 150, CY - 40)
    for tc in T_TW[:2]: impact(fr, t, tc, JX, CY - 140, (255, 90, 60))
    if 0 <= t - T_TW[2] < 0.6:  # heal sparkles
        p = (t - T_TW[2]) / 0.6
        for i in range(10):
            ang = i * 0.63
            paste(fr, text_img("+", 60, fill=GREEN, stroke=3, stroke_fill=WHITE), WX + 160 * math.cos(ang), CY - 60 - 200 * p + 60 * math.sin(ang), 1, 1 - p)

def overlay(fr, t, k):
    lt = t - S[k][0]; dk = dur(k)
    if k == 1:
        paste(fr, text_img("ROUND 1", 110, fill=WHITE, stroke=6, stroke_fill=INK), W / 2, 520, pop(lt, 0), 1)
        tf = T_FIGHT - S[1][0]
        if lt > tf:
            s = 1 + 1.5 * (1 - ease_out((lt - tf) / 0.18))
            paste(fr, text_img("FIGHT!", 230, fill=RED, stroke=10, stroke_fill=WHITE, glow=(255, 40, 40)), W / 2, 720, s, 1, rot=-5)
    elif k == 2:
        badge(fr, "월세의 공격력", W / 2, 470, 44, (20, 50, 120), WHITE, clamp01(lt / 0.15))
        paste(fr, text_img("150만 × 12개월", 92, fill=WHITE, stroke=5, stroke_fill=INK), W / 2, 580, pop(lt, 0.05), 1)
        dmg(fr, t, T_P1 + 0.05, "-1,800만/년", WX - 20, 800, RED, 104)
        if lt > dk * 0.75:
            paste(fr, text_img("아프다!!", 100, fill=WHITE, stroke=8, stroke_fill=BLUE), W / 2 + 200, 660, pop(lt, dk * 0.75), 1, rot=8)
    elif k == 3:
        badge(fr, "전세의 숨은 비용", W / 2, 470, 44, (120, 70, 10), WHITE, clamp01(lt / 0.15))
        paste(fr, text_img("5억 묶임 = 기회비용", 84, glow=(255, 190, 80)), W / 2, 580, pop(lt, 0.05), 1)
        for i, (tc, tx) in enumerate(zip(T_C, ["-1,000만 (2%)", "-1,500만 (3%)", "-2,000만 (4%)"])):
            dmg(fr, t, tc + 0.03, tx, JX + 20, 720 + i * 80, RED, 62 + i * 8, rise=0)
        if t > T_C[2]:
            paste(fr, text_img("3 HIT COMBO!", 64, fill=(255, 225, 60), stroke=5, stroke_fill=INK), WX, 700, pop(t, T_C[2]), 1, rot=6)
        tc3 = T_C[2] + 0.35
        if t > tc3:
            paste(fr, text_img("역전!", 170, fill=WHITE, stroke=9, stroke_fill=RED, glow=(255, 40, 40)), WX, 830, pop(t, tc3), 1, rot=-7)
        paste(fr, text_img("세후 수익 기준", 34, fill=(210, 210, 210), bold=False), W / 2, 1450, 1, clamp01(lt / 0.3))
    elif k == 4:
        e = ease_out(lt / 0.3)
        rrect(fr, (80, 420 + (1 - e) * 60, 1000, 960), 36, (10, 10, 14, int(235 * e)), GOLD[1] + (int(255 * e),), 5)
        badge(fr, "심판 판정 기준", W / 2, 500, 46, (160, 20, 30), WHITE, e)
        v = 3.6 * ease_out(lt / 0.8)
        paste(fr, text_img(f"{v:.1f}%", 200, glow=(255, 190, 80)), W / 2, 650, 1 + (0.05 * math.sin(lt * 10) if lt > 0.8 else 0), e)
        paste(fr, text_img("1,800만 ÷ 5억 = 3.6% (세후)", 44, fill=(225, 225, 225)), W / 2, 780, 1, clamp01((lt - 0.5) / 0.2))
        if lt > dk * 0.5:
            paste(fr, text_img("더 벌면 → 월세 승  |  못 벌면 → 전세 승", 44, fill=WHITE, stroke=3, stroke_fill=INK), W / 2, 850, pop(lt, dk * 0.5), 1)
        if lt > dk * 0.75:
            paste(fr, text_img("※ 예금이면 세전 약 4.3% 필요", 44, fill=RED, stroke=3, stroke_fill=WHITE), W / 2, 915, pop(lt, dk * 0.75), 1)
    elif k == 5:
        if lt < 0.35 and int(lt * 30) % 2:
            fr.alpha_composite(Image.new("RGBA", (W, H), (255, 255, 255, int(170 * (1 - lt / 0.35)))))
        paste(fr, text_img("변수 등장!", 150, fill=WHITE, stroke=9, stroke_fill=RED, glow=(255, 40, 40)), W / 2, 540,
              pop(lt, 0) * (1 + 0.04 * math.sin(lt * 16)), 1, rot=-3)
        dmg(fr, t, T_TW[0], "대출 이자!", JX + 20, 760, RED, 84, rise=50)
        dmg(fr, t, T_TW[1], "보증금 리스크!", JX + 70, 860, RED, 72, rise=50)
        dmg(fr, t, T_TW[2], "+세액공제(조건부)", WX - 50, 790, GREEN, 60, rise=50)
    elif k == 6:
        paste(fr, text_img("당신의 승자는?", 130, glow=(255, 190, 80)), W / 2, 500, pop(lt, 0), 1)
        for i, (num, x) in enumerate((("1", JX), ("2", WX))):
            t0 = 0.4 + i * 0.25
            if lt > t0:
                star_burst(fr, x, 680, 100, (255, 210, 60) if i == 0 else BLUE, 1, n=10, rot=lt * 1.5 * (1 if i else -1))
                paste(fr, text_img(num, 130, fill=WHITE, stroke=7, stroke_fill=INK), x, 675, pop(lt, t0) * (1 + 0.07 * math.sin(lt * 9 + i * 3)), 1)
        if lt > 0.9:
            paste(fr, text_img("댓글로 숫자 고!", 70, fill=WHITE, stroke=6, stroke_fill=INK), W / 2, 830, pop(lt, 0.9), 1)

def follow_card(fr, t):
    lt = t - T_FOLLOW
    if lt < 0: return
    e = ease_out(lt / 0.35)
    dim = Image.new("RGBA", (W, H), (0, 0, 0, int(170 * e))); fr.alpha_composite(dim)
    y0 = 520 + (1 - e) * 200
    rrect(fr, (90, y0, 990, y0 + 820), 44, (18, 18, 24, int(245 * e)), GOLD[1] + (int(255 * e),), 5)
    # avatar
    cx, cy = W / 2, y0 + 150
    lay = Image.new("RGBA", (W, H), (0, 0, 0, 0)); d = ImageDraw.Draw(lay)
    d.ellipse((cx - 98, cy - 98, cx + 98, cy + 98), outline=(255, 120, 60, int(255 * e)), width=8)
    d.ellipse((cx - 86, cy - 86, cx + 86, cy + 86), fill=(14, 14, 18, int(255 * e)), outline=GOLD[1] + (int(255 * e),), width=4)
    fr.alpha_composite(lay)
    paste(fr, text_img("RV", 90, glow=(255, 190, 80)), cx, cy, 1, e)
    paste(fr, text_img("REALTY VAULT", 64, fill=WHITE), cx, y0 + 315, 1, e)
    paste(fr, text_img("헷갈리는 부동산 돈 계산, 1분 컷", 42, fill=(210, 210, 210), bold=False), cx, y0 + 390, 1, e)
    # follow button
    tapped = t >= T_TAP
    bs = 1 - 0.08 * max(0, 1 - abs(t - T_TAP) / 0.1)
    col = (60, 60, 70) if tapped else IGBLUE
    bw, bh = 520 * bs, 110 * bs
    by = y0 + 520
    rrect(fr, (cx - bw / 2, by - bh / 2, cx + bw / 2, by + bh / 2), 24, col + (int(255 * e),))
    paste(fr, text_img("팔로잉 ✓" if tapped else "팔로우", 56, fill=WHITE, shadow=False), cx, by, bs, e)
    # tap ripple + pointer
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
    # next episode teaser
    a2 = clamp01((lt - 0.6) / 0.3)
    badge(fr, "NEXT 대결", cx, y0 + 670, 36, (160, 20, 30), WHITE, a2)
    paste(fr, text_img("매매 vs 전세, 진짜 승자는?", 56, glow=(255, 190, 80)), cx, y0 + 750, 1 if a2 < 1 else 1 + 0.03 * math.sin(t * 8), a2)

def render(fi):
    random.seed(fi)
    t = fi / FPS
    k = max(i for i in range(7) if BND[i] <= t)
    pz = 0
    for te in [T_P1] + T_C + T_TW[:2] + [T_FIGHT]:
        if 0 <= t - te < 0.18: pz = max(pz, 0.045 * (1 - (t - te) / 0.18))
    fr = ARENA.copy()
    # camera flashes in crowd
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
    return fr.convert("RGB").tobytes() if __name__ != "__main__" or True else None

# ---------- audio ----------
def build_audio():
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
    bgm = np.zeros(N, np.float32); bpm = 128; beat = 60 / bpm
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
    notes = [55, 55, 65.4, 49, 55, 55, 73.4, 61.7]
    b = 0; i = 0
    while b < TOTAL:
        n0 = int(b * SR); n1 = min(N, int((b + beat / 2) * SR)); x = np.arange(n1 - n0) / SR
        f = notes[(i // 2) % 8]
        saw = 2 * ((f * x) % 1) - 1
        bgm[n0:n1] += 0.12 * (saw + np.sin(2 * np.pi * f * x)) * np.exp(-x * 5)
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
    add(sfx, boing, S[0][0] + dur(0) * 0.55, 0.4)
    add(sfx, bell, T_FIGHT - 0.05, 0.55); add(sfx, bell, T_FIGHT + 0.25, 0.45)
    add(sfx, crowd, T_FIGHT, 0.25)
    for te in [T_P1] + T_C + T_TW[:2]: add(sfx, punch, te, 0.9)
    add(sfx, crowd, T_C[2] + 0.3, 0.3)
    for k in range(1, 7): add(sfx, wh, BND[k] - 0.12, 0.3)
    add(sfx, ding, S[4][0] + 0.8, 0.4)
    add(sfx, ding, T_TW[2], 0.4)
    add(sfx, wh, T_FOLLOW - 0.1, 0.35)
    add(sfx, tap, T_TAP, 0.8); add(sfx, ding, T_TAP + 0.05, 0.45)
    mix = np.tanh((voice + bgm + sfx) * 1.1) * 0.92
    fl = int(0.6 * SR); mix[-fl:] *= np.linspace(1, 0, fl)
    with wave.open(f"{D}/mix3.wav", "w") as w:
        w.setnchannels(1); w.setsampwidth(2); w.setframerate(SR)
        w.writeframes((mix * 32767).astype(np.int16).tobytes())

if __name__ == "__main__":
    print("total", round(TOTAL, 2), [round(a, 2) for a, b in S], "follow", round(T_FOLLOW, 2), "tap", round(T_TAP, 2))
    if sys.argv[1:]:
        for s in sys.argv[1:]:
            Image.frombytes("RGB", (W, H), render(int(float(s) * FPS))).save(f"{D}/p3_{s}.png")
        sys.exit()
    build_audio()
    out = f"{D}/reel3.mp4"
    p = subprocess.Popen(["ffmpeg", "-y", "-v", "error", "-f", "rawvideo", "-pix_fmt", "rgb24", "-s", f"{W}x{H}", "-r", str(FPS),
                          "-i", "-", "-i", f"{D}/mix3.wav", "-c:v", "libx264", "-preset", "slow", "-crf", "17",
                          "-pix_fmt", "yuv420p", "-c:a", "aac", "-b:a", "192k", "-movflags", "+faststart", "-shortest", out],
                         stdin=subprocess.PIPE)
    with Pool(4) as pool:
        for b in pool.imap(render, range(NF), chunksize=8): p.stdin.write(b)
    p.stdin.close(); p.wait(); print("done", out)
