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
SS = 2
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


# ---------- brand avatar (profile logo in a circle) ----------
import os as _os
_AV = {}
def avatar(size, path=None):
    path = path or _os.path.join(_os.path.dirname(_os.path.abspath(__file__)), "profile_logo.png")
    if size not in _AV:
        src = Image.open(path).convert("RGB")
        m = min(src.size); l = (src.width - m) // 2; tp = (src.height - m) // 2
        big = src.crop((l, tp, l + m, tp + m)).resize((size * 4, size * 4), Image.LANCZOS).convert("RGBA")
        mask = Image.new("L", big.size, 0)
        ImageDraw.Draw(mask).ellipse((0, 0, size * 4 - 1, size * 4 - 1), fill=255)
        big.putalpha(mask)
        _AV[size] = big.resize((size, size), Image.LANCZOS)
    return _AV[size]
