import sys, os, math, random, wave, subprocess
from multiprocessing import Pool
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from lib3 import *

D = os.path.dirname(os.path.abspath(__file__))
TAG = "46"
STK = (235, 60, 70)       # 주식 투자자 (red)
APT = (70, 140, 255)      # 아파트 소유자 (blue)
NAVY0, NAVY1 = (8, 14, 34), (0, 0, 6)
GD = GOLD[1]

# ---------- timeline ----------
def wav_read(p):
    with wave.open(p) as w:
        return w.getframerate(), np.frombuffer(w.readframes(w.getnframes()), dtype=np.int16).astype(np.float32) / 32768

LINES = [l.strip() for l in open(f"{D}/lines{TAG}.txt", encoding="utf-8") if l.strip()]
NL = len(LINES)
LEAD, GAP, TAIL = 0.15, 0.12, 1.3
PRE = {2: 0.7, 3: 0.7, 4: 0.7}          # round title card before narration
clips = []; t = LEAD
for i in range(1, NL + 1):
    t += PRE.get(i - 1, 0)
    sr, d = wav_read(f"{D}/g{TAG}/n{i}.wav")
    clips.append((t, len(d) / sr, d, sr)); t += len(d) / sr + GAP
TOTAL = t - GAP + TAIL
NF = int(TOTAL * FPS)
S = [(c[0], c[0] + c[1]) for c in clips]
BND = [0.0] + [S[k][0] - PRE.get(k, 0) - 0.06 for k in range(1, NL)] + [TOTAL]
def dur(k): return S[k][1] - S[k][0]

T_HIT = S[0][0] + 0.75                                   # 오프닝 충돌
R1_HITS = [S[2][0] + dur(2) * f for f in (0.66, 0.82)]    # 주식 → 아파트
R2_HITS = [S[3][0] + dur(3) * f for f in (0.6, 0.78)]     # 아파트 → 주식
T_WARN = S[5][0] - 0.05
SUBSHOT = {0: [0.0, 0.42], 1: [0.0, 0.45, 0.88], 2: [0.0, 0.55], 3: [0.0, 0.5], 4: [0.0], 5: [0.0, 0.27, 0.62], 6: [0.0, 0.5]}

def subcuts():
    out = []
    for k, fs in SUBSHOT.items():
        for f in fs[1:]: out.append(S[k][0] + dur(k) * f)
    return out
CUTS = sorted(BND[1:NL] + [S[k][0] for k in PRE] + subcuts() + [T_HIT])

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

# ---------- HUD ----------
def brand(fr, t):
    rrect(fr, (60, 40, 60 + (W - 120) * (t / TOTAL), 46), 3, GD + (255,))
    paste(fr, text_img("REALTY VAULT", 58, fill="gold", glow=(120, 80, 10)), W / 2, 112, 1, 1)
    lay = Image.new("RGBA", (W, H), (0, 0, 0, 0)); d = ImageDraw.Draw(lay)
    d.line((90, 112, 330, 112), fill=GD + (200,), width=3); d.line((W - 330, 112, W - 90, 112), fill=GD + (200,), width=3)
    d.polygon([(80, 112), (90, 104), (100, 112), (90, 120)], fill=GD + (255,)); d.polygon([(W - 100, 112), (W - 90, 104), (W - 80, 112), (W - 90, 120)], fill=GD + (255,))
    fr.alpha_composite(lay)
    paste(fr, text_img("🥊 부동산 링  ·  EP.35", 28, fill=(200, 205, 220), shadow=False), W / 2, 168, 1, 1) if False else None
    paste(fr, emoji("🥊", 30), W / 2 - 128, 170, 1, 1)
    paste(fr, text_img("부동산 링  ·  EP.35", 28, fill=(200, 205, 220), shadow=False), W / 2 + 14, 170, 1, 1)

def hp_at(t):
    s_, a_ = 100.0, 100.0
    for x in R1_HITS: a_ -= 14 * ease_out((t - x) / 0.3)
    for x in R2_HITS: s_ -= 14 * ease_out((t - x) / 0.3)
    T3 = S[4][0] + dur(4) * 0.85
    a_ -= 12 * ease_out((t - T3) / 0.4)
    T5 = S[5][0] + dur(5) * 0.45
    s_ -= 9 * ease_out((t - T5) / 0.4); a_ -= 3 * ease_out((t - T5 - 0.3) / 0.4)
    return s_, a_

def hp_bars(fr, t, a):
    sv, av = hp_at(t)
    for side, val, name, col in ((0, sv, "주식 투자자", STK), (1, av, "아파트 소유자", APT)):
        x0 = 50 if side == 0 else 610; x1 = x0 + 420
        rrect(fr, (x0, 222, x1, 264), 12, (6, 8, 16, int(235 * a)), GD + (int(255 * a),), 3)
        fw = (x1 - x0 - 10) * clamp01(val / 100)
        if fw > 2:
            bx0, bx1 = (x0 + 5, x0 + 5 + fw) if side == 0 else (x1 - 5 - fw, x1 - 5)
            rrect(fr, (bx0, 227, bx1, 259), 9, col + (int(255 * a),))
            if fw > 12: rrect(fr, (bx0 + 4, 230, bx1 - 4, 238), 4, (255, 255, 255, int(90 * a)))
        nm = text_img(name, 36, fill=WHITE, stroke=3, stroke_fill=INK)
        fr.alpha_composite(nm, (x0 - 8, 266) if side == 0 else (x1 - nm.width + 8, 266)) if a > 0.5 else None
    paste(fr, text_img("VS", 54, fill="gold", stroke=4, stroke_fill=INK), W / 2, 243, 1, a)

# ---------- subtitles ----------
def chunks(line):
    parts, cur = [], ""
    for ch in line:
        cur += ch
        if ch in ".?!,~" and len(cur.strip()) >= 6 and not cur.endswith("1번,"):
            parts.append(cur.strip()); cur = ""
    if cur.strip(): parts.append(cur.strip())
    merged = []
    for p in parts:
        if merged and len(merged[-1]) + len(p) < 17: merged[-1] += " " + p
        else: merged.append(p)
    return merged
SUBS = []
for k, ln in enumerate(LINES):
    cs = chunks(ln); tot = sum(len(c) for c in cs); t0 = S[k][0]
    for c in cs:
        d_ = dur(k) * len(c) / tot
        SUBS.append((t0, t0 + d_ + (0.25 if c is cs[-1] else 0), c.rstrip(",~")))
        t0 += d_
KEYW = ("10억", "현금", "주식", "아파트", "1억", "6억 8천만 원", "8%", "4%", "1번", "2번")

def subtitle(fr, t):
    for (a0, a1, txt) in SUBS:
        if a0 - 0.05 <= t < a1:
            a = clamp01((t - a0 + 0.05) / 0.1)
            im = text_img(txt, 62, fill=WHITE, stroke=7, stroke_fill=(0, 0, 0), shadow=True)
            if im.width > W - 70: im = im.resize((W - 70, int(im.height * (W - 70) / im.width)), Image.LANCZOS)
            paste(fr, im, W / 2, 1700, 1 + 0.06 * (1 - ease_out((t - a0) / 0.15)), a)
            return

def note(fr, txt, a, y=1790, sz=30):
    im = text_img(txt, sz, fill=(200, 205, 220), bold=False, shadow=True)
    if im.width > W - 60: im = im.resize((W - 60, int(im.height * (W - 60) / im.width)), Image.LANCZOS)
    paste(fr, im, W / 2, y, 1, a)

def tag(fr, txt, cx, cy, col, a, sz=40):
    badge(fr, txt, cx, cy, sz, col, WHITE, a)

def info_card(fr, box, title, lines_, col, a, tsz=42, lsz=38):
    x0, y0, x1, y1 = box
    lay = Image.new("RGBA", (W, H), (0, 0, 0, 0)); ImageDraw.Draw(lay).rounded_rectangle((x0 - 10, y0 - 10, x1 + 10, y1 + 10), 30, fill=col + (int(70 * a),))
    fr.alpha_composite(lay.filter(ImageFilter.GaussianBlur(14)))
    rrect(fr, box, 26, (8, 12, 26, int(235 * a)), col + (int(255 * a),), 4)
    paste(fr, text_img(title, tsz, fill=WHITE, glow=col, shadow=False), (x0 + x1) / 2, y0 + 50, 1, a)
    for i, ln in enumerate(lines_):
        im = text_img(ln, lsz, fill=(225, 230, 240), shadow=False)
        if im.width > x1 - x0 - 30: im = im.resize((int(x1 - x0 - 30), int(im.height * (x1 - x0 - 30) / im.width)), Image.LANCZOS)
        paste(fr, im, (x0 + x1) / 2, y0 + 120 + i * 60, 1, a)

def round_card(fr, t, k, num, title, sub=None):
    t0 = BND[k] + 0.06; lt = t - t0; d_ = PRE[k]
    if not (0 <= lt < d_ + 0.05): return False
    fr.alpha_composite(Image.new("RGBA", (W, H), (0, 0, 0, 170)))
    lay = Image.new("RGBA", (W, H), (0, 0, 0, 0)); d = ImageDraw.Draw(lay)
    sw = W * ease_out(lt / 0.2)
    d.polygon([(W / 2 - sw / 2 - 60, 760), (W / 2 + sw / 2 + 60, 760), (W / 2 + sw / 2, 1120), (W / 2 - sw / 2, 1120)], fill=(10, 14, 30, 240))
    d.line((W / 2 - sw / 2, 760, W / 2 + sw / 2, 760), fill=GD + (255,), width=5); d.line((W / 2 - sw / 2, 1120, W / 2 + sw / 2, 1120), fill=GD + (255,), width=5)
    fr.alpha_composite(lay)
    paste(fr, text_img(f"ROUND {num}", 150, fill="gold", stroke=6, stroke_fill=INK, glow=(255, 170, 40)), W / 2 + 60 * (1 - ease_out(lt / 0.25)), 880, 1 + 0.25 * (1 - ease_out(lt / 0.25)), clamp01(lt / 0.1))
    paste(fr, text_img(title, 66, fill=WHITE, shadow=True), W / 2, 1020, 1, clamp01((lt - 0.15) / 0.12))
    if sub: badge(fr, sub, W / 2, 1185, 36, (110, 60, 180), WHITE, clamp01((lt - 0.25) / 0.12))
    return True

def winner(fr, t, t0, txt, col):
    lt = t - t0
    if lt < 0: return
    a = clamp01(lt / 0.12)
    paste(fr, text_img("WIN", 120, fill="gold", stroke=7, stroke_fill=INK, glow=col), W / 2, 650, pop(t, t0, 0.25), a, rot=-6)
    badge(fr, txt, W / 2, 760, 50, col, WHITE, clamp01((lt - 0.15) / 0.15))

JX, WX, CY = 285, 795, 1020

def scene_fight(fr, t, k, smood, amood, sp=0.0, ap=0.0, srot=0, arot=0):
    bob = 10 * math.sin(t * 6)
    fighter(fr, JX + 0, CY + bob, "stock", smood, +1, sp, 0.95, rot=srot)
    fighter(fr, WX + 0, CY - bob, "apt", amood, -1, ap, 0.95, rot=arot)

def punch_val(t, hits): return max([punch_curve(t, x) for x in hits] + [0])

# ---------- scenes ----------
def sc0(fr, t):
    lt = t - S[0][0]; dk = dur(0)
    cut = dk * SUBSHOT[0][1]
    if lt < cut:
        e = ease_out(clamp01(lt / 0.75))
        px = -260 + (370 + 260) * e; tx = W + 260 - (W + 260 - 720) * e
        amt = 10 * ease_out(clamp01(lt / 0.75))
        tower(fr, tx, 930, 0.95, 1, "아파트 10억")
        phone(fr, px, 930, 1.0, 1, f"₩{int(amt * 1e8):,}")
        if lt > 0.75:
            paste(fr, text_img("순자산 10억 = 10억", 74, fill="gold", stroke=4, stroke_fill=INK), W / 2, 420, pop(t, T_HIT + 0.1), 1)
        shockwave(fr, t, T_HIT, W / 2 + 10, 930, GOLD[0], 800); sparks(fr, t, T_HIT, W / 2 + 10, 900, 40)
        if 0 <= t - T_HIT < 0.25: star_burst(fr, W / 2 + 10, 900, 160 * (1 - (t - T_HIT) / 0.25) + 60, GOLD[0], 1, n=14, outline=WHITE)
    else:
        l2 = lt - cut
        e = ease_out(l2 / 0.3)
        m = Image.new("L", (W, H), 0); ImageDraw.Draw(m).polygon([(0, 260), (W / 2 + 70, 260), (W / 2 - 70, 1560), (0, 1560)], fill=200)
        g = vgrad(W, H, (120, 20, 30), (30, 4, 8)).convert("RGBA"); g.putalpha(m); fr.alpha_composite(g)
        m = Image.new("L", (W, H), 0); ImageDraw.Draw(m).polygon([(W / 2 + 70, 260), (W, 260), (W, 1560), (W / 2 - 70, 1560)], fill=200)
        g = vgrad(W, H, (20, 50, 130), (4, 10, 34)).convert("RGBA"); g.putalpha(m); fr.alpha_composite(g)
        lay = Image.new("RGBA", (W, H), (0, 0, 0, 0)); ImageDraw.Draw(lay).line((W / 2 + 70, 260, W / 2 - 70, 1560), fill=GD + (255,), width=8); fr.alpha_composite(lay)
        fighter(fr, 270 - 200 * (1 - e), 1130, "stock", "angry", 1, 0, 0.72, gloves=False)
        fighter(fr, 810 + 200 * (1 - e), 1130, "apt", "angry", -1, 0, 0.72, gloves=False)
        paste(fr, text_img("집 0채", 84, fill=WHITE, stroke=6, stroke_fill=(120, 10, 20), glow=STK), 270, 560, pop(lt, cut + 0.15), 1, rot=-6)
        paste(fr, text_img("현금 0원", 84, fill=WHITE, stroke=6, stroke_fill=(10, 30, 110), glow=APT), 810, 560, pop(lt, cut + 0.45), 1, rot=6)
        paste(fr, text_img("누가 진짜 부자일까?", 96, fill="gold", stroke=6, stroke_fill=INK, glow=(255, 160, 30)), W / 2, 380, pop(lt, cut + 0.05), 1)

def sc1(fr, t):
    lt = t - S[1][0]; dk = dur(1)
    c1, c2 = dk * SUBSHOT[1][1], dk * SUBSHOT[1][2]
    for side in (0, 1):
        col = STK if side == 0 else APT
        x0, x1 = (30, 530) if side == 0 else (550, 1050)
        act = (lt < c1 and side == 0) or (c1 <= lt < c2 and side == 1) or lt >= c2
        on = clamp01((lt - (0 if side == 0 else c1 - 0.2)) / 0.25)
        if on <= 0:
            rrect(fr, (x0, 290, x1, 1560), 30, (10, 14, 28, 200), (60, 70, 100, 255), 3)
            paste(fr, text_img("?", 200, fill=(60, 70, 100), shadow=False), (x0 + x1) / 2, 900, 1, 1)
            continue
        rrect(fr, (x0, 290, x1, 1560), 30, darken(col, 0.78) + (230,), (GD if act else (80, 80, 100)) + (255,), 6 if act else 3)
        cx = (x0 + x1) / 2
        paste(fr, text_img("RED CORNER" if side == 0 else "BLUE CORNER", 46, fill=WHITE, glow=col), cx, 350, 1, on)
        paste(fr, text_img("주식 투자자" if side == 0 else "아파트 소유자", 58, fill="gold", stroke=3, stroke_fill=INK), cx, 425, 1, on)
        sc = 0.78 * (1.06 if act and lt < c2 else 1.0)
        fighter(fr, cx, 790 + 8 * math.sin(t * 5 + side), "stock" if side == 0 else "apt", "angry", 1 if side == 0 else -1, 0, sc, alpha=on if act else on * 0.55, gloves=True)
        stats = (("💰", "주식 10억"), ("🏠", "무주택"), ("📄", "월세 거주")) if side == 0 else (("🏢", "아파트 10억"), ("💸", "현금 0원"), ("🔑", "대출 없는 실거주"))
        base_t = 0.25 if side == 0 else c1 + 0.1
        for i, (em, tx) in enumerate(stats):
            a = clamp01((lt - base_t - i * 0.28) / 0.15)
            if a <= 0: continue
            y = 1170 + i * 112
            rrect(fr, (x0 + 26, y - 44, x1 - 26, y + 44), 22, (0, 0, 0, int(150 * a)), col + (int(255 * a),), 3)
            paste(fr, emoji(em, 54), x0 + 80, y, 1, a)
            paste(fr, text_img(tx, 46 if len(tx) < 7 else 40, fill=WHITE, shadow=False), cx + 30, y, 1, a)
    if lt >= c2:
        l3 = lt - c2
        star_burst(fr, W / 2, 900, 150, RED, 1, n=12, rot=l3 * 2, outline=WHITE)
        paste(fr, text_img("VS", 150, fill="gold", stroke=8, stroke_fill=INK), W / 2, 895, pop(lt, c2), 1)
        sparks(fr, t, S[1][0] + c2, W / 2, 900, 30)

def sc2(fr, t):
    lt = t - S[2][0]; dk = dur(2)
    sp = punch_val(t, R1_HITS)
    lh = min([t - x for x in R1_HITS if x <= t] + [99])
    amood = "hurt" if lh < 0.7 else "angry"
    smood = "happy" if lt > dk * 0.3 and lh > 0.7 else "angry"
    scene_fight(fr, t, 2, smood, amood, sp=sp, arot=(-7 if lh < 0.3 else 0))
    for x in R1_HITS: impact(fr, t, x, WX - 140, CY - 20)
    cut = dk * SUBSHOT[2][1]
    def sell(cx, cy, w, h):
        p = clamp01((lt - 0.3) / 0.7)
        rrect(fr, (cx - w * 0.38, cy + h * 0.26, cx - w * 0.38 + w * 0.76 * p, cy + h * 0.3), 6, (80, 230, 130, 255))
        if p >= 1:
            paste(fr, text_img("매도 체결 ✓", int(40 * 0.62 / 0.62 * 0.8 * 1.25), fill=(90, 240, 140), shadow=False), cx, cy + h * 0.38, pop(lt, 1.0), 1)
    if lt < cut:
        phone(fr, 230, 560, 0.62, clamp01(lt / 0.15), "-1억 매도", "주식 계좌", STK, sell)
        rrect(fr, (600, 380, 1040, 740), 26, (8, 12, 26, 235), APT + (255,), 4)
        paste(fr, emoji("🏷️", 46), 715, 440, 1, 1); paste(fr, text_img("매물 등록", 46, fill=WHITE, shadow=False), 850, 440, 1, 1)
        paste(fr, text_img("매수자 대기 중" + "." * (int(lt * 3) % 4), 42, fill=(200, 210, 235), shadow=False), 820, 520, 1, 1)
        ang = lt * 360
        lay = Image.new("RGBA", (W, H), (0, 0, 0, 0)); ImageDraw.Draw(lay).arc((780, 570, 860, 650), ang, ang + 270, fill=APT + (255,), width=10); fr.alpha_composite(lay)
        paste(fr, text_img("보통 수주~수개월", 36, fill=(255, 200, 120), shadow=False), 820, 700, 1, clamp01((lt - 0.8) / 0.2))
        paste(fr, text_img("2영업일 뒤 입금", 36, fill=(255, 200, 120), shadow=False), 230, 920 - 60, 1, clamp01((lt - 1.1) / 0.2)) if False else None
    else:
        badge(fr, "주식: 2영업일 뒤 현금", W / 2, 420, 44, (120, 20, 30), WHITE, clamp01((lt - cut) / 0.15))
        badge(fr, "아파트: 팔릴 때까지 대기", W / 2, 505, 44, (20, 50, 130), WHITE, clamp01((lt - cut - 0.25) / 0.15))
        winner(fr, t, R1_HITS[1] + 0.3, "주식 투자자", STK)
        dmg(fr, t, R1_HITS[0] + 0.03, "현금화 속도!", WX - 30, 1330, (255, 200, 120), 60, rise=40)

def sc3(fr, t):
    lt = t - S[3][0]; dk = dur(3)
    ap = punch_val(t, R2_HITS)
    lh = min([t - x for x in R2_HITS if x <= t] + [99])
    smood = "hurt" if (lh < 0.7 or (0.4 < lt < dk * 0.5)) else "angry"
    amood = "happy" if lh > 0.7 else "angry"
    scene_fight(fr, t, 3, smood, amood, ap=ap, srot=(7 if lh < 0.3 else 0))
    for x in R2_HITS: impact(fr, t, x, JX + 140, CY - 20)
    cut = dk * SUBSHOT[3][1]
    if lt < cut:
        e = ease_back(clamp01((lt - 0.2) / 0.3))
        rrect(fr, (50, 380 - 40 * (1 - e), 560, 640 - 40 * (1 - e)), 26, (245, 245, 250, int(245 * clamp01(e))))
        paste(fr, emoji("📩", 44), 190, 430, 1, clamp01(e)); paste(fr, text_img("집주인 문자", 40, fill=INK, shadow=False), 330, 430, 1, clamp01(e))
        paste(fr, text_img("월세 올리겠습니다", 44, fill=(200, 30, 40), shadow=False), 305, 510, 1, clamp01(e))
        paste(fr, text_img("계약 만료 시 이사 필요", 36, fill=(60, 60, 70), shadow=False), 305, 580, 1, clamp01((lt - 0.6) / 0.2))
        rrect(fr, (600, 400, 1040, 640), 26, (8, 12, 26, 235), APT + (255,), 4)
        paste(fr, emoji("🛋️", 90), 820, 480, 1 + 0.05 * math.sin(t * 4), 1)
        paste(fr, text_img("내 집에서 휴식", 44, fill=WHITE, shadow=False), 820, 585, 1, 1)
    else:
        badge(fr, "월세 인상 · 2년마다 재계약", W / 2, 420, 44, (120, 20, 30), WHITE, clamp01((lt - cut) / 0.15))
        badge(fr, "집주인: 이사 걱정 없음", W / 2, 505, 44, (20, 50, 130), WHITE, clamp01((lt - cut - 0.25) / 0.15))
        winner(fr, t, R2_HITS[1] + 0.3, "아파트 소유자", APT)
        dmg(fr, t, R2_HITS[0] + 0.03, "주거 안정!", JX + 40, 1330, (170, 210, 255), 60, rise=40)

CH = (120, 470, 1000, 1290)  # chart box
def chart(fr, t, p, frozen=False):
    x0, y0, x1, y1 = CH
    rrect(fr, (x0 - 60, y0 - 160, x1 + 40, y1 + 90), 30, (6, 10, 24, 230), GD + (255,), 3)
    lay = Image.new("RGBA", (W, H), (0, 0, 0, 0)); d = ImageDraw.Draw(lay)
    vmin, vmax = 8, 23
    def Y(v): return y1 - (v - vmin) / (vmax - vmin) * (y1 - y0)
    def X(yr): return x0 + yr / 10 * (x1 - x0)
    for v in (10, 15, 20):
        d.line((x0, Y(v), x1, Y(v)), fill=(80, 90, 120, 120), width=2)
    fr.alpha_composite(lay)
    for v in (10, 15, 20): paste(fr, text_img(f"{v}억", 28, fill=(150, 160, 190), shadow=False), x0 - 30, Y(v), 1, 1)
    for yr in (0, 5, 10): paste(fr, text_img(f"{yr}년", 28, fill=(150, 160, 190), shadow=False), X(yr), y1 + 40, 1, 1)
    yrs = 10 * p
    for rate, col in ((1.08, STK), (1.04, APT)):
        n = max(2, int(yrs * 12) + 1)
        pts = [(X(i / 12), Y(10 * rate ** (i / 12))) for i in range(n)]
        if yrs > 0 and len(pts) >= 2:
            # glow + area
            lay = Image.new("RGBA", (W, H), (0, 0, 0, 0)); d = ImageDraw.Draw(lay)
            d.polygon(pts + [(pts[-1][0], y1), (pts[0][0], y1)], fill=col + (40,))
            d.line(pts, fill=col + (255,), width=12, joint="curve")
            g = lay.filter(ImageFilter.GaussianBlur(10)); fr.alpha_composite(g); fr.alpha_composite(lay)
            lay = Image.new("RGBA", (W, H), (0, 0, 0, 0)); d = ImageDraw.Draw(lay)
            ex, ey = pts[-1]; d.ellipse((ex - 14, ey - 14, ex + 14, ey + 14), fill=WHITE + (255,), outline=col + (255,), width=5)
            fr.alpha_composite(lay)
    # counters
    sv, av = 10 * 1.08 ** yrs, 10 * 1.04 ** yrs
    for side, v, nm, col in ((0, sv, "주식 (연 8% 가정)", STK), (1, av, "아파트 (연 4% 가정)", APT)):
        cx = 300 if side == 0 else 780
        paste(fr, text_img(nm, 34, fill=WHITE, glow=col, shadow=False), cx, y0 - 115, 1, 1)
        paste(fr, text_img(won(v), 58, fill="gold" if side == 0 else (200, 225, 255), stroke=3, stroke_fill=INK), cx, y0 - 52, 1, 1)
    paste(fr, text_img(f"{yrs:4.1f}년 후" if p < 1 else "10년 후", 40, fill=GOLD[0], shadow=False), (x0 + x1) / 2, y1 + 40, 1, 1) if p < 1 else None
    return sv, av

def sc4(fr, t):
    lt = t - S[4][0]; dk = dur(4)
    p = ease_out(clamp01((lt - 0.2) / (dk * 0.5)))
    chart(fr, t, p)
    if 0.05 < p < 1:
        x0, y0, x1, y1 = CH; yrs = 10 * p
        tx = x0 + yrs / 10 * (x1 - x0); ty = y1 - (10 * 1.08 ** yrs - 8) / 15 * (y1 - y0)
        coin_rain(fr, t, S[4][0] + 0.2, S[4][0] + dk * 0.8, tx - 60, ty + 10, 40, up=True, a=0.85, dist=100)
    if p >= 1:
        l2 = t - (S[4][0] + 0.2 + dk * 0.5)
        rrect(fr, (190, 560, 890, 690), 30, (30, 22, 6, 240), GD + (255,), 5)
        paste(fr, text_img("차이 약 6억 8천만 원", 64, fill="gold", stroke=3, stroke_fill=INK, glow=(255, 160, 30)), W / 2, 625, pop(l2, 0.0), 1)
    badge(fr, "⚠ 가상 시뮬레이션", W / 2, 1450, 40, (110, 60, 180), WHITE, 1)
    note(fr, "※ 연 8%·4%는 비교용 가정 · 실제 미래 수익률 아님 · 복리 · 세금·수수료·주거비·보유비용 제외", 1, y=1520, sz=27)

def sc5(fr, t):
    lt = t - S[5][0]; dk = dur(5)
    c1, c2 = dk * SUBSHOT[5][1], dk * SUBSHOT[5][2]
    if lt < c1:
        # freeze: desaturated chart + red alarm
        sub = Image.new("RGBA", (W, H), (0, 0, 0, 0))
        chart(sub, t, 1)
        g = sub.convert("LA").convert("RGBA"); fr.alpha_composite(g)
        fl = 0.5 + 0.5 * math.sin(lt * 18)
        fr.alpha_composite(Image.new("RGBA", (W, H), (200, 0, 0, int(70 * fl))))
        for y in (300, 1440):
            lay = Image.new("RGBA", (W, H), (0, 0, 0, 0)); d = ImageDraw.Draw(lay)
            d.rectangle((0, y, W, y + 70), fill=(250, 200, 30, 255))
            off = (lt * 300) % 120
            for i in range(-2, 12):
                x = i * 120 - off
                d.polygon([(x, y + 70), (x + 60, y), (x + 110, y), (x + 50, y + 70)], fill=(20, 20, 20, 255))
            fr.alpha_composite(lay)
        paste(fr, text_img("잠깐!", 230, fill=WHITE, stroke=12, stroke_fill=(170, 10, 20), glow=(255, 40, 40)), W / 2 + random.uniform(-6, 6), 860, pop(lt, 0.0, 0.2), 1, rot=-4)
        paste(fr, text_img("⚠ 아직 끝난 게 아닙니다", 56, fill=(255, 220, 80), stroke=4, stroke_fill=INK), W / 2, 1080, 1, clamp01((lt - 0.3) / 0.15))
    elif lt < c2:
        l2 = lt - c1
        info_card(fr, (40, 330, 530, 760), "주식 투자자", ["주거비 = 월세", "같은 집 월세 연 약 2.5천만", "(집값 2.5% 가정)", "매년 계속 나감"], STK, clamp01(l2 / 0.2), 48, 36)
        info_card(fr, (550, 330, 1040, 760), "아파트 소유자", ["보유 비용", "재산세 연 100만 원대", "(1주택 · 종부세 X)", "관리비 · 수선비"], APT, clamp01((l2 - 0.3) / 0.2), 48, 36)
        sv, av = hp_at(t)
        fighter(fr, JX, 1150, "stock", "hurt" if l2 > 0.5 else "angry", 1, 0, 0.72, gloves=False)
        fighter(fr, WX, 1150, "apt", "angry", -1, 0, 0.72, gloves=False)
        coin_rain(fr, t, S[5][0] + c1 + 0.2, S[5][0] + c2, JX, 1250, 120, up=False, dist=250)
        coin_rain(fr, t, S[5][0] + c1 + 0.5, S[5][0] + c2, WX, 1250, 50, up=False, a=0.6, dist=250)
        dmg(fr, t, S[5][0] + c1 + 0.4, "-월세", JX, 900, (255, 120, 120), 70, rise=40)
        dmg(fr, t, S[5][0] + c1 + 0.8, "-보유세", WX, 900, (150, 190, 255), 62, rise=40)
    else:
        l3 = lt - c2
        rrect(fr, (60, 400, 1020, 1000), 34, (14, 12, 6, 235), GD + (255,), 5)
        paste(fr, text_img("비용까지 넣으면?", 64, fill=WHITE, shadow=False), W / 2, 480, 1, clamp01(l3 / 0.15))
        paste(fr, text_img("격차 6.8억", 80, fill=(170, 170, 180), shadow=False), W / 2, 600, 1, clamp01((l3 - 0.15) / 0.15))
        lay = Image.new("RGBA", (W, H), (0, 0, 0, 0)); sw = clamp01((l3 - 0.4) / 0.2)
        if sw > 0: ImageDraw.Draw(lay).line((330, 600, 330 + 420 * sw, 600), fill=(255, 50, 50, 255), width=10); fr.alpha_composite(lay)
        paste(fr, text_img("▼ 약 2~3억으로 축소", 84, fill="gold", stroke=4, stroke_fill=INK, glow=(255, 160, 30)), W / 2, 740, pop(l3, 0.55), 1)
        paste(fr, text_img("결과는 수익률·비용에 따라 달라져요", 44, fill=WHITE, shadow=False), W / 2, 900, 1, clamp01((l3 - 0.9) / 0.2))
        fighter(fr, JX, 1250, "stock", "angry", 1, 0, 0.6, gloves=False)
        fighter(fr, WX, 1250, "apt", "angry", -1, 0, 0.6, gloves=False)
        note(fr, "※ 참고 계산: 월세 집값의 연 2.5~3%, 보유비 0.3% 가정 · 세금 제외 · 자세한 건 캡션", 1, y=1540, sz=27)

def sc6(fr, t):
    lt = t - S[6][0]; dk = dur(6)
    e = ease_out(lt / 0.35)
    m = Image.new("L", (W, H), 0); ImageDraw.Draw(m).polygon([(0, 200), (W / 2 + 60 - (1 - e) * W, 200), (W / 2 - 60 - (1 - e) * W, 1600), (0, 1600)], fill=215)
    g = vgrad(W, H, (130, 20, 30), (30, 4, 8)).convert("RGBA"); g.putalpha(m); fr.alpha_composite(g)
    m = Image.new("L", (W, H), 0); ImageDraw.Draw(m).polygon([(W / 2 + 60 + (1 - e) * W, 200), (W, 200), (W, 1600), (W / 2 - 60 + (1 - e) * W, 1600)], fill=215)
    g = vgrad(W, H, (20, 50, 140), (4, 10, 34)).convert("RGBA"); g.putalpha(m); fr.alpha_composite(g)
    lay = Image.new("RGBA", (W, H), (0, 0, 0, 0)); ImageDraw.Draw(lay).line((W / 2 + 60, 200, W / 2 - 60, 1600), fill=GD + (int(255 * e),), width=8); fr.alpha_composite(lay)
    paste(fr, text_img("주식 10억  VS  아파트 10억", 66, fill="gold", stroke=4, stroke_fill=INK, glow=(255, 160, 30)), W / 2, 290, pop(lt, 0.1), 1)
    paste(fr, text_img("당신의 선택은?", 92, fill=WHITE, stroke=5, stroke_fill=INK), W / 2, 400, pop(lt, 0.3), 1)
    for side in (0, 1):
        cx = 270 if side == 0 else 810; col = STK if side == 0 else APT
        t0 = 0.5 + side * 0.25
        if lt < t0: continue
        star_burst(fr, cx, 600, 105, col, 1, n=10, rot=lt * 1.4 * (1 if side else -1), outline=WHITE)
        paste(fr, text_img("1" if side == 0 else "2", 140, fill=WHITE, stroke=7, stroke_fill=INK), cx, 595, pop(lt, t0), 1)
        fighter(fr, cx, 1000 + 8 * math.sin(t * 5 + side), "stock" if side == 0 else "apt", "happy", 1 if side == 0 else -1, 0, 0.62, gloves=True)
        for i, tx in enumerate(("유동성", "투자 기회") if side == 0 else ("주거 안정", "실물자산")):
            badge(fr, tx, cx, 1300 + i * 90, 44, darken(col, 0.35), WHITE, clamp01((lt - t0 - 0.3 - i * 0.2) / 0.15))
    if lt > 1.6:
        pul = 1 + 0.05 * math.sin(t * 9)
        rrect(fr, (120, 1500 - 60 * pul, 960, 1500 + 60 * pul), 60, (250, 200, 40, 255), INK + (255,), 4)
        paste(fr, emoji("💬", int(60 * pul)), 205, 1500, 1, 1); paste(fr, text_img("댓글로 1번 또는 2번!", 60, fill=INK, shadow=False), W / 2 + 40, 1500, pul, 1)
    # tap hint
    if lt > 2.2:
        p = ((lt - 2.2) % 1.4) / 1.4
        lay = Image.new("RGBA", (W, H), (0, 0, 0, 0)); d = ImageDraw.Draw(lay)
        px, py = 860, 1560 - 40 * ease_out(min(1, p * 2))
        d.ellipse((px - 32, py - 32, px + 32, py + 32), fill=(255, 255, 255, 210), outline=(0, 0, 0, 200), width=4)
        if p > 0.5:
            rr = 40 + 90 * (p - 0.5) * 2
            d.ellipse((px - rr, py - rr, px + rr, py + rr), outline=(255, 255, 255, int(200 * (1 - (p - 0.5) * 2))), width=6)
        fr.alpha_composite(lay)

SCENES = [sc0, sc1, sc2, sc3, sc4, sc5, sc6]
ROUNDS = {2: (1, "현금 확보 능력", None), 3: (2, "주거 안정성", None), 4: (3, "10년 후 자산", "⚠ 가정 시뮬레이션 · 예측 아님")}

def render(fi):
    random.seed(fi)
    t = fi / FPS
    k = max(i for i in range(NL) if BND[i] <= t)
    fight = k in (2, 3) and t >= S[k][0] - 0.05
    fr = (ARENA if fight else BG).copy()
    dust(fr, t, 0.8)
    if k in ROUNDS and t < S[k][0]:
        # pre-roll: previous visual dims + round card
        if k == 4: chart(fr, t, 0)
        else: scene_fight(fr, t, k, "angry", "angry")
    else:
        SCENES[k](fr, t)
    if fight: hp_bars(fr, t, clamp01((t - S[k][0] + 0.05) / 0.3))
    if k in ROUNDS:
        n, ti, sb = ROUNDS[k]; round_card(fr, t, k, n, ti, sb)
    brand(fr, t)
    subtitle(fr, t)
    # transitions: white/gold flash + punch zoom on every cut
    fl = 0; pz = 0
    for c in CUTS:
        x_ = t - c
        if 0 <= x_ < 0.12: fl = max(fl, 1 - x_ / 0.12)
        if 0 <= x_ < 0.3: pz = max(pz, 0.05 * (1 - x_ / 0.3))
    for te in R1_HITS + R2_HITS + [T_HIT]:
        if 0 <= t - te < 0.18: pz = max(pz, 0.05 * (1 - (t - te) / 0.18))
    if fl > 0: fr.alpha_composite(Image.new("RGBA", (W, H), (255, 236, 200, int(140 * fl))))
    # slow documentary push-in within each sub-shot
    seg0 = max([c for c in CUTS if c <= t] + [0])
    z = 1.0 + pz + 0.03 * clamp01((t - seg0) / 3.0)
    if z > 1.001:
        cw, ch = int(W / z), int(H / z)
        shake = pz > 0.03
        x0 = (W - cw) // 2 + (random.randint(-10, 10) if shake else 0)
        y0 = (H - ch) // 2 + (random.randint(-10, 10) if shake else 0)
        fr = fr.crop((x0, y0, x0 + cw, y0 + ch)).resize((W, H), Image.BICUBIC)
    return fr.convert("RGB").tobytes()

# ---------- audio ----------
def build_audio():
    SR = 44100; N = int(TOTAL * SR)
    rng = np.random.default_rng(7)
    voice = np.zeros(N, np.float32)
    for (st, du, d, sr) in clips:
        i0 = int(st * SR); voice[i0:i0 + len(d)] += d[:N - i0]
    voice *= 0.95 / np.abs(voice).max()
    def add(buf, x, t0, g):
        i0 = int(t0 * SR)
        if i0 >= N or i0 < 0: return
        n = min(len(x), N - i0); buf[i0:i0 + n] += g * x[:n]
    tt = np.arange(N) / SR
    # epic bgm: drone + strings-like saw pads in D minor + taiko hits
    bgm = np.zeros(N, np.float32)
    bpm = 92; beat = 60 / bpm
    prog = [(73.42, 87.31, 110.0), (58.27, 73.42, 87.31), (65.41, 82.41, 98.0), (55.0, 69.3, 82.41)]
    bar = beat * 4
    for i in range(int(TOTAL / bar) + 1):
        ch = prog[i % 4]; n0 = int(i * bar * SR); n1 = min(N, int((i + 1) * bar * SR))
        if n0 >= N: break
        x = np.arange(n1 - n0) / SR
        env = np.minimum(1, x / 0.4) * np.minimum(1, (bar - x) / 0.3)
        sig = np.zeros_like(x)
        for f in ch:
            for det in (0.997, 1.003):
                for h in range(1, 7):
                    sig += np.sin(2 * np.pi * f * 2 * det * h * x) / h ** 1.3
        sig += 1.4 * np.sin(2 * np.pi * ch[0] / 2 * x)
        bgm[n0:n1] += 0.05 * sig * env
    tk = np.arange(int(0.7 * SR)) / SR
    taiko = (np.sin(2 * np.pi * (50 + 70 * np.exp(-tk * 18)) * tk) * 1.3 + rng.standard_normal(len(tk)) * np.exp(-tk * 40) * 0.4) * np.exp(-tk * 6)
    b = 0; i = 0
    while b < TOTAL - 0.4:
        add(bgm, taiko, b, 0.7 if i % 4 == 0 else (0.45 if i % 2 == 0 else 0.25))
        if i % 8 == 7: add(bgm, taiko, b + beat / 2, 0.4)
        b += beat; i += 1
    bgm *= 0.32 / np.abs(bgm).max()
    env = np.convolve(np.abs(voice), np.ones(2205) / 2205, mode="same")
    bgm *= 1 - 0.6 * np.clip(env / 0.04, 0, 1)
    sfx = np.zeros(N, np.float32)
    tp = np.arange(int(0.35 * SR)) / SR
    punch = (np.sin(2 * np.pi * (60 + 220 * np.exp(-tp * 40)) * tp) * 1.2 + rng.standard_normal(len(tp)) * np.exp(-tp * 30) * 0.9) * np.exp(-tp * 11)
    tb = np.arange(int(1.6 * SR)) / SR
    bell = sum(a_ * np.sin(2 * np.pi * f_ * tb) for f_, a_ in ((880, 1), (1356, 0.6), (2080, 0.4), (2640, 0.25))) * np.exp(-tb * 2.5); bell /= np.abs(bell).max()
    tw = np.arange(int(0.35 * SR)) / SR
    wh = np.convolve(rng.standard_normal(len(tw)) * np.sin(np.pi * tw / tw[-1]) ** 2, np.ones(25) / 25, mode="same")
    tc = np.arange(int(0.25 * SR)) / SR
    coin = (np.sin(2 * np.pi * 2350 * tc) + 0.6 * np.sin(2 * np.pi * 3520 * tc) + 0.3 * np.sin(2 * np.pi * 4700 * tc)) * np.exp(-tc * 16)
    tbm = np.arange(int(2.2 * SR)) / SR
    boom = (np.sin(2 * np.pi * (38 + 60 * np.exp(-tbm * 6)) * tbm) * 1.4 + np.convolve(rng.standard_normal(len(tbm)), np.ones(40) / 40, mode="same") * 2) * np.exp(-tbm * 2.2)
    trs = np.arange(int(1.0 * SR)) / SR
    riser = rng.standard_normal(len(trs)) * (trs / trs[-1]) ** 2 * 0.5 + np.sin(2 * np.pi * np.cumsum(200 + 900 * (trs / trs[-1]) ** 2) / SR) * (trs / trs[-1]) ** 2 * 0.4
    tsi = np.arange(int(1.4 * SR)) / SR
    siren = np.sign(np.sin(2 * np.pi * np.where((tsi * 4).astype(int) % 2 == 0, 760, 980) * tsi)) * 0.35 * np.minimum(1, (1.4 - tsi) / 0.2)
    tn = np.arange(int(0.35 * SR)) / SR
    ping = (np.sin(2 * np.pi * 1320 * tn) * (tn < 0.12) + np.sin(2 * np.pi * 1760 * tn) * (tn >= 0.12)) * np.exp(-(tn % 0.12) * 20) * 0.7
    tr = np.arange(int(0.5 * SR)) / SR
    ching = (np.sin(2 * np.pi * 2637 * tr) + 0.7 * np.sin(2 * np.pi * 3520 * tr)) * np.exp(-tr * 9)
    # place
    add(sfx, riser[-int(0.6 * SR):], T_HIT - 0.6, 0.35)
    add(sfx, boom, T_HIT, 0.9); add(sfx, punch, T_HIT, 0.7)
    for c in CUTS: add(sfx, wh, c - 0.15, 0.22)
    for k in PRE:
        add(sfx, riser, BND[k] - 0.9, 0.18); add(sfx, bell, BND[k] + 0.1, 0.45); add(sfx, boom, BND[k] + 0.1, 0.45)
    for te in R1_HITS + R2_HITS: add(sfx, punch, te, 0.95)
    add(sfx, ching, S[2][0] + 1.0, 0.4)
    add(sfx, ping, S[3][0] + 0.25, 0.45)
    lt0 = S[4][0] + 0.2; i = 0
    while lt0 + i * 0.22 < S[4][0] + 0.2 + dur(4) * 0.5:
        add(sfx, coin, lt0 + i * 0.22, 0.22 + 0.1 * (i % 2)); i += 1
    add(sfx, ching, S[4][0] + 0.2 + dur(4) * 0.5, 0.5); add(sfx, boom, S[4][0] + 0.2 + dur(4) * 0.5, 0.4)
    add(sfx, siren, T_WARN, 0.32); add(sfx, boom, T_WARN, 0.6)
    for x in (0.4, 0.8): add(sfx, coin, S[5][0] + dur(5) * SUBSHOT[5][1] + x, 0.3)
    add(sfx, boom, S[6][0], 0.5); add(sfx, bell, S[6][0] + 1.6, 0.3)
    # cut bgm briefly at the freeze
    i0, i1 = int(T_WARN * SR), int((T_WARN + 1.2) * SR); bgm[i0:i1] *= 0.15
    mix = np.tanh((voice + bgm + sfx) * 1.1) * 0.92
    fl = int(0.8 * SR); mix[-fl:] *= np.linspace(1, 0, fl)
    with wave.open(f"{D}/mix{TAG}.wav", "w") as w:
        w.setnchannels(1); w.setsampwidth(2); w.setframerate(SR)
        w.writeframes((mix * 32767).astype(np.int16).tobytes())

if __name__ == "__main__":
    print("total", round(TOTAL, 2), [round(a, 2) for a, b in S])
    if sys.argv[1:]:
        for s in sys.argv[1:]:
            Image.frombytes("RGB", (W, H), render(int(float(s) * FPS))).save(f"{D}/p{TAG}_{s}.png")
        sys.exit()
    build_audio()
    out = f"{D}/reel{TAG}.mp4"
    p = subprocess.Popen(["ffmpeg", "-y", "-v", "error", "-f", "rawvideo", "-pix_fmt", "rgb24", "-s", f"{W}x{H}", "-r", str(FPS),
                          "-i", "-", "-i", f"{D}/mix{TAG}.wav", "-c:v", "libx264", "-preset", "slow", "-crf", "17",
                          "-pix_fmt", "yuv420p", "-c:a", "aac", "-b:a", "192k", "-movflags", "+faststart", "-shortest", out],
                         stdin=subprocess.PIPE)
    with Pool(4) as pool:
        for b in pool.imap(render, range(NF), chunksize=8): p.stdin.write(b)
    p.stdin.close(); p.wait(); print("done", out)
