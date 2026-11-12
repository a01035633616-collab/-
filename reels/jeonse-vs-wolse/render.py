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

# ---------- timeline from narration ----------
def wav_read(p):
    with wave.open(p) as w:
        sr = w.getframerate(); n = w.getnframes()
        d = np.frombuffer(w.readframes(n), dtype=np.int16).astype(np.float32) / 32768
        if w.getnchannels() == 2: d = d.reshape(-1, 2).mean(1)
    return sr, d

LEAD, GAP, TAIL = 0.25, 0.18, 0.9
clips = []
t = LEAD
for i in range(1, 8):
    sr, d = wav_read(f"{D}/a/f{i}.wav")
    dur = len(d) / sr
    clips.append((t, dur, d, sr))
    t += dur + GAP
TOTAL = t - GAP + TAIL
NF = int(TOTAL * FPS)
S = [(c[0], c[0] + c[1]) for c in clips]  # scene speech windows
# scene boundaries: scene k from S[k][0]-small to S[k+1][0]-small
BND = [0.0] + [S[k][0] - 0.08 for k in range(1, 7)] + [TOTAL]
print("total", TOTAL, "frames", NF, [round(a,2) for a,b in S])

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

# particles: falling money
coins = [dict(x=random.uniform(0, W), y=random.uniform(-1600, -50), v=random.uniform(700, 1300),
              r=random.uniform(0, 360), vr=random.uniform(-300, 300), s=random.uniform(0.7, 1.2)) for _ in range(34)]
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

sparks = [(random.uniform(0, W), random.uniform(0, H), random.uniform(0.3, 1), random.uniform(0, 6.28)) for _ in range(60)]

CAPS = [
    "잠깐! 전세 5억이면 무조건 이득이라고?",
    "월세 150이면 1년에 1,800만 원 증발!",
    "근데 그 5억, 굴리면 얼마일까?",
    "2%면 1,000만 · 3%면 1,500만 · 4%면 2,000만!",
    "손익분기점은 딱 3.6%! 세전 예금 금리론 4.3%",
    "대출 이자, 보증금 리스크까지 따지면? 답이 달라진다",
    "당신의 선택은? 전세 1 · 월세 2 댓글 고!",
]

def caption(fr, t, k):
    s0, s1 = S[k]
    a = clamp01((t - s0 + 0.1) / 0.15)
    if a <= 0: return
    txt = CAPS[k]
    im = text_img(txt, 50, fill=WHITE, stroke=6, stroke_fill=(0, 0, 0), shadow=False)
    if im.width > W - 80:
        im = im.resize((W - 80, int(im.height * (W - 80) / im.width)), Image.LANCZOS)
    bw = im.width + 20
    rrect(fr, (W / 2 - bw / 2, 1520 - 52, W / 2 + bw / 2, 1520 + 52), 26, (0, 0, 0, int(140 * a)))
    paste(fr, im, W / 2, 1520, 1.0, a)

def fmt(n): return f"{int(round(n)):,}"

# ---------- scenes ----------
def scene0(fr, t, lt):
    # 잠깐! slam
    s = 1 + 2.2 * (1 - ease_out(lt / 0.22))
    paste(fr, text_img("잠깐!", 230, fill=RED, stroke=10, stroke_fill=WHITE, glow=(255, 40, 40)), W / 2, 560, s,
          clamp01(lt / 0.12), rot=-6)
    t1 = 0.75
    paste(fr, text_img("전세 5억이면", 120, glow=(255, 190, 80)), W / 2, 860, pop(lt, t1), clamp01((lt - t1) / 0.1))
    t2 = 1.35
    paste(fr, text_img("무조건 이득?", 150, fill=WHITE, stroke=8, stroke_fill=(0, 0, 0)), W / 2, 1050,
          pop(lt, t2), clamp01((lt - t2) / 0.1))
    if lt > 2.1:
        p = 1 + 0.08 * math.sin((lt - 2.1) * 14)
        paste(fr, text_img("🤔 진짜?", 1, fill=WHITE) if False else text_img("과연...?", 90, fill=RED, stroke=6, stroke_fill=WHITE),
              W / 2, 1250, pop(lt, 2.1) * p, 1)

def scene1(fr, t, lt):
    # falling money
    for c in coins:
        y = c["y"] + c["v"] * lt
        if -100 < y < H + 100:
            paste(fr, bill(c["s"]), c["x"], y, 1, 0.85, rot=c["r"] + c["vr"] * lt)
    panel(fr, (110, 420, 970, 1340), 1)
    paste(fr, text_img("월세", 70, fill=WHITE), W / 2, 520, pop(lt, 0.0), 1)
    paste(fr, text_img("150만 원", 150, glow=(255, 190, 80)), W / 2, 680, pop(lt, 0.05), 1)
    paste(fr, text_img("× 12개월", 70, fill=(210, 210, 210)), W / 2, 830, pop(lt, 0.5), clamp01((lt - 0.5) / 0.1))
    p = clamp01((lt - 0.7) / 0.9)
    val = 1800 * ease_out(p)
    sh = (random.uniform(-6, 6) if 0.7 < lt < 1.6 else 0)
    if lt > 0.7:
        paste(fr, text_img(f"{fmt(val)}만 원", 160, fill=RED, stroke=7, stroke_fill=WHITE, glow=(255, 30, 30)),
              W / 2 + sh, 1010, 1, 1)
        paste(fr, text_img("1년 기준", 56, fill=(220, 220, 220)), W / 2, 1150, 1, clamp01((lt - 0.7) / 0.2))
    if lt > 1.65:
        paste(fr, text_img("증발!", 140, fill=WHITE, stroke=8, stroke_fill=RED), W / 2 + 230, 1265,
              pop(lt, 1.65), 1, rot=8)

def scene2(fr, t, lt):
    s = 0.9 + 0.12 * ease_out(lt / 2)
    paste(fr, text_img("근데 그", 90, fill=WHITE), W / 2, 520, pop(lt, 0.0), 1)
    # gold brick
    bs = pop(lt, 0.12)
    bw, bh = int(560 * bs), int(300 * bs)
    if bw > 2:
        b = gold_bar(bw, bh); bb = b.copy()
        dr = ImageDraw.Draw(bb); dr.rectangle((0, 0, bw - 1, bh - 1), outline=(255, 240, 190, 255), width=5)
        paste(fr, bb, W / 2, 820, 1, 1)
    paste(fr, text_img("5억", 190, fill=(40, 26, 6), shadow=False), W / 2, 815, bs * s, 1)
    if lt > 0.85:
        paste(fr, text_img("굴리면 얼마?", 140, glow=(255, 190, 80)), W / 2, 1150, pop(lt, 0.85), 1)
    # rotating rays
    if lt > 0.85:
        pass

def scene3(fr, t, lt, dur):
    paste(fr, text_img("전세금 5억을 굴린다면 (세후)", 64, fill=WHITE), W / 2, 380, 1, clamp01(lt / 0.15))
    base_y, maxh = 1400, 700
    xs = [250, 540, 830]
    vals = [1000, 1500, 2000]
    labs = ["연 2%", "연 3%", "연 4%"]
    starts = [0.05, dur * 0.36, dur * 0.66]
    scale = maxh / 2000
    # rent line
    ly = base_y - 1800 * scale
    if lt > 0.2:
        a = clamp01((lt - 0.2) / 0.3)
        lay = Image.new("RGBA", fr.size, (0, 0, 0, 0)); dd = ImageDraw.Draw(lay)
        for x in range(90, 990, 40):
            dd.line((x, ly, x + 22, ly), fill=(255, 70, 70, int(255 * a)), width=7)
        fr.alpha_composite(lay)
        paste(fr, text_img("월세 1년 1,800만", 44, fill=RED, stroke=4, stroke_fill=WHITE), 250, ly - 45, 1, a)
    for i in range(3):
        p = ease_out((lt - starts[i]) / 0.55)
        if p <= 0: continue
        h = max(2, int(vals[i] * scale * p))
        win = i == 2
        bar = gold_bar(220, h)
        if win and lt > starts[2] + 0.6:
            g = 1 + 0.15 * math.sin(lt * 18)
            bar = Image.fromarray(np.clip(np.asarray(bar).astype(np.float32) * [g, g, g, 1], 0, 255).astype(np.uint8))
        fr.alpha_composite(bar, (xs[i] - 110, base_y - h))
        paste(fr, text_img(f"{fmt(vals[i] * p)}만", 64, fill=WHITE, stroke=4, stroke_fill=(0, 0, 0)), xs[i], base_y - h - 50, 1, 1)
        paste(fr, text_img(labs[i], 54, fill=(40, 26, 6), shadow=False), xs[i], base_y - 60, 1, 1 if h > 100 else 0)
        if win and lt > starts[2] + 0.6:
            paste(fr, text_img("월세 역전!", 62, fill=WHITE, stroke=5, stroke_fill=RED), xs[i], base_y - h - 130,
                  pop(lt, starts[2] + 0.6), 1, rot=-6)
    lay = Image.new("RGBA", fr.size, (0, 0, 0, 0))
    ImageDraw.Draw(lay).line((80, base_y, 1000, base_y), fill=(230, 230, 230, 255), width=5)
    fr.alpha_composite(lay)

def scene4(fr, t, lt, dur):
    paste(fr, text_img("손익분기점", 96, fill=WHITE), W / 2, 470, pop(lt, 0), 1)
    p = ease_out(lt / 0.9)
    v = 3.6 * p
    pulse = 1 + (0.06 * math.sin(lt * 10) if lt > 0.9 else 0)
    paste(fr, text_img(f"연 {v:.1f}%", 250, glow=(255, 190, 80)), W / 2, 700, pulse, 1)
    paste(fr, text_img("1,800만 ÷ 5억 = 3.6%", 60, fill=(220, 220, 220)), W / 2, 900, 1, clamp01((lt - 0.5) / 0.2))
    t2 = dur * 0.5
    if lt > t2:
        panel(fr, (110, 1010, 970, 1340), clamp01((lt - t2) / 0.15), border=RED)
        paste(fr, text_img("이자소득세 15.4% 떼면", 56, fill=WHITE), W / 2, 1085, pop(lt, t2), 1)
        paste(fr, text_img("예금 세전 약 4.3%", 104, fill=RED, stroke=5, stroke_fill=WHITE), W / 2, 1220, pop(lt, t2 + 0.25), 1)

def scene5(fr, t, lt, dur):
    paste(fr, text_img("근데 이것도 따져봐야 함", 74, fill=WHITE), W / 2, 420, pop(lt, 0), 1)
    items = [("⚠", "전세대출 이자", "대출 끼면 '기회비용'이 아니라 '실제 지출'", RED),
             ("⚠", "보증금 리스크", "역전세·전세사기 시 보증금 묶임/손실", RED),
             ("✓", "월세 세액공제", "무주택 세대주·총급여 8천 이하 등 조건부", (90, 220, 120))]
    for i, (ic, h1, h2, col) in enumerate(items):
        t0 = 0.25 + i * dur * 0.24
        if lt < t0: continue
        x = W / 2 + (1 - ease_out((lt - t0) / 0.3)) * 900
        y = 640 + i * 250
        a = 1
        lay = Image.new("RGBA", fr.size, (0, 0, 0, 0))
        ImageDraw.Draw(lay).rounded_rectangle((x - 450, y - 105, x + 450, y + 105), 30, fill=(14, 14, 18, 225),
                                              outline=col + (255,), width=5)
        fr.alpha_composite(lay)
        paste(fr, text_img("!" if ic == "⚠" else "✓", 100, fill=col, shadow=False), x - 365, y, 1, 1)
        im1 = text_img(h1, 66, fill=WHITE)
        fr.alpha_composite(im1, (int(x - 300), int(y - 95)))
        im2 = text_img(h2, 37, fill=(205, 205, 205), bold=False, shadow=False)
        fr.alpha_composite(im2, (int(x - 300), int(y + 5)))

def scene6(fr, t, lt, dur):
    paste(fr, text_img("당신의 선택은?", 130, glow=(255, 190, 80)), W / 2, 520, pop(lt, 0), 1)
    for i, (num, lab) in enumerate([("1", "전세"), ("2", "월세")]):
        t0 = 0.6 + i * 0.35
        if lt < t0: continue
        cx = 300 if i == 0 else 780
        s = pop(lt, t0) * (1 + 0.05 * math.sin(lt * 9 + i * 3))
        bw, bh = int(400 * s), int(400 * s)
        if bw < 4: continue
        card = Image.new("RGBA", (bw, bh), (0, 0, 0, 0))
        ImageDraw.Draw(card).rounded_rectangle((0, 0, bw - 1, bh - 1), int(40 * s),
                                               fill=(20, 20, 26, 235), outline=GOLD[1] + (255,), width=6)
        paste(fr, card, cx, 880, 1, 1)
        paste(fr, text_img(num, 200, glow=(255, 190, 80)), cx, 830, s, 1)
        paste(fr, text_img(lab, 90, fill=WHITE), cx, 990, s, 1)
    if lt > 0.75:
        paste(fr, text_img("VS", 110, fill=RED, stroke=6, stroke_fill=WHITE), W / 2, 880, pop(lt, 0.75), 1)
    if lt > 1.8:
        paste(fr, text_img("댓글로 숫자만 남겨줘!", 80, fill=WHITE, stroke=6, stroke_fill=(0, 0, 0)), W / 2, 1180, pop(lt, 1.8), 1)
    if lt > 2.6:
        paste(fr, text_img("까먹기 전에 저장 📌" .replace(" 📌", ""), 60, fill=(40, 26, 6), shadow=False),
              W / 2, 1320, 1, 0)  # placeholder (drawn below)
        a = pop(lt, 2.6)
        rrect(fr, (W / 2 - 300 * a, 1320 - 55 * a, W / 2 + 300 * a, 1320 + 55 * a), int(55 * a), GOLD[1] + (255,))
        paste(fr, text_img("까먹기 전에 저장!", 60, fill=(30, 20, 4), shadow=False), W / 2, 1320, a, 1)

SC = [scene0, scene1, scene2, scene3, scene4, scene5, scene6]

def render(fi):
    t = fi / FPS
    k = max(i for i in range(7) if BND[i] <= t)
    lt = t - S[k][0]
    dur = S[k][1] - S[k][0]
    # background slow zoom/pan + punch at scene start
    punch = 0.04 * max(0, 1 - (t - BND[k]) / 0.25) if k > 0 else 0
    z = 1.0 + 0.04 * (t / TOTAL) + punch
    bw, bh = int(W * z), int(H * z)
    ox = int((BG.width - bw) / 2 + 60 * math.sin(t * 0.3))
    oy = int((BG.height - bh) / 2)
    fr = BG.crop((ox, oy, ox + bw, oy + bh)).resize((W, H), Image.BILINEAR).convert("RGBA")
    # sparkles
    lay = Image.new("RGBA", (W, H), (0, 0, 0, 0)); d = ImageDraw.Draw(lay)
    for (x, y, sp, ph) in sparks:
        yy2 = (y - t * 60 * sp) % H
        a = int(120 * (0.5 + 0.5 * math.sin(t * 3 * sp + ph)))
        r = 2 + 3 * sp
        d.ellipse((x - r, yy2 - r, x + r, yy2 + r), fill=(255, 210, 120, a))
    fr.alpha_composite(lay)
    # brand + progress
    paste(fr, text_img("REALTY VAULT", 40, fill=GOLD[0], bold=False), W / 2, 215, 1, 0.9)
    rrect(fr, (60, 150, 60 + (W - 120) * (t / TOTAL), 160), 5, GOLD[1] + (255,))
    # scene content
    if k in (0, 1, 2): SC[k](fr, t, lt)
    else: SC[k](fr, t, lt, dur)
    caption(fr, t, k)
    # flash at scene change
    fl = max(0, 1 - (t - BND[k]) / 0.12) if k > 0 else 0
    if fl > 0:
        fr.alpha_composite(Image.new("RGBA", (W, H), (255, 240, 200, int(170 * fl))))
    # small shake at scene start
    if k > 0 and t - BND[k] < 0.15:
        dx = int(random.uniform(-12, 12)); dy = int(random.uniform(-12, 12))
        fr = Image.fromarray(np.roll(np.asarray(fr), (dy, dx), axis=(0, 1)))
    return fr.convert("RGB")

# ---------- audio ----------
SR = 44100
N = int(TOTAL * SR)
voice = np.zeros(N, np.float32)
for (st, dur, d, sr) in clips:
    assert sr == SR
    i0 = int(st * SR); voice[i0:i0 + len(d)] += d[:N - i0]
voice *= 0.95 / max(1e-6, np.abs(voice).max())

bgm = np.zeros(N, np.float32)
bpm = 100; beat = 60 / bpm
tt = np.arange(int(0.45 * SR)) / SR
kick = np.sin(2 * np.pi * (50 + 120 * np.exp(-tt * 30)) * tt) * np.exp(-tt * 7)
th = np.arange(int(0.06 * SR)) / SR
rng = np.random.default_rng(1)
hat = rng.standard_normal(len(th)) * np.exp(-th * 70)
hat = np.diff(hat, prepend=0)
ts = np.arange(int(0.25 * SR)) / SR
snare = (rng.standard_normal(len(ts)) * 0.6 + np.sin(2 * np.pi * 190 * ts)) * np.exp(-ts * 18)
def add(buf, x, t0, g):
    i0 = int(t0 * SR)
    if i0 >= N: return
    n = min(len(x), N - i0); buf[i0:i0 + n] += g * x[:n]
b = 0.0; idx = 0
while b < TOTAL - 0.4:
    if idx % 4 in (0,) or (idx % 8 == 6): add(bgm, kick, b, 0.9)
    if idx % 4 == 2: add(bgm, snare, b, 0.35)
    add(bgm, hat, b + beat / 2, 0.18); add(bgm, hat, b, 0.1)
    b += beat; idx += 1
# bass pad (dark minor) per bar
chords = [55.0, 43.65, 49.0, 41.2]
bar = beat * 4; b = 0; ci = 0
while b < TOTAL:
    n0 = int(b * SR); n1 = min(N, int((b + bar) * SR)); x = np.arange(n1 - n0) / SR
    f = chords[ci % 4]
    env = np.minimum(1, x / 0.05) * np.exp(-x * 0.6)
    bgm[n0:n1] += 0.22 * env * (np.sin(2 * np.pi * f * x) + 0.4 * np.sin(2 * np.pi * f * 2 * x))
    b += bar; ci += 1
bgm *= 0.3 / max(1e-6, np.abs(bgm).max())
# ducking under voice
env = np.convolve(np.abs(voice), np.ones(2205) / 2205, mode="same")
duck = 1 - 0.45 * np.clip(env / 0.05, 0, 1)
bgm *= duck
# sfx: whoosh at scene changes, ding on counters
sfx = np.zeros(N, np.float32)
tw = np.arange(int(0.35 * SR)) / SR
wh = rng.standard_normal(len(tw)) * np.sin(np.pi * tw / tw[-1]) ** 2
wh = np.convolve(wh, np.ones(30) / 30, mode="same")
for k in range(1, 7): add(sfx, wh, BND[k] - 0.15, 0.5)
td = np.arange(int(0.6 * SR)) / SR
ding = (np.sin(2 * np.pi * 1318 * td) + 0.5 * np.sin(2 * np.pi * 1975 * td)) * np.exp(-td * 6)
add(sfx, kick * 1.2, S[0][0], 0.9)                      # 잠깐 slam
add(sfx, ding, S[1][0] + 1.6, 0.35)                    # 1,800만
for f_ in (0.05, 0.36, 0.66):
    add(sfx, ding, S[3][0] + (S[3][1] - S[3][0]) * f_ + 0.5, 0.25)
add(sfx, ding, S[4][0] + 0.9, 0.4)
mix = voice + bgm + sfx
mix = np.tanh(mix * 1.1) * 0.92
fade = np.ones(N); fl = int(0.5 * SR); fade[-fl:] = np.linspace(1, 0, fl)
mix *= fade
with wave.open(f"{D}/mix.wav", "w") as w:
    w.setnchannels(1); w.setsampwidth(2); w.setframerate(SR)
    w.writeframes((mix * 32767).astype(np.int16).tobytes())

# ---------- video ----------
import sys
only = sys.argv[1:]
if only:
    for s in only:
        render(int(float(s) * FPS)).save(f"{D}/prev_{s}.png")
    sys.exit()
out = os.environ.get("OUT", f"{D}/reel.mp4")
p = subprocess.Popen(["ffmpeg", "-y", "-v", "error", "-f", "rawvideo", "-pix_fmt", "rgb24", "-s", f"{W}x{H}", "-r", str(FPS),
                      "-i", "-", "-i", f"{D}/mix.wav", "-c:v", "libx264", "-preset", "medium", "-crf", "19",
                      "-pix_fmt", "yuv420p", "-c:a", "aac", "-b:a", "192k", "-ar", "44100", "-movflags", "+faststart",
                      "-shortest", out], stdin=subprocess.PIPE)
for fi in range(NF):
    p.stdin.write(render(fi).tobytes())
p.stdin.close(); p.wait()
print("done", out)
