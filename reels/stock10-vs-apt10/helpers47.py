import sys, os, math, random
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from lib3 import *
D = os.path.dirname(os.path.abspath(__file__))
STK = (235, 60, 70)
APT = (70, 140, 255)
NAVY0, NAVY1 = (8, 14, 34), (0, 0, 6)
GD = GOLD[1]
# ---------- backgrounds ----------
def build_bg():
    base = vgrad(W, H, NAVY0, NAVY1).convert("RGBA")
    lay = Image.new("RGBA", (W, H), (0, 0, 0, 0)); d = ImageDraw.Draw(lay)
    # documentary grid floor (gold perspective lines)
    hy = 1150
    for i in range(-14, 15):
        d.line((W / 2 + i * 40, hy, W / 2 + i * 260, H), fill=GD + (40,), width=2)
    y = hy; g = 14
    while y < H:
        d.line((0, y, W, y), fill=GD + (int(25 + 30 * (y - hy) / (H - hy)),), width=2); y += g; g *= 1.28
    base.alpha_composite(lay)
    # side glows
    for x, col in ((0, STK), (W, APT)):
        m = Image.new("L", (W, H), 0); ImageDraw.Draw(m).ellipse((x - 520, 500, x + 520, 1500), fill=70)
        m = m.filter(ImageFilter.GaussianBlur(120)); gl = Image.new("RGBA", (W, H), col + (0,)); gl.putalpha(m); base.alpha_composite(gl)
    # top gold haze
    m = Image.new("L", (W, H), 0); ImageDraw.Draw(m).ellipse((W / 2 - 600, -400, W / 2 + 600, 380), fill=60)
    m = m.filter(ImageFilter.GaussianBlur(100)); gl = Image.new("RGBA", (W, H), GD + (0,)); gl.putalpha(m); base.alpha_composite(gl)
    yy = np.linspace(-1, 1, H)[:, None]; xx = np.linspace(-1, 1, W)[None, :]
    v = np.clip((xx ** 2 * 0.7 + yy ** 2 * 0.45) - 0.12, 0, 1) * 230
    vg = Image.new("RGBA", (W, H), (0, 0, 0, 0)); vg.putalpha(Image.fromarray(v.astype(np.uint8))); base.alpha_composite(vg)
    return base

def build_arena():
    base = build_bg()
    lay = Image.new("RGBA", (W, H), (0, 0, 0, 0)); d = ImageDraw.Draw(lay)
    for (x0, x1, col) in ((160, 330, STK), (920, 750, APT), (540, 540, GOLD[0])):
        d.polygon([(x0 - 26, 0), (x0 + 26, 0), (x1 + 240, 1400), (x1 - 240, 1400)], fill=col + (34,))
    lay = lay.filter(ImageFilter.GaussianBlur(28)); base.alpha_composite(lay)
    # vault platform (3D disc)
    pm = Image.new("L", (W, H), 0); ImageDraw.Draw(pm).ellipse((40, 1300, W - 40, 1560), fill=255)
    plat = vgrad(W, H, (40, 46, 70), (6, 8, 16)).convert("RGBA"); plat.putalpha(pm)
    side = Image.new("L", (W, H), 0); ImageDraw.Draw(side).rectangle((40, 1430, W - 40, 1500), fill=255)
    ImageDraw.Draw(side).ellipse((40, 1370, W - 40, 1630), fill=255)
    sd = Image.new("RGBA", (W, H), (14, 14, 22, 255)); sd.putalpha(side); base.alpha_composite(sd)
    base.alpha_composite(plat)
    lay = Image.new("RGBA", (W, H), (0, 0, 0, 0)); d = ImageDraw.Draw(lay)
    d.ellipse((40, 1300, W - 40, 1560), outline=GD + (230,), width=6)
    d.ellipse((140, 1340, W - 140, 1520), outline=GD + (90,), width=3)
    d.arc((40, 1370, W - 40, 1630), 0, 180, fill=GD + (140,), width=4)
    base.alpha_composite(lay)
    sp = Image.new("L", (W, H), 0); ImageDraw.Draw(sp).ellipse((W / 2 - 420, 1320, W / 2 + 420, 1540), fill=80)
    sp = sp.filter(ImageFilter.GaussianBlur(50)); l2 = Image.new("RGBA", (W, H), (255, 230, 180, 0)); l2.putalpha(sp); base.alpha_composite(l2)
    return base

BG = build_bg()
ARENA = build_arena()
DUST = [(random.uniform(0, W), random.uniform(0, H), random.uniform(1.5, 4), random.uniform(10, 40), random.uniform(0, 6)) for _ in range(90)]

def dust(fr, t, a=1.0):
    lay = Image.new("RGBA", (W, H), (0, 0, 0, 0)); d = ImageDraw.Draw(lay)
    for x, y, r, sp, ph in DUST:
        yy = (y - t * sp) % H; xx = x + 14 * math.sin(t * 0.7 + ph)
        al = int(a * 150 * (0.5 + 0.5 * math.sin(t * 2 + ph)))
        d.ellipse((xx - r, yy - r, xx + r, yy + r), fill=GOLD[0] + (al,))
    fr.alpha_composite(lay)

# ---------- 3D-style characters ----------
def radial_shade(w, h, col, hx=0.32, hy=0.25, k=1.25):
    yy, xx = np.mgrid[0:h, 0:w]
    dist = np.sqrt(((xx / w) - hx) ** 2 + ((yy / h) - hy) ** 2)
    sh = np.clip(1.35 - dist * k, 0.28, 1.45)[..., None]
    c = np.array(col, np.float32)[None, None, :]
    arr = np.where(sh > 1, c + (255 - c) * (sh - 1) * 1.1, c * sh)
    return Image.fromarray(np.clip(arr, 0, 255).astype(np.uint8)).convert("RGBA")

def face(d, R, cx, ey, kind, mood, s):
    if mood == "hurt":
        for ex in (-50, 50):
            for sg in (1, -1):
                d.line(R(cx + ex - 20, ey - 20 * sg, cx + ex + 20, ey + 20 * sg), fill=INK, width=10 * s)
        d.ellipse(R(cx - 20, ey + 46, cx + 20, ey + 86), fill=(90, 15, 20), outline=INK, width=5 * s)
        d.ellipse(R(cx + 88, ey - 48, cx + 108, ey - 20), fill=(140, 210, 255))
        return
    for ex in (-50, 50):
        if mood == "happy":
            d.arc(R(cx + ex - 26, ey - 18, cx + ex + 26, ey + 28), 200, 340, fill=INK, width=10 * s)
            continue
        d.ellipse(R(cx + ex - 26, ey - 22, cx + ex + 26, ey + 28), fill=WHITE, outline=INK, width=5 * s)
        px = cx + ex + 7
        d.ellipse(R(px - 12, ey - 2, px + 12, ey + 22), fill=INK)
        d.ellipse(R(px - 6, ey + 1, px, ey + 7), fill=WHITE)
        sg = 1 if ex < 0 else -1
        d.line(R(cx + ex - 30, ey - 38 - 11 * sg, cx + ex + 30, ey - 38 + 11 * sg), fill=INK, width=11 * s)
    if mood == "happy":
        d.chord(R(cx - 44, ey + 34, cx + 44, ey + 94), 0, 180, fill=(90, 15, 20), outline=INK, width=5 * s)
    else:
        d.arc(R(cx - 36, ey + 40, cx + 36, ey + 84), 200, 340, fill=INK, width=8 * s)

_chr = {}
def character(kind, mood, facing):
    key = (kind, mood, facing)
    if key in _chr: return _chr[key]
    s = SS; Wc, Hc = 520 * s, 660 * s; cx = 260
    def R(*v): return tuple(int(x * s) for x in v)
    im = Image.new("RGBA", (Wc, Hc), (0, 0, 0, 0)); d = ImageDraw.Draw(im)
    for lx in (-58, 58):
        d.rounded_rectangle(R(cx + lx - 22, 540, cx + lx + 22, 610), 10 * s, fill=(28, 26, 36))
        d.rounded_rectangle(R(cx + lx - 36, 596, cx + lx + 36, 626), 12 * s, fill=(15, 15, 20))
    if kind == "stock":
        box = R(cx - 160, 170, cx + 160, 550)
        m = Image.new("L", (Wc, Hc), 0); ImageDraw.Draw(m).rounded_rectangle(box, 70 * s, fill=255)
        body = radial_shade(Wc, Hc, STK); body.putalpha(m); im.alpha_composite(body); d = ImageDraw.Draw(im)
        d.rounded_rectangle(box, 70 * s, outline=INK, width=8 * s)
        # head band: gold trim + antenna arrow
        d.line(R(cx, 170, cx, 105), fill=INK, width=9 * s)
        d.polygon(R(cx - 34, 112, cx, 62, cx + 34, 112), fill=GD, outline=INK)
        # chest screen with candles
        d.rounded_rectangle(R(cx - 110, 390, cx + 110, 500), 16 * s, fill=(10, 16, 26), outline=GD, width=5 * s)
        for i, (o, c_, up) in enumerate(((470, 440, 1), (455, 470, 0), (450, 418, 1), (430, 405, 1), (420, 395, 1))):
            x = cx - 86 + i * 43; col = (70, 230, 120) if up else (255, 80, 80)
            d.line(R(x, min(o, c_) - 12, x, max(o, c_) + 10), fill=col, width=3 * s)
            d.rectangle(R(x - 9, min(o, c_), x + 9, max(o, c_)), fill=col)
        ey, plate = 270, "주식 10억"
    else:
        box = R(cx - 140, 120, cx + 140, 550)
        m = Image.new("L", (Wc, Hc), 0); ImageDraw.Draw(m).rounded_rectangle(box, 34 * s, fill=255)
        body = radial_shade(Wc, Hc, APT); body.putalpha(m); im.alpha_composite(body); d = ImageDraw.Draw(im)
        d.rounded_rectangle(box, 34 * s, outline=INK, width=8 * s)
        d.rounded_rectangle(R(cx - 160, 96, cx + 160, 136), 14 * s, fill=(30, 50, 110), outline=INK, width=6 * s)
        d.rectangle(R(cx - 18, 60, cx + 18, 98), fill=GD, outline=INK, width=4 * s)
        for r_ in range(3):
            for c_ in range(4):
                x = cx - 105 + c_ * 58; y = 395 + r_ * 50
                lit = (r_ * 4 + c_) % 3 != 1
                d.rounded_rectangle(R(x, y, x + 38, y + 34), 6 * s, fill=(255, 214, 110) if lit else (30, 44, 90), outline=INK, width=3 * s)
        ey, plate = 250, "아파트 10억"
    face(d, R, cx, ey, kind, mood, s)
    for ex in (-96, 96):
        d.ellipse(R(cx + ex - 18, ey + 46, cx + ex + 18, ey + 66), fill=(255, 140, 140, 130))
    # specular rim
    d.arc(R(cx - 150, 150, cx + 40, 420), 180, 250, fill=(255, 255, 255, 110), width=6 * s)
    if facing < 0: im = im.transpose(Image.FLIP_LEFT_RIGHT); d = ImageDraw.Draw(im)
    d.rounded_rectangle(R(cx - 120, 332, cx + 120, 380), 14 * s, fill=(12, 14, 24, 235), outline=GD, width=4 * s)
    d.text((cx * s, 356 * s), plate, font=font(34 * s), fill=GOLD[0], anchor="mm")
    im = im.resize((520, 660), Image.LANCZOS)
    _chr[key] = im
    return im

def fighter(fr, cx, cy, kind, mood, facing, punch, s=1.0, rot=0, alpha=1.0, gloves=True):
    paste(fr, floor_shadow(), cx, cy + 320 * s, s * 1.05, 0.9 * alpha)
    paste(fr, character(kind, mood, facing), cx, cy, s, alpha, rot)
    if not gloves: return
    g = glove(64)
    back = (cx - facing * 182 * s, cy + 60 * s)
    front = (cx + facing * (182 + 230 * punch) * s, cy + 40 * s - 25 * punch * s)
    paste(fr, g, *back, s, alpha); paste(fr, g, *front, s * (1 + 0.1 * punch), alpha)

_emo = {}
def emoji(ch, size):
    k = (ch, size)
    if k not in _emo:
        f = ImageFont.truetype("/usr/share/fonts/truetype/noto/NotoColorEmoji.ttf", 109)
        im = Image.new("RGBA", (220, 170), (0, 0, 0, 0))
        ImageDraw.Draw(im).text((10, 10), ch, font=f, embedded_color=True)
        im = im.crop(im.getbbox())
        _emo[k] = im.resize((size, int(im.height * size / im.width)), Image.LANCZOS)
    return _emo[k]

# ---------- props ----------
def won(v):  # v in 억 -> "21억 5,900만"
    e = int(v); m = int(round((v - e) * 10000 / 100.0)) * 100
    if m >= 10000: e += 1; m -= 10000
    return f"{e}억" + (f" {m:,}만" if m else "")

def phone(fr, cx, cy, sc, a, amount_txt, sub="주식 계좌 잔고", col=STK, extra=None):
    w, h = 330 * sc, 600 * sc
    lay = Image.new("RGBA", (W, H), (0, 0, 0, 0)); d = ImageDraw.Draw(lay)
    d.rounded_rectangle((cx - w / 2 - 14, cy - h / 2 - 14, cx + w / 2 + 14, cy + h / 2 + 14), int(56 * sc), fill=col + (int(70 * a),))
    lay = lay.filter(ImageFilter.GaussianBlur(18)); fr.alpha_composite(lay)
    rrect(fr, (cx - w / 2, cy - h / 2, cx + w / 2, cy + h / 2), int(50 * sc), (18, 20, 30, int(255 * a)), (170, 170, 185, int(255 * a)), max(2, int(6 * sc)))
    rrect(fr, (cx - w / 2 + 16 * sc, cy - h / 2 + 16 * sc, cx + w / 2 - 16 * sc, cy + h / 2 - 16 * sc), int(38 * sc), (8, 12, 24, int(255 * a)))
    paste(fr, text_img(sub, int(30 * sc), fill=(190, 200, 220), shadow=False), cx, cy - h * 0.33, 1, a)
    paste(fr, text_img(amount_txt, int(52 * sc), fill=WHITE, glow=col, shadow=False), cx, cy - h * 0.2, 1, a)
    # mini chart
    pts = []
    for i in range(12):
        x = cx - w * 0.36 + i * w * 0.72 / 11
        y = cy + h * 0.18 - (i / 11) * h * 0.24 + 18 * sc * math.sin(i * 1.7)
        pts.append((x, y))
    lay = Image.new("RGBA", (W, H), (0, 0, 0, 0)); ImageDraw.Draw(lay).line(pts, fill=(80, 230, 130, int(255 * a)), width=max(2, int(6 * sc)), joint="curve")
    fr.alpha_composite(lay)
    if extra: extra(cx, cy, w, h)

def tower(fr, cx, cy, sc, a, label="10억"):
    w, h = 300 * sc, 640 * sc
    lay = Image.new("RGBA", (W, H), (0, 0, 0, 0)); d = ImageDraw.Draw(lay)
    d.rectangle((cx - w / 2 - 20, cy - h / 2 - 20, cx + w / 2 + 20, cy + h / 2 + 20), fill=APT + (int(70 * a),))
    lay = lay.filter(ImageFilter.GaussianBlur(22)); fr.alpha_composite(lay)
    # side face (3D)
    lay = Image.new("RGBA", (W, H), (0, 0, 0, 0)); d = ImageDraw.Draw(lay)
    d.polygon([(cx + w / 2, cy - h / 2), (cx + w / 2 + 70 * sc, cy - h / 2 + 40 * sc), (cx + w / 2 + 70 * sc, cy + h / 2), (cx + w / 2, cy + h / 2)], fill=(20, 34, 70, int(255 * a)))
    fr.alpha_composite(lay)
    m = Image.new("L", (W, H), 0); ImageDraw.Draw(m).rectangle((cx - w / 2, cy - h / 2, cx + w / 2, cy + h / 2), fill=int(255 * a))
    g = vgrad(W, H, (70, 110, 200), (20, 34, 80)).convert("RGBA"); g.putalpha(m); fr.alpha_composite(g)
    lay = Image.new("RGBA", (W, H), (0, 0, 0, 0)); d = ImageDraw.Draw(lay)
    for r_ in range(9):
        for c_ in range(4):
            x = cx - w / 2 + 26 * sc + c_ * 66 * sc; y = cy - h / 2 + 40 * sc + r_ * 64 * sc
            lit = (r_ * 7 + c_ * 3) % 5 not in (1, 3)
            d.rectangle((x, y, x + 44 * sc, y + 40 * sc), fill=((255, 214, 120) if lit else (24, 36, 76)) + (int(255 * a),))
    d.rectangle((cx - w / 2, cy - h / 2, cx + w / 2, cy + h / 2), outline=GD + (int(255 * a),), width=max(2, int(4 * sc)))
    fr.alpha_composite(lay)
    badge(fr, label, cx, cy + h / 2 + 50 * sc, int(48 * sc), (20, 40, 100), GOLD[0], a)

def sparks(fr, t, t0, cx, cy, n=26, col=GOLD[0], spd=900):
    x_ = t - t0
    if not (0 <= x_ < 0.7): return
    rnd = random.Random(int(t0 * 100))
    lay = Image.new("RGBA", (W, H), (0, 0, 0, 0)); d = ImageDraw.Draw(lay)
    for i in range(n):
        ang = rnd.uniform(0, 2 * math.pi); v = rnd.uniform(0.4, 1) * spd
        x = cx + math.cos(ang) * v * x_; y = cy + math.sin(ang) * v * x_ + 600 * x_ * x_
        l = 26 * (1 - x_ / 0.7)
        d.line((x, y, x - math.cos(ang) * l, y - math.sin(ang) * l), fill=col + (int(255 * (1 - x_ / 0.7)),), width=5)
    fr.alpha_composite(lay)

def shockwave(fr, t, t0, cx, cy, col=GOLD[0], r1=700):
    x_ = t - t0
    if not (0 <= x_ < 0.5): return
    p = ease_out(x_ / 0.5); rr = 40 + r1 * p
    lay = Image.new("RGBA", (W, H), (0, 0, 0, 0))
    ImageDraw.Draw(lay).ellipse((cx - rr, cy - rr * 0.55, cx + rr, cy + rr * 0.55), outline=col + (int(255 * (1 - p)),), width=int(18 * (1 - p)) + 2)
    fr.alpha_composite(lay)

COINS = [(random.uniform(-1, 1), random.uniform(0, 1), random.uniform(0.6, 1.2)) for _ in range(30)]
def coin_img(sz):
    k = ("coin", sz)
    if k in _emo: return _emo[k]
    s2 = sz * 3; im = Image.new("RGBA", (s2, s2), (0, 0, 0, 0)); d = ImageDraw.Draw(im)
    d.ellipse((4, 4, s2 - 4, s2 - 4), fill=(200, 150, 50), outline=(110, 70, 10), width=6)
    d.ellipse((s2 * 0.16, s2 * 0.16, s2 * 0.84, s2 * 0.84), fill=(255, 210, 90), outline=(170, 120, 30), width=5)
    d.text((s2 / 2, s2 / 2), "₩", font=font(int(s2 * 0.5)), fill=(150, 100, 20), anchor="mm")
    im = im.resize((sz, sz), Image.LANCZOS); _emo[k] = im
    return im

def coin_rain(fr, t, t0, t1, cx, cy, spread=260, up=True, a=1.0, dist=None):
    if t < t0 or t > t1 + 1: return
    for i, (dx, ph, sp) in enumerate(COINS):
        lt = (t - t0) * sp + ph
        p = lt % 1.0
        if t - t0 < ph / sp or t > t1 + (1 - p): continue
        x = cx + dx * spread
        y = cy - (dist or 300) * p if up else cy + (dist or 380) * p
        paste(fr, coin_img(54), x, y, 1, a * (1 - p) ** 0.5, rot=int(lt * 300) % 360)

