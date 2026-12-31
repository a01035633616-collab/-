import sys, os, math, random, wave, subprocess
from multiprocessing import Pool
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import lib3
import helpers47
from helpers47 import *

TAG = "52"
# ---------- timeline ----------
def wav_read(p):
    with wave.open(p) as w:
        return w.getframerate(), np.frombuffer(w.readframes(w.getnframes()), dtype=np.int16).astype(np.float32) / 32768

LINES = [l.strip() for l in open(f"{D}/lines{TAG}.txt", encoding="utf-8") if l.strip()]
NL = len(LINES)
PRE = {1: 0.55, 2: 0.55, 3: 0.55, 4: 0.55, 5: 0.3}     # round card / blackout before narration
POST = {0: 0.25, 1: 0.3, 2: 0.3, 3: 0.45, 4: 0.4, 5: 0.45, 6: 0.0}
END = 3.0                                       # final screen after last line
clips = []; t = 0.2; BND = []
for i in range(NL):
    BND.append(t)
    t += PRE.get(i, 0)
    sr, d = wav_read(f"{D}/g{TAG}/n{i + 1}.wav")
    clips.append((t, len(d) / sr, d, sr)); t += len(d) / sr + POST[i]
BND[0] = 0.0
T_END = t + 0.1
TOTAL = T_END + END
BND.append(TOTAL)
NF = int(TOTAL * FPS)
S = [(c[0], c[0] + c[1]) for c in clips]
def dur(k): return S[k][1] - S[k][0]
def seg_end(k): return BND[k + 1]

T_VS = S[0][0] + dur(0) * 0.55
R1_HITS = [S[1][0] + dur(1) * f for f in (0.6, 0.75, 0.9)]      # red (new car) hits blue
R2_HITS = [S[2][0] + dur(2) * f for f in (0.6, 0.8)]             # blue hits red
T_GROW0, T_GROW1 = S[3][0] + 0.1, S[3][0] + dur(3) * 0.85
T_SUPER = S[3][0] + dur(3) * 0.88                                # blue super
T_SUPER2 = S[4][0] + dur(4) * 0.72                               # red counter
T_DARK = BND[5] + 0.02
T_CLASH = S[6][0] + 0.5
SCORE_T = [(R1_HITS[-1] + 0.4, "1 : 0"), (R2_HITS[-1] + 0.4, "1 : 1"), (T_SUPER + 0.5, "1 : 2"), (T_SUPER2 + 0.5, "2 : 2")]
CUTS = sorted(BND[1:NL] + [S[k][0] for k in PRE] + [T_VS, S[1][0] + dur(1) * 0.5, S[2][0] + dur(2) * 0.55, S[5][0] + dur(5) * 0.5, T_END])

# ---------- ring ----------
def build_ring():
    base = lib3.ARENA.copy()
    arr = np.asarray(base).astype(np.float32)
    arr[..., :3] = arr[..., :3] * np.array([0.62, 0.68, 0.95]) + np.array([2, 4, 14])
    base = Image.fromarray(np.clip(arr, 0, 255).astype(np.uint8), "RGBA")
    for x, col in ((0, STK), (W, APT)):
        m = Image.new("L", (W, H), 0); ImageDraw.Draw(m).ellipse((x - 560, 300, x + 560, 1500), fill=80)
        m = m.filter(ImageFilter.GaussianBlur(130)); gl = Image.new("RGBA", (W, H), col + (0,)); gl.putalpha(m); base.alpha_composite(gl)
    # floor logo (perspective squash)
    logo = text_img("REALTY VAULT", 120, fill="gold", stroke=4, stroke_fill=(60, 40, 10), shadow=False)
    logo = logo.resize((int(logo.width * 1.1), int(logo.height * 0.42)), Image.LANCZOS)
    a = logo.getchannel("A").point(lambda v: int(v * 0.85)); logo.putalpha(a)
    lay = Image.new("RGBA", (W, H), (0, 0, 0, 0)); d = ImageDraw.Draw(lay)
    d.ellipse((W / 2 - 360, 1500, W / 2 + 360, 1640), outline=GD + (170,), width=5)
    base.alpha_composite(lay)
    base.alpha_composite(logo, (int(W / 2 - logo.width / 2), int(1570 - logo.height / 2)))
    return base
RING = build_ring()
FLASH = [(random.uniform(40, W - 40), random.uniform(1000, 1150), random.uniform(0, 60)) for _ in range(90)]

def crowd_flash(fr, t, a=1.0):
    lay = Image.new("RGBA", (W, H), (0, 0, 0, 0)); d = ImageDraw.Draw(lay)
    for (x, y, t0) in FLASH:
        ph = (t - t0) % 1.8
        if ph < 0.1:
            q = 1 - ph / 0.1
            d.ellipse((x - 12, y - 12, x + 12, y + 12), fill=(255, 255, 255, int(220 * q * a)))
            d.line((x - 36 * q, y, x + 36 * q, y), fill=(255, 255, 255, int(200 * q * a)), width=3)
    fr.alpha_composite(lay)

def spot_sweep(fr, t, a=1.0):
    lay = Image.new("RGBA", (W, H), (0, 0, 0, 0)); d = ImageDraw.Draw(lay)
    for i, col in enumerate(((255, 240, 200), STK, APT)):
        ang = math.sin(t * 0.9 + i * 2.1) * 0.5
        x0 = W / 2 + (i - 1) * 380; x1 = x0 + math.sin(ang) * 1400
        d.polygon([(x0 - 18, 0), (x0 + 18, 0), (x1 + 200, 1400), (x1 - 200, 1400)], fill=col + (int(30 * a),))
    fr.alpha_composite(lay.filter(ImageFilter.GaussianBlur(20)))

# ---------- characters ----------
_chr2 = {}
def character2(kind, mood, facing):
    kind = {"stock": "new", "apt": "used"}.get(kind, kind)
    key = (kind, mood, facing)
    if key in _chr2: return _chr2[key]
    s = SS; Wc, Hc = 520 * s, 660 * s; cx = 260
    def R(*v): return tuple(int(x * s) for x in v)
    im = Image.new("RGBA", (Wc, Hc), (0, 0, 0, 0)); d = ImageDraw.Draw(im)
    for lx in (-58, 58):
        d.rounded_rectangle(R(cx + lx - 22, 540, cx + lx + 22, 610), 10 * s, fill=(28, 26, 36))
        d.rounded_rectangle(R(cx + lx - 36, 596, cx + lx + 36, 626), 12 * s, fill=(15, 15, 20))
    col = STK if kind == "new" else APT
    box = R(cx - 160, 160, cx + 160, 550)
    m = Image.new("L", (Wc, Hc), 0); ImageDraw.Draw(m).rounded_rectangle(box, 70 * s, fill=255)
    body = radial_shade(Wc, Hc, col); body.putalpha(m); im.alpha_composite(body); d = ImageDraw.Draw(im)
    d.rounded_rectangle(box, 70 * s, outline=INK, width=8 * s)
    def car(x0, y0, w, body, shine, old=False):
        h = w * 0.42
        d.rounded_rectangle(R(x0, y0 + h * 0.35, x0 + w, y0 + h * 0.85), 14 * s, fill=body, outline=INK, width=4 * s)
        d.polygon(R(x0 + w * 0.2, y0 + h * 0.37, x0 + w * 0.32, y0, x0 + w * 0.7, y0, x0 + w * 0.82, y0 + h * 0.37), fill=body, outline=INK)
        d.polygon(R(x0 + w * 0.27, y0 + h * 0.33, x0 + w * 0.36, y0 + h * 0.08, x0 + w * 0.66, y0 + h * 0.08, x0 + w * 0.75, y0 + h * 0.33), fill=(170, 220, 255))
        for wx in (0.24, 0.76):
            d.ellipse(R(x0 + w * wx - 20, y0 + h * 0.7, x0 + w * wx + 20, y0 + h * 0.7 + 40), fill=(30, 30, 35), outline=INK, width=3 * s)
            d.ellipse(R(x0 + w * wx - 8, y0 + h * 0.7 + 12, x0 + w * wx + 8, y0 + h * 0.7 + 28), fill=(180, 180, 190))
        if shine: d.line(R(x0 + w * 0.1, y0 + h * 0.48, x0 + w * 0.45, y0 + h * 0.48), fill=(255, 255, 255), width=5 * s)
        if old:
            d.line(R(x0 + w * 0.55, y0 + h * 0.5, x0 + w * 0.7, y0 + h * 0.62), fill=INK, width=3 * s)
            d.line(R(x0 + w * 0.62, y0 + h * 0.45, x0 + w * 0.66, y0 + h * 0.6), fill=INK, width=3 * s)
    if kind == "new":
        # big gift ribbon bow on head (brand-new car ribbon)
        d.polygon(R(cx, 150, cx - 110, 80, cx - 120, 170), fill=(255, 210, 70), outline=INK)
        d.polygon(R(cx, 150, cx + 110, 80, cx + 120, 170), fill=(255, 210, 70), outline=INK)
        d.ellipse(R(cx - 28, 125, cx + 28, 178), fill=(255, 190, 40), outline=INK, width=4 * s)
        car(cx - 120, 405, 240, (250, 250, 255), True)
        for sx_, sy_ in ((-140, 420), (135, 410), (120, 520)):
            d.polygon(R(cx + sx_, sy_ - 16, cx + sx_ + 5, sy_ - 5, cx + sx_ + 16, sy_, cx + sx_ + 5, sy_ + 5, cx + sx_, sy_ + 16, cx + sx_ - 5, sy_ + 5, cx + sx_ - 16, sy_, cx + sx_ - 5, sy_ - 5), fill=(255, 240, 150))
        ey, plate = 268, "신차 5천"
    else:
        # wrench on head + old car + rising chart
        d.line(R(cx + 40, 165, cx + 120, 60), fill=(170, 175, 185), width=16 * s)
        d.ellipse(R(cx + 95, 30, cx + 150, 85), fill=(170, 175, 185), outline=INK, width=4 * s)
        d.ellipse(R(cx + 112, 45, cx + 132, 65), fill=APT)
        car(cx - 150, 430, 190, (160, 170, 150), False, True)
        d.rounded_rectangle(R(cx + 50, 410, cx + 145, 530), 10 * s, fill=(10, 30, 20), outline=INK, width=4 * s)
        d.line(R(cx + 60, 515, cx + 85, 490, cx + 105, 500, cx + 135, 430), fill=(90, 255, 140), width=6 * s)
        d.polygon(R(cx + 135, 422, cx + 140, 445, cx + 120, 440), fill=(90, 255, 140))
        ey, plate = 270, "중고+주식"
    face(d, R, cx, ey, kind, mood, s)
    for ex in (-96, 96):
        d.ellipse(R(cx + ex - 18, ey + 46, cx + ex + 18, ey + 66), fill=(255, 140, 140, 130))
    d.arc(R(cx - 150, 150, cx + 40, 420), 180, 250, fill=(255, 255, 255, 110), width=6 * s)
    if facing < 0: im = im.transpose(Image.FLIP_LEFT_RIGHT); d = ImageDraw.Draw(im)
    d.rounded_rectangle(R(cx - 120, 332, cx + 120, 380), 14 * s, fill=(12, 14, 24, 235), outline=GD, width=4 * s)
    d.text((cx * s, 356 * s), plate, font=font(34 * s), fill=GOLD[0], anchor="mm")
    im = im.resize((520, 660), Image.LANCZOS)
    _chr2[key] = im
    return im
helpers47.character = character2

def robe(fr, cx, cy, col, s=1.0, a=1.0, label=""):
    lay = Image.new("RGBA", (W, H), (0, 0, 0, 0)); d = ImageDraw.Draw(lay)
    pts = [(cx - 150 * s, cy - 120 * s), (cx + 150 * s, cy - 120 * s), (cx + 230 * s, cy + 300 * s), (cx - 230 * s, cy + 300 * s)]
    d.polygon(pts, fill=darken(col, 0.25) + (int(245 * a),))
    d.line(pts + [pts[0]], fill=GD + (int(255 * a),), width=int(8 * s))
    for k in range(5):
        x = cx - 180 * s + k * 90 * s
        d.line((x, cy - 100 * s, x + (k - 2) * 25 * s, cy + 290 * s), fill=lighten(col, 0.25) + (int(80 * a),), width=int(6 * s))
    fr.alpha_composite(lay)
    if label:
        paste(fr, text_img(label, int(40 * s), fill="gold", stroke=3, stroke_fill=INK), cx, cy + 250 * s, 1, a)

def floaters(fr, t, cx, cy, kind, a=1.0, s=1.0):
    n = 5
    for i in range(n):
        ang = t * 1.4 + i * 2 * math.pi / n
        x = cx + math.cos(ang) * 230 * s; y = cy - 120 * s + math.sin(ang) * 90 * s - 40 * math.sin(t * 2 + i)
        depth = 0.75 + 0.25 * math.sin(ang)
        em = ("✨", "🚗", "🔑", "✨", "🎀")[i] if kind in ("new", "stock") else ("📈", "🚙", "💰", "📈", "🔧")[i]
        paste(fr, emoji(em, int(56 * depth * s)), x, y, 1, a * depth)

_sh = {}
def shield_img(sz, crack=0.0):
    k = (sz, round(crack, 1))
    if k in _sh: return _sh[k]
    s2 = sz * 3; im = Image.new("RGBA", (s2, int(s2 * 1.15)), (0, 0, 0, 0)); d = ImageDraw.Draw(im)
    pts = [(s2 * 0.5, 4), (s2 - 6, s2 * 0.18), (s2 * 0.9, s2 * 0.7), (s2 * 0.5, s2 * 1.12), (s2 * 0.1, s2 * 0.7), (6, s2 * 0.18)]
    d.polygon(pts, fill=(235, 185, 70), outline=(120, 80, 10)); d.line(pts + [pts[0]], fill=(255, 235, 160), width=max(3, s2 // 30))
    # apartment silhouette on shield
    bw = s2 * 0.12
    for j, hh in enumerate((0.38, 0.55, 0.45)):
        x = s2 * 0.3 + j * bw * 1.3
        d.rectangle((x, s2 * (0.85 - hh), x + bw, s2 * 0.85), fill=(150, 100, 20))
    if crack > 0:
        rnd = random.Random(3); x, y = s2 * 0.5, s2 * 0.2
        for _ in range(int(6 * crack) + 2):
            nx, ny = x + rnd.uniform(-s2 * 0.15, s2 * 0.15), y + rnd.uniform(s2 * 0.06, s2 * 0.16)
            d.line((x, y, nx, ny), fill=(40, 20, 0), width=max(3, s2 // 40)); x, y = nx, ny
    im = im.resize((sz, int(sz * 1.15)), Image.LANCZOS); _sh[k] = im
    return im

# ---------- HUD ----------
def hp_at(t):
    s_, a_ = 100.0, 100.0          # s_ = 신차 (red), a_ = 중고+주식 (blue)
    for x in R1_HITS: a_ -= 10 * ease_out((t - x) / 0.3)
    for x in R2_HITS: s_ -= 13 * ease_out((t - x) / 0.3)
    s_ -= 16 * ease_out((t - T_SUPER) / 0.4)
    a_ -= 16 * ease_out((t - T_SUPER2) / 0.4)
    return s_, a_

def score_at(t):
    sc = "0 : 0"
    for tt, s in SCORE_T:
        if t >= tt: sc = s
    return sc

def hud(fr, t):
    rrect(fr, (60, 40, 60 + (W - 120) * (t / TOTAL), 46), 3, GD + (255,))
    paste(fr, text_img("REALTY VAULT", 52, fill="gold", glow=(120, 80, 10)), W / 2, 100, 1, 1)
    if t < BND[1] or t >= T_END: return
    a = clamp01((t - BND[1]) / 0.3)
    sv, av = hp_at(t)
    for side, val, name, col in ((0, sv, "RED · 신차 5천", STK), (1, av, "BLUE · 중고 1천 + 주식 4천", APT)):
        x0 = 40 if side == 0 else 640; x1 = x0 + 400
        rrect(fr, (x0, 165, x1, 205), 12, (6, 8, 16, int(235 * a)), GD + (int(255 * a),), 3)
        fw = (x1 - x0 - 10) * clamp01(val / 100)
        if fw > 2:
            bx0, bx1 = (x0 + 5, x0 + 5 + fw) if side == 0 else (x1 - 5 - fw, x1 - 5)
            rrect(fr, (bx0, 170, bx1, 200), 9, (col if val > 30 else (255, 200, 40)) + (int(255 * a),))
            if fw > 12: rrect(fr, (bx0 + 4, 173, bx1 - 4, 181), 4, (255, 255, 255, int(90 * a)))
        nm = text_img(name, 34, fill=WHITE, stroke=3, stroke_fill=INK)
        if a > 0.5: fr.alpha_composite(nm, (x0 - 8, 208) if side == 0 else (x1 - nm.width + 8, 208))
    sc = score_at(t)
    last = max([tt for tt, s in SCORE_T if t >= tt] + [-9])
    rrect(fr, (W / 2 - 95, 150, W / 2 + 95, 222), 18, (10, 10, 18, int(245 * a)), GD + (int(255 * a),), 4)
    paste(fr, text_img(sc, 50, fill="gold", shadow=False), W / 2, 186, 1 + 0.35 * max(0, 1 - (t - last) / 0.35), a)

def chunks(line):
    parts, cur = [], ""
    for ch in line:
        cur += ch
        if ch in ".?!," and len(cur.strip()) >= 6:
            parts.append(cur.strip()); cur = ""
    if cur.strip(): parts.append(cur.strip())
    merged = []
    for p in parts:
        if merged and len(merged[-1]) + len(p) < 15: merged[-1] += " " + p
        else: merged.append(p)
    return merged
SUBS = []
for k, ln in enumerate(LINES):
    cs = chunks(ln); tot = sum(len(c) for c in cs); t0 = S[k][0]
    for c in cs:
        d_ = dur(k) * len(c) / tot
        SUBS.append((t0, t0 + d_ + (0.25 if c is cs[-1] else 0), c.rstrip(",")))
        t0 += d_

def subtitle(fr, t):
    for (a0, a1, txt) in SUBS:
        if a0 - 0.05 <= t < a1:
            a = clamp01((t - a0 + 0.05) / 0.1)
            im = text_img(txt, 62, fill=WHITE, stroke=7, stroke_fill=(0, 0, 0))
            if im.width > W - 70: im = im.resize((W - 70, int(im.height * (W - 70) / im.width)), Image.LANCZOS)
            paste(fr, im, W / 2, 1730, 1 + 0.06 * (1 - ease_out((t - a0) / 0.15)), a)
            return

def note(fr, txt, a, y=1820, sz=28):
    im = text_img(txt, sz, fill=(200, 205, 220), bold=False)
    if im.width > W - 60: im = im.resize((W - 60, int(im.height * (W - 60) / im.width)), Image.LANCZOS)
    paste(fr, im, W / 2, y, 1, a)

def round_card(fr, t, k, num, title):
    t0 = BND[k] + 0.03; lt = t - t0; d_ = PRE[k]
    if not (0 <= lt < d_ + 0.05): return
    fr.alpha_composite(Image.new("RGBA", (W, H), (0, 0, 0, 150)))
    lay = Image.new("RGBA", (W, H), (0, 0, 0, 0)); d = ImageDraw.Draw(lay)
    sw = W * ease_out(lt / 0.2)
    d.polygon([(W / 2 - sw / 2 - 60, 740), (W / 2 + sw / 2 + 60, 740), (W / 2 + sw / 2, 1090), (W / 2 - sw / 2, 1090)], fill=(10, 14, 30, 240))
    d.line((W / 2 - sw / 2, 740, W / 2 + sw / 2, 740), fill=GD + (255,), width=5); d.line((W / 2 - sw / 2, 1090, W / 2 + sw / 2, 1090), fill=GD + (255,), width=5)
    fr.alpha_composite(lay)
    paste(fr, text_img(f"ROUND {num}", 150, fill="gold", stroke=6, stroke_fill=INK, glow=(255, 170, 40)), W / 2 + 60 * (1 - ease_out(lt / 0.25)), 860, 1 + 0.25 * (1 - ease_out(lt / 0.25)), clamp01(lt / 0.1))
    paste(fr, text_img(title, 66, fill=WHITE), W / 2, 1000, 1, clamp01((lt - 0.15) / 0.12))

def result_banner(fr, t, t0, txt, col, y0=300):
    lt = t - t0
    if lt < 0: return
    a = clamp01(lt / 0.15)
    lay = Image.new("RGBA", (W, H), (0, 0, 0, 0)); d = ImageDraw.Draw(lay)
    sw = W * ease_out(lt / 0.2)
    y1 = y0 + 90
    d.polygon([(W / 2 - sw / 2, y0), (W / 2 + sw / 2, y0), (W / 2 + sw / 2 - 40, y1), (W / 2 - sw / 2 - 40, y1)], fill=darken(col, 0.3) + (235,))
    d.line((W / 2 - sw / 2, y0, W / 2 + sw / 2, y0), fill=GD + (255,), width=4); d.line((W / 2 - sw / 2 - 40, y1, W / 2 + sw / 2 - 40, y1), fill=GD + (255,), width=4)
    fr.alpha_composite(lay)
    paste(fr, text_img(txt, 54, fill=WHITE, stroke=3, stroke_fill=INK), W / 2 - 20, y0 + 45, pop(t, t0 + 0.05, 0.2), a)

JX, WX, CY = 290, 790, 1000
def punch_val(t, hits): return max([punch_curve(t, x) for x in hits] + [0])
def since(t, hits): return min([t - x for x in hits if x <= t] + [99])

def duel(fr, t, smood, amood, sp=0, ap=0, sx=0, ax=0, srot=0, arot=0, items=True, slow=1.0):
    bob = 10 * math.sin(t * 6 * slow)
    if items:
        floaters(fr, t * slow, JX + sx, CY + bob, "stock", 0.9)
        floaters(fr, t * slow + 1.3, WX + ax, CY - bob, "apt", 0.9)
    fighter(fr, JX + sx, CY + bob, "stock", smood, +1, sp, 0.95, rot=srot)
    fighter(fr, WX + ax, CY - bob, "apt", amood, -1, ap, 0.95, rot=arot)

def flames(fr, t, cx, base_y, col, a=1.0, n=26, h=420):
    lay = Image.new("RGBA", (W, H), (0, 0, 0, 0)); d = ImageDraw.Draw(lay)
    rnd = random.Random(int(cx))
    for i in range(n):
        ph = (t * rnd.uniform(1.2, 2.0) + rnd.random()) % 1
        x = cx + rnd.uniform(-70, 70) + 30 * math.sin(t * 8 + i)
        y = base_y - ph * h
        r = 34 * (1 - ph) + 6
        c = lighten(col, 0.5 * (1 - ph)) if ph < 0.4 else col
        d.ellipse((x - r, y - r, x + r, y + r), fill=c + (int(220 * (1 - ph) * a),))
    fr.alpha_composite(lay.filter(ImageFilter.GaussianBlur(6)))

_bill = None
def bill_img():
    global _bill
    if _bill is None:
        s2 = 3; im = Image.new("RGBA", (110 * s2, 56 * s2), (0, 0, 0, 0)); d = ImageDraw.Draw(im)
        d.rounded_rectangle((2, 2, 110 * s2 - 2, 56 * s2 - 2), 8 * s2, fill=(110, 200, 120), outline=(30, 90, 40), width=3 * s2)
        d.ellipse((40 * s2, 12 * s2, 70 * s2, 44 * s2), outline=(30, 90, 40), width=3 * s2)
        d.text((55 * s2, 28 * s2), "₩", font=font(24 * s2), fill=(30, 90, 40), anchor="mm")
        _bill = im.resize((110, 56), Image.LANCZOS)
    return _bill


# ---------- scenes ----------
def sc0(fr, t):
    lt = t - S[0][0]; dk = dur(0)
    if lt < 1.0:
        for x, col in ((90, STK), (W - 90, APT)):
            flames(fr, t, x, 1350, col, clamp01(1 - (lt - 0.6) / 0.4) if lt > 0.6 else 1)
    th = 2 * math.pi * ease_out(clamp01((lt - 0.3) / (dk * 0.5)))
    e = ease_out(clamp01(lt / 0.5))
    for kind in (("used", "new") if math.cos(th) > 0 else ("new", "used")):
        ang = th + (0 if kind == "new" else math.pi)
        x = W / 2 - math.cos(ang) * 250 * e - (1 - e) * 700 * (1 if kind == "new" else -1)
        depth = 0.86 + 0.1 * math.sin(ang)
        col = STK if kind == "new" else APT
        robe(fr, x, CY + 40, col, depth * 0.95, 1, "신차" if kind == "new" else "중고+주식")
        fighter(fr, x, CY + 10 * math.sin(t * 5), kind, "angry", 1 if kind == "new" else -1, 0, depth * 0.95)
    paste(fr, text_img("둘 다 현금 5,000만 원으로 시작", 54, fill=WHITE, stroke=4, stroke_fill=INK), W / 2, 300, 1, clamp01((lt - 0.2) / 0.2))
    if t >= T_VS:
        l2 = t - T_VS
        star_burst(fr, W / 2, 880, 210 * ease_back(l2 / 0.3), (255, 190, 40), 1, n=14, rot=l2, outline=WHITE)
        paste(fr, text_img("VS", 230, fill="gold", stroke=10, stroke_fill=INK, glow=(255, 160, 30)), W / 2, 870, pop(t, T_VS, 0.3), 1)
        sparks(fr, t, T_VS, W / 2, 880, 40)
        paste(fr, text_img("신차 5,000만", 50, fill=WHITE, glow=STK), 270, 450, 1, clamp01((l2 - 0.2) / 0.2))
        paste(fr, text_img("중고차 1,000만", 50, fill=WHITE, glow=APT), 810, 450, 1, clamp01((l2 - 0.35) / 0.2))
        paste(fr, text_img("주식 0원", 36, fill="gold", shadow=False), 270, 515, 1, clamp01((l2 - 0.3) / 0.2))
        paste(fr, text_img("+ 주식 4,000만 (연 7%)", 36, fill=(200, 225, 255), shadow=False), 810, 515, 1, clamp01((l2 - 0.45) / 0.2))

def money_panel(fr, lt, left, right, y=470, sub=None, a=None):
    a = clamp01(lt / 0.2) if a is None else a
    rrect(fr, (40, y - 80, 1040, y + (110 if sub else 80)), 26, (6, 10, 24, int(230 * a)), GD + (int(255 * a),), 3)
    for txt, cx, fill, glow in ((left, 290, "gold", STK), (right, 790, (200, 225, 255), APT)):
        im = text_img(txt, 76, fill=fill, stroke=3, stroke_fill=INK, glow=glow)
        if im.width > 440: im = im.resize((440, int(im.height * 440 / im.width)), Image.LANCZOS)
        paste(fr, im, cx, y, 1, a)
    paste(fr, text_img("VS", 50, fill=WHITE, shadow=False), W / 2, y, 1, a)
    if sub:
        paste(fr, text_img(sub[0], 34, fill=(225, 225, 235), shadow=False), 290, y + 70, 1, a)
        paste(fr, text_img(sub[1], 34, fill=(225, 225, 235), shadow=False), 790, y + 70, 1, a)

def clock(fr, cx, cy, r, t, speed, col, a=1.0):
    lay = Image.new("RGBA", (W, H), (0, 0, 0, 0)); d = ImageDraw.Draw(lay)
    d.ellipse((cx - r, cy - r, cx + r, cy + r), fill=(245, 245, 250, int(240 * a)), outline=col + (int(255 * a),), width=max(3, r // 9))
    for i in range(12):
        ang = i * math.pi / 6
        d.line((cx + math.cos(ang) * r * 0.78, cy + math.sin(ang) * r * 0.78, cx + math.cos(ang) * r * 0.9, cy + math.sin(ang) * r * 0.9), fill=(40, 40, 50, int(255 * a)), width=3)
    am = t * speed; ah = am / 12
    for ang, ln, wd in ((ah, 0.5, 7), (am, 0.75, 4)):
        d.line((cx, cy, cx + math.sin(ang) * r * ln, cy - math.cos(ang) * r * ln), fill=(30, 30, 40, int(255 * a)), width=wd)
    d.ellipse((cx - 6, cy - 6, cx + 6, cy + 6), fill=col + (int(255 * a),))
    fr.alpha_composite(lay)

def checklist(fr, lt, y0, L, Rr, title=None):
    rrect(fr, (40, y0, 1040, y0 + 330), 26, (6, 10, 24, 235), GD + (255,), 3)
    lay = Image.new("RGBA", (W, H), (0, 0, 0, 0)); ImageDraw.Draw(lay).line((W / 2, y0 + 30, W / 2, y0 + 300), fill=GD + (180,), width=3); fr.alpha_composite(lay)
    paste(fr, text_img("신차", 44, fill=WHITE, glow=STK), 290, y0 + 50, 1, 1)
    paste(fr, text_img("중고차", 44, fill=WHITE, glow=APT), 790, y0 + 50, 1, 1)
    for i in range(len(L)):
        t0 = 0.25 + i * 0.35
        if lt < t0: continue
        q = clamp01((lt - t0) / 0.2); y = y0 + 130 + i * 80
        for cx, (em, tx) in ((290, L[i]), (790, Rr[i])):
            paste(fr, emoji(em, 42), cx - 175, y, 1, q)
            paste(fr, text_img(tx, 38, fill=WHITE, shadow=False), cx + 20, y, 1, q)

def sc1(fr, t):
    lt = t - S[1][0]
    sp = punch_val(t, R1_HITS); sh = since(t, R1_HITS)
    for i in range(14):
        ph = (lt * 0.7 + i / 14) % 1
        x = JX + math.cos(i * 2.3) * 220; y = CY - 50 + math.sin(i * 1.7) * 220
        paste(fr, emoji("✨", int(30 + 20 * math.sin(ph * math.pi))), x, y, 1, math.sin(ph * math.pi))
    duel(fr, t, "happy" if 0.5 < sh < 9 else "angry", "hurt" if sh < 0.8 else "angry", sp=sp, arot=(-7 if sh < 0.25 else 0), ax=(30 if sh < 0.25 else 0))
    checklist(fr, lt, 340, (("📱", "최신 기능"), ("🛋️", "새 차 승차감"), ("🛡️", "보증기간")), (("📻", "구형 옵션"), ("🔩", "주행거리 많음"), ("⌛", "보증 끝남")))
    for x in R1_HITS:
        impact(fr, t, x, WX - 140, CY - 20, (255, 225, 60))
        shockwave(fr, t, x, WX - 140, CY, (255, 215, 90), 500)
        sparks(fr, t, x, WX - 140, CY - 20, 18)
    dmg(fr, t, R1_HITS[0] + 0.03, "새 차 냄새 펀치!", WX - 40, 820, (255, 215, 90), 64, rise=30)
    result_banner(fr, t, R1_HITS[-1] + 0.3, "만족도 — 신차 승리", STK, y0=1400)

def value_meter(fr, cx, y, label, v0, v1, p, col):
    v = v0 + (v1 - v0) * p
    rrect(fr, (cx - 230, y - 120, cx + 230, y + 120), 24, (6, 10, 24, 235), col + (255,), 3)
    paste(fr, text_img(label, 36, fill=WHITE, shadow=False), cx, y - 80, 1, 1)
    paste(fr, text_img(f"{int(round(v / 10) * 10):,}만", 72, fill=(255, 120, 120) if p > 0.05 else WHITE, stroke=3, stroke_fill=INK), cx, y - 5, 1, 1)
    paste(fr, text_img(f"▼ {int(round((v0 - v) / 10) * 10):,}만", 40, fill=(255, 110, 110), shadow=False), cx, y + 72, 1, clamp01(p * 4))

def sc2(fr, t):
    lt = t - S[2][0]
    ap = punch_val(t, R2_HITS); sh = since(t, R2_HITS)
    p = ease_out(clamp01((lt - 0.4) / (dur(2) * 0.6)))
    for i in range(8):
        ph = ((lt - 0.2) * 1.2 + i / 8) % 1
        if lt > 0.2: paste(fr, text_img("▼", 50, fill=(255, 90, 90), shadow=False), JX - 200 + i * 55, 650 + ph * 650, 1, 0.8 * (1 - ph))
    duel(fr, t, "hurt" if sh < 0.8 else "angry", "happy" if 0.6 < sh < 9 else "angry", ap=ap, srot=(7 if sh < 0.25 else 0), sx=(-30 if sh < 0.25 else 0))
    value_meter(fr, 290, 470, "신차 차값 · 5년 뒤", 5000, 2500, p, STK)
    value_meter(fr, 790, 470, "중고차 차값 · 5년 뒤", 1000, 600, p, APT)
    for x in R2_HITS:
        impact(fr, t, x, JX + 140, CY - 20, (150, 200, 255))
        shockwave(fr, t, x, JX + 140, CY, (150, 200, 255), 600)
    dmg(fr, t, R2_HITS[0] + 0.03, "감가 펀치!", JX + 40, 820, (170, 210, 255), 70, rise=30)
    result_banner(fr, t, R2_HITS[-1] + 0.3, "감가상각 — 중고차 승리", APT, y0=1400)
    note(fr, "※ 감가는 차종·연식·주행거리에 따라 다른 예시 (신차 5년 약 절반 가정)", 1, y=1820, sz=27)

def sc3(fr, t):
    lt = t - S[3][0]
    p = ease_out(clamp01((t - T_GROW0) / (T_GROW1 - T_GROW0)))
    yrs = 20 * p
    x0, y0, x1, y1 = 150, 470, 1000, 1180
    rrect(fr, (x0 - 100, y0 - 150, x1 + 40, y1 + 90), 30, (6, 10, 24, 235), GD + (255,), 3)
    def X(n): return x0 + n / 20 * (x1 - x0)
    def Y(v): return y1 - v / 17000 * (y1 - y0)
    lay = Image.new("RGBA", (W, H), (0, 0, 0, 0)); d = ImageDraw.Draw(lay)
    for v in (5000, 10000, 15000): d.line((x0, Y(v), x1, Y(v)), fill=(80, 90, 120, 120), width=2)
    fr.alpha_composite(lay)
    for v, lab in ((5000, "5천"), (10000, "1억"), (15000, "1.5억")): paste(fr, text_img(lab, 28, fill=(150, 160, 190), shadow=False), x0 - 50, Y(v), 1, 1)
    for n, lab in ((0, "지금"), (5, "5년"), (10, "10년"), (20, "20년")): paste(fr, text_img(lab, 30, fill=(170, 180, 205), shadow=False), X(n), y1 + 40, 1, 1)
    n = max(2, int(yrs * 4) + 1)
    pts = [(X(i / 4), Y(4000 * 1.07 ** (i / 4))) for i in range(n)]
    lay = Image.new("RGBA", (W, H), (0, 0, 0, 0)); d = ImageDraw.Draw(lay)
    d.polygon(pts + [(pts[-1][0], y1), (pts[0][0], y1)], fill=APT + (40,))
    d.line(pts, fill=APT + (255,), width=12, joint="curve")
    d.line([(X(0), Y(0)), (X(yrs), Y(0))], fill=STK + (255,), width=10)
    fr.alpha_composite(lay.filter(ImageFilter.GaussianBlur(10))); fr.alpha_composite(lay)
    for nn, lab in ((5, "5,610만"), (10, "7,870만"), (20, "1억 5,480만")):
        if yrs + 0.01 >= nn: badge(fr, lab, X(nn) - (70 if nn == 20 else 0), Y(4000 * 1.07 ** nn) - 50, 32, (25, 55, 140), WHITE, 1)
    paste(fr, text_img("신차 측 주식", 32, fill=WHITE, glow=STK, shadow=False), 300, y0 - 105, 1, 1)
    paste(fr, text_img("중고차 측 주식", 32, fill=WHITE, glow=APT, shadow=False), 780, y0 - 105, 1, 1)
    paste(fr, text_img("0원", 62, fill="gold", stroke=3, stroke_fill=INK), 300, y0 - 45, 1, 1)
    v = round(4000 * 1.07 ** yrs / 10) * 10
    vt = f"{int(v // 10000)}억 {int(v % 10000):,}만" if v >= 10000 else f"{int(v):,}만"
    paste(fr, text_img(vt, 58, fill=(200, 225, 255), stroke=3, stroke_fill=INK), 780, y0 - 45, 1, 1)
    paste(fr, text_img(f"{int(yrs)}년", 40, fill=GOLD[0], shadow=False), W / 2 + 10, y0 - 45, 1, 1)
    if t >= T_SUPER - 0.3:
        sh = t - T_SUPER
        impact(fr, t, T_SUPER, W / 2, 1450, (150, 200, 255)); shockwave(fr, t, T_SUPER, W / 2, 1450, (150, 200, 255), 900)
        dmg(fr, t, T_SUPER + 0.05, "복리 필살기!", W / 2, 1420, (170, 210, 255), 84, rise=30)
    if t > T_SUPER + 0.5: result_banner(fr, t, T_SUPER + 0.5, "주식 복리 — 중고차+주식 승리", APT, y0=1480)
    note(fr, "※ 연 7% 수익률은 가상 조건 · 세금·수수료 제외", 1, y=1820, sz=27)

def sc4(fr, t):
    lt = t - S[4][0]
    sp = punch_curve(t, T_SUPER2); sh = t - T_SUPER2
    lay = Image.new("RGBA", (W, H), (0, 0, 0, 0)); r = 260 + 20 * math.sin(t * 10)
    ImageDraw.Draw(lay).ellipse((JX - r, CY - r - 60, JX + r, CY + r - 60), fill=STK + (int(110 * clamp01(lt / 0.3)),))
    fr.alpha_composite(lay.filter(ImageFilter.GaussianBlur(40)))
    duel(fr, t, "angry" if sh < 0 else "happy", "hurt" if 0 <= sh < 1.0 else "angry", sp=sp, arot=(-9 if 0 <= sh < 0.3 else 0), items=False)
    if -0.4 < sh < 0.35:
        lay = Image.new("RGBA", (W, H), (0, 0, 0, 0)); d = ImageDraw.Draw(lay)
        qq = clamp01((sh + 0.4) / 0.4)
        d.rectangle((JX + 120, CY - 70, JX + 120 + 560 * qq, CY + 50), fill=(255, 200, 70, 200))
        fr.alpha_composite(lay.filter(ImageFilter.GaussianBlur(12))); fr.alpha_composite(lay)
    impact(fr, t, T_SUPER2, WX - 120, CY - 20, (255, 200, 60))
    shockwave(fr, t, T_SUPER2, WX - 120, CY, (255, 200, 60), 900); sparks(fr, t, T_SUPER2, WX - 120, CY, 50)
    dmg(fr, t, T_SUPER2 + 0.05, "보증 카운터!", W / 2, 820, (255, 200, 80), 80, rise=30)
    checklist(fr, lt, 340, (("🛡️", "무상 보증수리"), ("🔧", "고장 걱정 적음"), ("😌", "정비 스트레스 ↓")), (("🔧", "부품 노후화"), ("💸", "수리비 부담"), ("😰", "갑작스런 고장")))
    if t > T_SUPER2 + 0.5: result_banner(fr, t, T_SUPER2 + 0.5, "유지비·수리비 — 신차 승리", STK, y0=1400)

def sc5(fr, t):
    lt = t - S[5][0]; dk = dur(5)
    dark = clamp01((t - T_DARK) / 0.15)
    fr.alpha_composite(Image.new("RGBA", (W, H), (0, 0, 0, int(185 * dark))))
    if lt < 0.45:
        fl = 0.5 + 0.5 * math.sin(t * 14)
        fr.alpha_composite(Image.new("RGBA", (W, H), (220, 0, 0, int(50 * fl * dark))))
        paste(fr, text_img("⚠ 잠깐!", 150, fill=(255, 70, 70), stroke=7, stroke_fill=INK, glow=(255, 0, 0)), W / 2, 700, pop(t, T_DARK + 0.05, 0.2), 1)
        return
    paste(fr, text_img("같은 5,000만 원, 20년 뒤 주식 계좌", 50, fill=WHITE, stroke=3, stroke_fill=INK), W / 2, 420, 1, 1)
    for i, (cx, col, lab, val, em) in enumerate(((290, STK, "신차 선택", "0원", "🚗"), (790, APT, "중고차 + 주식", "1억 5,480만", "📈"))):
        t0 = S[5][0] + 0.5 + i * 0.5
        if t < t0: continue
        q = clamp01((t - t0) / 0.2)
        rrect(fr, (cx - 230, 520, cx + 230, 1000), 30, darken(col, 0.35) + (int(240 * q),), col + (255,), 4)
        paste(fr, emoji(em, 110), cx, 640, pop(t, t0, 0.25), 1)
        paste(fr, text_img(lab, 44, fill=WHITE, shadow=False), cx, 780, 1, q)
        paste(fr, text_img(val, 66 if i else 90, fill="gold" if i else (255, 120, 120), stroke=4, stroke_fill=INK), cx, 890, pop(t, t0 + 0.1, 0.25), 1)
    if lt > dk * 0.62:
        l2 = lt - dk * 0.62
        paste(fr, text_img("차 한 대 값이 미래 자산을 바꾼다", 54, fill="gold", stroke=4, stroke_fill=INK, glow=(255, 160, 30)), W / 2, 1120, pop(l2, 0), 1)
    note(fr, "※ 차량 잔존가치·교체비·유지비는 계산에서 제외 · 연 7% 가정", 1, y=1820, sz=27)

def sc6(fr, t):
    lt = t - S[6][0]
    q = clamp01(lt / 0.5)
    slowp = ease_out(q) * 0.75 if t < T_CLASH else 0.75
    sx = 80 * ease_out(q); ax = -80 * ease_out(q)
    frozen = t >= T_CLASH
    duel(fr, T_CLASH if frozen else t, "angry", "angry", sp=slowp, ap=slowp, sx=sx, ax=ax, items=not frozen)
    if frozen:
        l2 = t - T_CLASH
        g = fr.convert("L").convert("RGBA"); g.putalpha(int(110 * clamp01(l2 / 0.3))); fr.alpha_composite(g)
        for col, dx in ((STK, -1), (APT, 1)):
            lay = Image.new("RGBA", (W, H), (0, 0, 0, 0)); d = ImageDraw.Draw(lay)
            r = 190 + 30 * math.sin(t * 12 + dx)
            d.ellipse((W / 2 + dx * 80 - r, CY - r, W / 2 + dx * 80 + r, CY + r), fill=col + (150,))
            fr.alpha_composite(lay.filter(ImageFilter.GaussianBlur(35)))
        for i in range(10):
            ang = t * 3 + i * 0.63
            lay = Image.new("RGBA", (W, H), (0, 0, 0, 0))
            ImageDraw.Draw(lay).line((W / 2, CY, W / 2 + math.cos(ang) * 420, CY + math.sin(ang) * 420), fill=GOLD[0] + (160,), width=5)
            fr.alpha_composite(lay)
        paste(fr, text_img("VS", 280, fill="gold", stroke=12, stroke_fill=INK, glow=(255, 160, 30)), W / 2, CY - 30, pop(t, T_CLASH + 0.05, 0.35), 1)
        paste(fr, text_img("만족 VS 미래", 90, fill=WHITE, stroke=6, stroke_fill=INK), W / 2, 560, pop(t, T_CLASH + 0.3, 0.3), 1)
    else:
        badge(fr, "▶ SLOW MOTION", W / 2, 520, 34, (40, 40, 60), WHITE, 1)

def sc_end(fr, t):
    lt = t - T_END
    fr.alpha_composite(Image.new("RGBA", (W, H), (0, 0, 0, int(200 * clamp01(lt / 0.3)))))
    m = Image.new("L", (W, H), 0); ImageDraw.Draw(m).polygon([(0, 260), (W / 2 + 60, 260), (W / 2 - 60, 1660), (0, 1660)], fill=110)
    g = Image.new("RGBA", (W, H), STK + (0,)); g.putalpha(m); fr.alpha_composite(g)
    m = Image.new("L", (W, H), 0); ImageDraw.Draw(m).polygon([(W / 2 + 60, 260), (W, 260), (W, 1660), (W / 2 - 60, 1660)], fill=110)
    g = Image.new("RGBA", (W, H), APT + (0,)); g.putalpha(m); fr.alpha_composite(g)
    paste(fr, text_img("지금의 만족을 위한", 52, fill=WHITE, stroke=4, stroke_fill=INK), W / 2, 360, pop(lt, 0.05), 1)
    paste(fr, text_img("5천만 원짜리 신차", 70, fill=WHITE, stroke=5, stroke_fill=INK, glow=STK), W / 2, 445, pop(lt, 0.15), 1)
    paste(fr, text_img("VS", 100, fill="gold", stroke=7, stroke_fill=INK, glow=(255, 160, 30)), W / 2, 570, pop(lt, 0.35), 1)
    paste(fr, text_img("미래의 자산을 위한", 52, fill=WHITE, stroke=4, stroke_fill=INK), W / 2, 690, pop(lt, 0.45), 1)
    paste(fr, text_img("중고차 + 주식 투자", 70, fill=WHITE, stroke=5, stroke_fill=INK, glow=APT), W / 2, 775, pop(lt, 0.55), 1)
    paste(fr, text_img("당신의 선택은?", 92, fill="gold", stroke=5, stroke_fill=INK), W / 2, 920, pop(lt, 0.8), 1)
    for side in (0, 1):
        if lt < 1.0 + side * 0.2: continue
        cx = 280 if side == 0 else 800; col = STK if side == 0 else APT
        star_burst(fr, cx, 1100, 100, col, 1, n=10, rot=t * (1 if side else -1), outline=WHITE)
        paste(fr, text_img("1번" if side == 0 else "2번", 80, fill=WHITE, stroke=6, stroke_fill=INK), cx, 1095, pop(lt, 1.0 + side * 0.2), 1)
        paste(fr, text_img("신차" if side == 0 else "중고차+주식", 56, fill=WHITE, glow=col), cx, 1250, 1, clamp01((lt - 1.2 - side * 0.2) / 0.2))
    if lt > 1.6:
        pul = 1 + 0.05 * math.sin(t * 9)
        rrect(fr, (150, 1410 - 58 * pul, 930, 1410 + 58 * pul), 58, (250, 200, 40, 255), INK + (255,), 4)
        paste(fr, text_img("댓글로 골라주세요!", 58, fill=INK, shadow=False), W / 2, 1410, pul, 1)
    note(fr, "※ 수익률 가상 조건 · 세금·수수료·잔존가치·교체비·유지비 복리 계산 제외", 1, y=1560, sz=27)

SCENES = [sc0, sc1, sc2, sc3, sc4, sc5, sc6]
ROUNDS = {1: (1, "승차감과 만족도"), 2: (2, "감가상각"), 3: (3, "주식 복리 효과"), 4: (4, "유지비와 수리비")}

def render(fi):
    random.seed(fi)
    t = fi / FPS
    k = max(i for i in range(NL) if BND[i] <= t)
    fr = RING.copy()
    dark = k == 5 and t >= T_DARK
    spot_sweep(fr, t, 0.3 if dark else 1.0)
    crowd_flash(fr, t, 0.2 if dark else (1.6 if k in (0, 6) or t >= T_END else 1.0))
    if t >= T_END:
        sc5(fr, T_END - 0.01) if False else duel(fr, T_CLASH, "angry", "angry", sp=0.75, ap=0.75, sx=80, ax=-80, items=False)
        sc_end(fr, t)
    elif k in PRE and t < S[k][0]:
        if k == 5: sc5(fr, t)
        else: duel(fr, t, "angry", "angry")
    else:
        SCENES[k](fr, t)
    if k in ROUNDS: round_card(fr, t, k, *ROUNDS[k])
    hud(fr, t)
    if t < T_END: subtitle(fr, t)
    fl = 0; pz = 0
    for c in CUTS:
        x_ = t - c
        if 0 <= x_ < 0.12: fl = max(fl, 1 - x_ / 0.12)
        if 0 <= x_ < 0.3: pz = max(pz, 0.05 * (1 - x_ / 0.3))
    for te in R1_HITS + R2_HITS + [T_SUPER, T_SUPER2, T_VS, T_CLASH]:
        if 0 <= t - te < 0.2: pz = max(pz, 0.06 * (1 - (t - te) / 0.2))
    if fl > 0: fr.alpha_composite(Image.new("RGBA", (W, H), (255, 236, 200, int(140 * fl))))
    seg0 = max([c for c in CUTS if c <= t] + [0])
    z = 1.0 + pz + 0.035 * clamp01((t - seg0) / 3.0)
    if k == 6 and T_CLASH > t: z += 0.08 * ease_out(clamp01((t - S[5][0]) / 0.5))   # slow push-in
    if z > 1.001:
        cw, ch = int(W / z), int(H / z)
        shake = pz > 0.03
        x0 = (W - cw) // 2 + (random.randint(-12, 12) if shake else 0)
        y0 = (H - ch) // 2 + (random.randint(-12, 12) if shake else 0)
        fr = fr.crop((x0, y0, x0 + cw, y0 + ch)).resize((W, H), Image.BICUBIC)
    return fr.convert("RGB").tobytes()

# ---------- audio ----------
def build_audio():
    SR = 44100; N = int(TOTAL * SR)
    rng = np.random.default_rng(11)
    voice = np.zeros(N, np.float32)
    for (st, du, d, sr) in clips:
        i0 = int(st * SR); voice[i0:i0 + len(d)] += d[:N - i0]
    voice *= 0.95 / np.abs(voice).max()
    def add(buf, x, t0, g):
        i0 = int(t0 * SR)
        if i0 >= N or i0 < 0: return
        n = min(len(x), N - i0); buf[i0:i0 + n] += g * x[:n]
    bgm = np.zeros(N, np.float32)
    bpm = 96; beat = 60 / bpm; bar = beat * 4
    prog = [(73.42, 87.31, 110.0), (58.27, 73.42, 87.31), (65.41, 82.41, 98.0), (55.0, 69.3, 82.41)]
    for i in range(int(TOTAL / bar) + 1):
        ch = prog[i % 4]; n0 = int(i * bar * SR); n1 = min(N, int((i + 1) * bar * SR))
        if n0 >= N: break
        x = np.arange(n1 - n0) / SR
        env = np.minimum(1, x / 0.3) * np.minimum(1, (bar - x) / 0.3)
        sig = np.zeros_like(x)
        for f in ch:
            for det in (0.996, 1.004):
                for h in range(1, 8):
                    sig += np.sin(2 * np.pi * f * 2 * det * h * x) / h ** 1.2
        # brass stab on each bar
        st = x < 0.35
        sig += st * 1.5 * sum(np.sin(2 * np.pi * ch[0] * 4 * h * x) / h for h in range(1, 6)) * np.exp(-x * 5)
        sig += 1.4 * np.sin(2 * np.pi * ch[0] / 2 * x)
        bgm[n0:n1] += 0.045 * sig * env
    tk = np.arange(int(0.7 * SR)) / SR
    taiko = (np.sin(2 * np.pi * (50 + 70 * np.exp(-tk * 18)) * tk) * 1.3 + rng.standard_normal(len(tk)) * np.exp(-tk * 40) * 0.4) * np.exp(-tk * 6)
    th = np.arange(int(0.06 * SR)) / SR
    hat = np.diff(rng.standard_normal(len(th)) * np.exp(-th * 70), prepend=0)
    b = 0; i = 0
    while b < TOTAL - 0.4:
        add(bgm, taiko, b, 0.75 if i % 2 == 0 else 0.35)
        add(bgm, hat, b + beat / 2, 0.18)
        b += beat; i += 1
    bgm *= 0.32 / np.abs(bgm).max()
    i0, i1 = int(T_DARK * SR), int((S[5][0] + 1.2) * SR); bgm[i0:i1] *= 0.3
    i0 = int(T_CLASH * SR); i1 = int(T_END * SR); bgm[i0:i1] *= 0.35
    env = np.convolve(np.abs(voice), np.ones(2205) / 2205, mode="same")
    bgm *= 1 - 0.6 * np.clip(env / 0.04, 0, 1)
    sfx = np.zeros(N, np.float32)
    tp = np.arange(int(0.35 * SR)) / SR
    punch = (np.sin(2 * np.pi * (60 + 220 * np.exp(-tp * 40)) * tp) * 1.2 + rng.standard_normal(len(tp)) * np.exp(-tp * 30) * 0.9) * np.exp(-tp * 11)
    tb = np.arange(int(2.0 * SR)) / SR
    bell = sum(a_ * np.sin(2 * np.pi * f_ * tb) for f_, a_ in ((880, 1), (1356, 0.6), (2080, 0.4), (2640, 0.25))) * np.exp(-tb * 2.2); bell /= np.abs(bell).max()
    tc = np.arange(int(3.0 * SR)) / SR
    crowd = np.convolve(rng.standard_normal(len(tc)), np.ones(7) / 7, mode="same")
    crowd = crowd * (0.6 + 0.4 * np.sin(2 * np.pi * 0.8 * tc)) * np.minimum(1, tc / 0.3) * np.minimum(1, (3.0 - tc) / 1.2)
    crowd /= np.abs(crowd).max()
    tw = np.arange(int(0.35 * SR)) / SR
    wh = np.convolve(rng.standard_normal(len(tw)) * np.sin(np.pi * tw / tw[-1]) ** 2, np.ones(25) / 25, mode="same")
    tbm = np.arange(int(2.2 * SR)) / SR
    boom = (np.sin(2 * np.pi * (38 + 60 * np.exp(-tbm * 6)) * tbm) * 1.4 + np.convolve(rng.standard_normal(len(tbm)), np.ones(40) / 40, mode="same") * 2) * np.exp(-tbm * 2.2)
    tf = np.arange(int(1.0 * SR)) / SR
    fire = np.convolve(rng.standard_normal(len(tf)), np.ones(60) / 60, mode="same") * 6 * np.exp(-tf * 3)
    tco = np.arange(int(0.25 * SR)) / SR
    coin = (np.sin(2 * np.pi * 2350 * tco) + 0.6 * np.sin(2 * np.pi * 3520 * tco)) * np.exp(-tco * 16)
    tsi = np.arange(int(1.2 * SR)) / SR
    alarm = np.sign(np.sin(2 * np.pi * np.where((tsi * 4).astype(int) % 2 == 0, 760, 980) * tsi)) * 0.35 * np.minimum(1, (1.2 - tsi) / 0.2)
    tr = np.arange(int(1.2 * SR)) / SR
    riser = rng.standard_normal(len(tr)) * (tr / tr[-1]) ** 2 * 0.5 + np.sin(2 * np.pi * np.cumsum(200 + 900 * (tr / tr[-1]) ** 2) / SR) * (tr / tr[-1]) ** 2 * 0.4
    tpa = np.arange(int(0.3 * SR)) / SR
    paper = np.convolve(rng.standard_normal(len(tpa)), np.ones(4) / 4, mode="same") * np.sin(np.pi * tpa / tpa[-1]) * 0.5
    # placement
    add(sfx, crowd, 0.0, 0.5); add(sfx, fire, 0.1, 0.5); add(sfx, fire, 0.15, 0.5)
    add(sfx, riser, T_VS - 1.2, 0.3); add(sfx, boom, T_VS, 0.8); add(sfx, crowd, T_VS, 0.4)
    for c in CUTS: add(sfx, wh, c - 0.15, 0.2)
    for k in (1, 2, 3, 4): add(sfx, bell, BND[k] + 0.05, 0.5)
    for te in R1_HITS + R2_HITS: add(sfx, punch, te, 0.95)
    for j in range(6): add(sfx, coin, S[1][0] + 0.2 + j * 0.3, 0.12)
    add(sfx, crowd, R1_HITS[-1] + 0.2, 0.4); add(sfx, crowd, R2_HITS[-1] + 0.2, 0.45)
    add(sfx, riser, S[2][0] + 0.3, 0.25)
    j = 0
    while T_GROW0 + j * 0.2 < T_GROW1:
        add(sfx, coin, T_GROW0 + j * 0.2, 0.18); j += 1
    add(sfx, boom, T_SUPER, 0.9); add(sfx, crowd, T_SUPER + 0.1, 0.55)
    add(sfx, riser, T_SUPER2 - 1.2, 0.35); add(sfx, boom, T_SUPER2, 0.9); add(sfx, punch, T_SUPER2, 1.0); add(sfx, crowd, T_SUPER2 + 0.1, 0.55)
    add(sfx, boom, T_DARK, 0.6); add(sfx, alarm, T_DARK + 0.05, 0.3)
    add(sfx, punch, S[5][0] + 0.5, 0.5); add(sfx, boom, S[5][0] + 1.0, 0.6); add(sfx, crowd, S[5][0] + 1.1, 0.4)
    add(sfx, riser, T_CLASH - 1.1, 0.3); add(sfx, boom, T_CLASH, 0.9)
    add(sfx, crowd, T_END, 0.55); add(sfx, bell, T_END + 0.1, 0.55); add(sfx, bell, T_END + 0.45, 0.5); add(sfx, crowd, T_END + 2.0, 0.5)
    mix = np.tanh((voice + bgm + sfx) * 1.1) * 0.92
    fl = int(0.8 * SR); mix[-fl:] *= np.linspace(1, 0, fl)
    with wave.open(f"{D}/mix{TAG}.wav", "w") as w:
        w.setnchannels(1); w.setsampwidth(2); w.setframerate(SR)
        w.writeframes((mix * 32767).astype(np.int16).tobytes())

if __name__ == "__main__":
    print("total", round(TOTAL, 2), [round(a, 2) for a, b in S], "end", round(T_END, 2))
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
