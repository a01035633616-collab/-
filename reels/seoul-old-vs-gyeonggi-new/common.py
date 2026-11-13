import subprocess, math, random, wave, os
import numpy as np
from PIL import Image, ImageDraw, ImageFont, ImageFilter

W, H, FPS = 1080, 1920, 30
D = os.path.dirname(os.path.abspath(__file__))
SRC = "/root/.claude/uploads/d3779a91-4c0a-5096-a106-a272ae3f3411/ce0808d1-image.png"
FB = "/usr/share/fonts/opentype/noto/NotoSansCJK-Bold.ttc"
FR = "/usr/share/fonts/opentype/noto/NotoSansCJK-Regular.ttc"
random.seed(7)

GOLD = [(255, 236, 170), (232, 190, 92), (176, 128, 40)]
RED = (255, 60, 60)
WHITE = (255, 255, 255)

# ---------- assets ----------
src = Image.open(SRC).convert("RGB")
city = src.crop((0, 60, src.width, 360)).resize((int(W * 1.25 * 1.6), int(H * 1.25)), Image.LANCZOS)
bg = city.crop((0, 0, int(W * 1.25), int(H * 1.25))).filter(ImageFilter.GaussianBlur(32))
bga = np.asarray(bg).astype(np.float32) * 0.36
# vertical vignette
yy = np.linspace(-1, 1, bga.shape[0])[:, None]
xx = np.linspace(-1, 1, bga.shape[1])[None, :]
vig = np.clip(1 - 0.55 * (xx ** 2 + yy ** 2), 0.25, 1)[..., None]
bga = (bga * vig).clip(0, 255).astype(np.uint8)
BG = Image.fromarray(bga)

_font = {}
def font(sz, bold=True):
    k = (sz, bold)
    if k not in _font: _font[k] = ImageFont.truetype(FB if bold else FR, sz, index=1)
    return _font[k]

_cache = {}
def text_img(txt, sz, fill="gold", stroke=0, stroke_fill=(0, 0, 0), bold=True, shadow=True, glow=None):
    key = (txt, sz, str(fill), stroke, stroke_fill, bold, shadow, glow)
    if key in _cache: return _cache[key]
    f = font(sz, bold)
    l, tp, r, b = f.getbbox(txt, stroke_width=stroke)
    pad = int(sz * 0.35)
    w, h = r - l + pad * 2, b - tp + pad * 2
    mask = Image.new("L", (w, h), 0)
    ImageDraw.Draw(mask).text((pad - l, pad - tp), txt, font=f, fill=255)
    if fill == "gold":
        g = np.zeros((h, w, 3), np.float32)
        ys = np.linspace(0, 1, h)[:, None]
        c0, c1, c2 = [np.array(c, np.float32) for c in GOLD]
        top = np.where(ys < 0.5, c0 + (c1 - c0) * (ys / 0.5), c1 + (c2 - c1) * ((ys - 0.5) / 0.5))
        g[:] = top[:, None, :] if top.ndim == 2 else top
        fillimg = Image.fromarray(g.astype(np.uint8))
    else:
        fillimg = Image.new("RGB", (w, h), fill)
    out = Image.new("RGBA", (w, h), (0, 0, 0, 0))
    if glow:
        gm = mask.filter(ImageFilter.GaussianBlur(sz * 0.18))
        gl = Image.new("RGBA", (w, h), glow + (0,)); gl.putalpha(gm.point(lambda v: min(255, int(v * 1.6))))
        out = Image.alpha_composite(out, gl)
    if shadow:
        sm = mask.filter(ImageFilter.GaussianBlur(max(2, sz * 0.05)))
        sh = Image.new("RGBA", (w, h), (0, 0, 0, 0)); sh.putalpha(sm.point(lambda v: int(v * 0.85)))
        sh2 = Image.new("RGBA", (w, h), (0, 0, 0, 0)); sh2.paste(sh, (0, int(sz * 0.05)))
        out = Image.alpha_composite(out, sh2)
    if stroke:
        sm = Image.new("L", (w, h), 0)
        ImageDraw.Draw(sm).text((pad - l, pad - tp), txt, font=f, fill=255, stroke_width=stroke, stroke_fill=255)
        st = Image.new("RGBA", (w, h), stroke_fill + (0,)); st.putalpha(sm)
        out = Image.alpha_composite(out, st)
    fi = fillimg.convert("RGBA"); fi.putalpha(mask)
    out = Image.alpha_composite(out, fi)
    _cache[key] = out
    return out

def paste(fr, im, cx, cy, scale=1.0, alpha=1.0, rot=0):
    if alpha <= 0.01 or scale <= 0.01: return
    if scale != 1.0:
        im = im.resize((max(1, int(im.width * scale)), max(1, int(im.height * scale))), Image.BILINEAR)
    if rot: im = im.rotate(rot, Image.BILINEAR, expand=True)
    if alpha < 1:
        a = im.getchannel("A").point(lambda v: int(v * alpha)); im = im.copy(); im.putalpha(a)
    fr.alpha_composite(im, (int(cx - im.width / 2), int(cy - im.height / 2)))

def ease_out(x): x = min(max(x, 0), 1); return 1 - (1 - x) ** 3
def ease_back(x):
    x = min(max(x, 0), 1); c1 = 1.9; c3 = c1 + 1
    return 1 + c3 * (x - 1) ** 3 + c1 * (x - 1) ** 2
def clamp01(x): return min(max(x, 0), 1)
def pop(t, t0, d=0.28): return ease_back((t - t0) / d)

def rrect(fr, box, r, fill, outline=None, width=0):
    lay = Image.new("RGBA", fr.size, (0, 0, 0, 0))
    ImageDraw.Draw(lay).rounded_rectangle(box, r, fill=fill, outline=outline, width=width)
    fr.alpha_composite(lay)

def panel(fr, box, alpha=1.0, border=GOLD[1]):
    rrect(fr, box, 34, (12, 12, 16, int(215 * alpha)), border + (int(255 * alpha),), 4)

def gold_bar(w, h):
    k = ("bar", w, h)
    if k in _cache: return _cache[k]
    xs = np.linspace(0, 1, w)[None, :]
    base = 0.75 + 0.35 * np.sin(xs * math.pi) - 0.15 * np.linspace(0, 1, h)[:, None]
    c = np.array(GOLD[1], np.float32)
    arr = np.clip(c[None, None, :] * base[..., None], 0, 255).astype(np.uint8)
    im = Image.fromarray(arr).convert("RGBA")
    _cache[k] = im
    return im

def bill(scale):
    k = ("bill", round(scale, 2))
    if k in _cache: return _cache[k]
    w, h = int(150 * scale), int(72 * scale)
    im = Image.new("RGBA", (w, h), (0, 0, 0, 0)); d = ImageDraw.Draw(im)
    d.rounded_rectangle((0, 0, w - 1, h - 1), 8, fill=(214, 178, 86, 255), outline=(120, 86, 20, 255), width=3)
    d.ellipse((w / 2 - h * 0.32, h * 0.18, w / 2 + h * 0.32, h * 0.82), outline=(120, 86, 20, 255), width=3)
    d.text((w / 2, h / 2), "₩", font=font(int(30 * scale)), fill=(120, 86, 20, 255), anchor="mm")
    _cache[k] = im
    return im
