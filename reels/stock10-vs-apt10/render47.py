import sys, os, math, random, wave, subprocess
from multiprocessing import Pool
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import lib3
from helpers47 import *

TAG = "47"
# ---------- timeline ----------
def wav_read(p):
    with wave.open(p) as w:
        return w.getframerate(), np.frombuffer(w.readframes(w.getnframes()), dtype=np.int16).astype(np.float32) / 32768

LINES = [l.strip() for l in open(f"{D}/lines{TAG}.txt", encoding="utf-8") if l.strip()]
NL = len(LINES)
PRE = {1: 0.75, 2: 0.75, 3: 0.75, 4: 0.35}     # round card / blackout before narration
POST = {0: 0.35, 1: 0.45, 2: 0.55, 3: 1.6, 4: 0.5, 5: 0.0}
END = 4.6                                       # final screen after last line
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

T_VS = S[0][0] + dur(0) * 0.62
R1_HITS = [S[1][0] + dur(1) * f for f in (0.62, 0.78, 0.9)]
R2_HITS = [S[2][0] + dur(2) * f for f in (0.72, 0.9)]
T_GROW0, T_GROW1 = S[3][0] + 0.1, S[3][0] + dur(3) * 0.62
T_SUPER = S[3][0] + dur(3) * 0.8
T_DARK = BND[4] + 0.02
T_CLASH = S[5][0] + 0.5
SCORE_T = [(R1_HITS[-1] + 0.4, "1 : 0"), (R2_HITS[-1] + 0.4, "1 : 1"), (T_SUPER + 0.5, "2 : 1")]
CUTS = sorted(BND[1:NL] + [S[k][0] for k in PRE] + [S[0][0] + dur(0) * 0.62, S[1][0] + dur(1) * 0.55, S[2][0] + dur(2) * 0.6,
              T_SUPER, S[4][0] + dur(4) * 0.45, T_END])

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

# ---------- characters: robe + floating items ----------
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
        if kind == "stock":
            item = ("$", "chart", "+8%", "$", "₩")[i]
            if item == "chart":
                lay = Image.new("RGBA", (W, H), (0, 0, 0, 0)); d = ImageDraw.Draw(lay)
                pts = [(x - 40 + j * 16, y + 20 - j * 8 + (8 if j % 2 else 0)) for j in range(6)]
                d.line(pts, fill=(90, 240, 140, int(230 * a)), width=6); fr.alpha_composite(lay)
            else:
                paste(fr, text_img(item, int(56 * depth * s), fill=(120, 255, 160) if item != "+8%" else (255, 120, 120), glow=(30, 160, 80), shadow=False), x, y, 1, a * depth)
        else:
            if i % 2 == 0: paste(fr, emoji("🏢", int(58 * depth * s)), x, y, 1, a * depth)
            else: paste(fr, shield_img(int(56 * depth * s)), x, y, 1, a * depth)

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
    s_, a_ = 100.0, 100.0
    for x in R1_HITS: a_ -= 8 * ease_out((t - x) / 0.3)
    for x in R2_HITS: s_ -= 14 * ease_out((t - x) / 0.3)
    a_ -= 14 * ease_out((t - T_SUPER) / 0.4)
    s_ -= 20 * ease_out((t - (S[4][0] + dur(4) * 0.2)) / 0.5)
    a_ -= 10 * ease_out((t - (S[4][0] + dur(4) * 0.5)) / 0.5)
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
    for side, val, name, col in ((0, sv, "RED · 주식", STK), (1, av, "BLUE · 부동산", APT)):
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

# ---------- scenes ----------
def sc0(fr, t):
    lt = t - S[0][0]; dk = dur(0)
    if lt < 1.0:
        for x, col in ((90, STK), (W - 90, APT)):
            flames(fr, t, x, 1350, col, clamp01(1 - (lt - 0.6) / 0.4) if lt > 0.6 else 1)
    # camera orbit: fighters swap around the centre
    th = 2 * math.pi * ease_out(clamp01((lt - 0.3) / (dk * 0.58)))
    e = ease_out(clamp01(lt / 0.5))
    for kind, sgn in (("apt", -1), ("stock", 1)) if math.cos(th) > 0 else (("stock", 1), ("apt", -1)):
        ang = th + (0 if kind == "stock" else math.pi)
        x = W / 2 - math.cos(ang) * 250 * e - (1 - e) * 700 * (1 if kind == "stock" else -1)
        depth = 0.86 + 0.1 * math.sin(ang)
        col = STK if kind == "stock" else APT
        robe(fr, x, CY + 40, col, depth * 0.95, 1, "STOCK" if kind == "stock" else "REAL ESTATE")
        fighter(fr, x, CY + 10 * math.sin(t * 5), kind, "angry", 1 if kind == "stock" else -1, 0, depth * 0.95)
    paste(fr, text_img("순자산 10억 · 대출 0원", 62, fill=WHITE, stroke=4, stroke_fill=INK), W / 2, 300, 1, clamp01((lt - 0.3) / 0.2))
    if t >= T_VS:
        l2 = t - T_VS
        star_burst(fr, W / 2, 880, 210 * ease_back(l2 / 0.3), (255, 190, 40), 1, n=14, rot=l2, outline=WHITE)
        paste(fr, text_img("VS", 230, fill="gold", stroke=10, stroke_fill=INK, glow=(255, 160, 30)), W / 2, 870, pop(t, T_VS, 0.3), 1)
        sparks(fr, t, T_VS, W / 2, 880, 40)
        paste(fr, text_img("RED 주식 부자", 50, fill=WHITE, glow=STK), 270, 470, 1, clamp01((l2 - 0.2) / 0.2))
        paste(fr, text_img("BLUE 부동산 부자", 50, fill=WHITE, glow=APT), 810, 470, 1, clamp01((l2 - 0.35) / 0.2))

def hourglass(fr, t, cx, cy, a, sc=1.0):
    lay = Image.new("RGBA", (W, H), (0, 0, 0, 0)); d = ImageDraw.Draw(lay)
    w, h = 300 * sc, 520 * sc
    d.rectangle((cx - w / 2 - 20, cy - h / 2 - 24, cx + w / 2 + 20, cy - h / 2), fill=(150, 110, 40, int(255 * a)))
    d.rectangle((cx - w / 2 - 20, cy + h / 2, cx + w / 2 + 20, cy + h / 2 + 24), fill=(150, 110, 40, int(255 * a)))
    glass = [(cx - w / 2, cy - h / 2), (cx + w / 2, cy - h / 2), (cx + 28, cy), (cx + w / 2, cy + h / 2), (cx - w / 2, cy + h / 2), (cx - 28, cy)]
    d.polygon(glass, fill=(190, 220, 255, int(60 * a)), outline=(220, 235, 255, int(230 * a)))
    d.line(glass + [glass[0]], fill=(220, 235, 255, int(230 * a)), width=6)
    p = (t * 0.25) % 1
    d.polygon([(cx - w / 2 * (1 - p) + 10, cy - h / 2 * (1 - p) + 10), (cx + w / 2 * (1 - p) - 10, cy - h / 2 * (1 - p) + 10), (cx, cy - 4)], fill=(240, 200, 110, int(230 * a)))
    d.polygon([(cx - w / 2 + 10, cy + h / 2 - 8), (cx + w / 2 - 10, cy + h / 2 - 8), (cx, cy + h / 2 - 8 - h * 0.45 * p)], fill=(240, 200, 110, int(230 * a)))
    d.line((cx, cy, cx, cy + h / 2 - 10), fill=(240, 200, 110, int(200 * a)), width=4)
    fr.alpha_composite(lay)

def sc1(fr, t):
    lt = t - S[1][0]; dk = dur(1)
    sp = punch_val(t, R1_HITS); sh = since(t, R1_HITS)
    trap = clamp01((lt - 0.3) / 0.3)
    duel(fr, t, "happy" if sh < 2 and sh > 0.5 else "angry", "hurt" if sh < 0.8 else "angry", sp=sp, arot=(-7 if sh < 0.25 else 0), ax=(30 if sh < 0.25 else 0))
    hourglass(fr, t, WX, CY + 60, trap * 0.9, 1.0)
    paste(fr, text_img("매수자 대기 중...", 44, fill=(255, 220, 140), stroke=3, stroke_fill=INK), WX, 640, 1, trap)
    for x in R1_HITS:
        impact(fr, t, x, WX - 140, CY - 20, (255, 225, 60))
        shockwave(fr, t, x, WX - 140, CY, (120, 255, 160), 500)
        sparks(fr, t, x, WX - 140, CY - 20, 18, (120, 255, 160))
    # stock -> cash burst at the first punch
    if t >= R1_HITS[0] - 0.1:
        l2 = t - (R1_HITS[0] - 0.1)
        for i in range(10):
            ang = -math.pi / 2 + (i - 4.5) * 0.28
            r = 420 * ease_out(clamp01(l2 / 0.9))
            paste(fr, bill_img(), JX + 120 + math.cos(ang) * r, CY - 120 + math.sin(ang) * r + 500 * max(0, l2 - 0.6) ** 2, 1, clamp01(1.6 - l2), rot=int(l2 * 400 + i * 40) % 360)
        paste(fr, text_img("주식 → 현금!", 66, fill=(120, 255, 160), stroke=5, stroke_fill=INK), JX, 640, pop(t, R1_HITS[0]), clamp01(2.2 - l2))
    if lt < dk * 0.55:
        paste(fr, text_img("2영업일 뒤 입금", 40, fill=WHITE, stroke=3, stroke_fill=INK), JX, 720, 1, clamp01((lt - 0.4) / 0.2) * (1 if t < R1_HITS[0] else 0))
    result_banner(fr, t, R1_HITS[-1] + 0.3, "유동성 — 주식 승리", STK)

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

def notice(fr, x, y, title, body, col, a, rot=0):
    w, h = 340, 150
    im = Image.new("RGBA", (w, h), (0, 0, 0, 0)); d = ImageDraw.Draw(im)
    d.rounded_rectangle((0, 0, w - 1, h - 1), 20, fill=(248, 248, 252), outline=col, width=6)
    d.rectangle((0, 0, w, 46), fill=col); d.rounded_rectangle((0, 0, w - 1, 46), 20, fill=col)
    d.text((w / 2, 24), title, font=font(28), fill=WHITE, anchor="mm")
    d.text((w / 2, 98), body, font=font(34), fill=INK, anchor="mm")
    paste(fr, im, x, y, 1, a, rot)

def sc2(fr, t):
    lt = t - S[2][0]; dk = dur(2)
    ap = punch_val(t, R2_HITS); sh = since(t, R2_HITS)
    slow = 0.35 if lt > 0.6 else 1.0
    shield_a = clamp01((lt - 0.15) / 0.25)
    duel(fr, t, "hurt" if (sh < 0.8 or 0.9 < lt < dk * 0.7) else "angry", "happy" if sh > 0.6 and sh < 9 else "angry", ap=ap, srot=(7 if sh < 0.25 else 0), sx=(-30 if sh < 0.25 else 0))
    if shield_a > 0 and t < R2_HITS[0] - 0.05:
        g = 1 + 0.04 * math.sin(t * 8)
        lay = Image.new("RGBA", (W, H), (0, 0, 0, 0)); ImageDraw.Draw(lay).ellipse((WX - 260, CY - 300, WX + 160, CY + 220), fill=(255, 210, 90, int(70 * shield_a)))
        fr.alpha_composite(lay.filter(ImageFilter.GaussianBlur(30)))
        paste(fr, shield_img(300), WX - 130, CY - 20, ease_back(shield_a) * g, shield_a)
    # notices flying to the stock fighter
    for i, (ttl, body, t0) in enumerate((("월세 고지서", "월세 인상 통보", 0.5), ("임대차 알림", "계약 만료 D-30", 1.1))):
        if lt < t0: continue
        p = ease_out(clamp01((lt - t0) / 0.5))
        x = -200 + (JX - 40 + i * 60 + 200) * p; y = 560 + i * 170 - 60 * p
        notice(fr, x, y, ttl, body, (200, 40, 50), clamp01((lt - t0) / 0.15) * (1 if t < R2_HITS[0] + 0.6 else clamp01(1 - (t - R2_HITS[0] - 0.6) / 0.3)), rot=(8 - 16 * i) * (1 - p) + (4 - 8 * i))
    if 1.2 < lt < dk * 0.7:
        paste(fr, text_img("느려짐...", 46, fill=(200, 200, 220), stroke=3, stroke_fill=INK), JX, 1360, 1, 1)
    for x in R2_HITS:
        impact(fr, t, x, JX + 140, CY - 20, (150, 200, 255))
        shockwave(fr, t, x, JX + 140, CY, (150, 200, 255), 600)
    dmg(fr, t, R2_HITS[0] + 0.03, "카운터!", JX + 40, 760, (170, 210, 255), 76, rise=30)
    result_banner(fr, t, R2_HITS[-1] + 0.3, "주거 안정성 — 부동산 승리", APT)

def sc3(fr, t):
    lt = t - S[3][0]
    p = ease_out(clamp01((t - T_GROW0) / (T_GROW1 - T_GROW0)))
    # aura
    for x, col in ((JX, STK), (WX, APT)):
        lay = Image.new("RGBA", (W, H), (0, 0, 0, 0)); r = 260 + 20 * math.sin(t * 10)
        ImageDraw.Draw(lay).ellipse((x - r, CY - r - 60, x + r, CY + r - 60), fill=col + (int(110 * clamp01(lt / 0.3)),))
        fr.alpha_composite(lay.filter(ImageFilter.GaussianBlur(40)))
    # red chart rising behind stock
    lay = Image.new("RGBA", (W, H), (0, 0, 0, 0)); d = ImageDraw.Draw(lay)
    n = max(2, int(p * 40))
    pts = [(40 + i * 12, 1250 - (1.08 ** (i / 4) - 1) * 520 - 30 * math.sin(i * 0.9)) for i in range(n)]
    d.line(pts, fill=(255, 80, 80, 255), width=14, joint="curve")
    fr.alpha_composite(lay.filter(ImageFilter.GaussianBlur(8))); fr.alpha_composite(lay)
    # blue apartments rising behind apt
    for i, (dx, hh) in enumerate(((-210, 330), (-80, 450), (60, 380), (190, 300))):
        hgt = hh * clamp01(p * 1.4 - i * 0.12)
        if hgt < 5: continue
        x0 = WX + dx - 55; y1 = 1300
        lay = Image.new("RGBA", (W, H), (0, 0, 0, 0)); d = ImageDraw.Draw(lay)
        d.rectangle((x0, y1 - hgt, x0 + 110, y1), fill=(40, 80, 170, 220), outline=(150, 200, 255, 255), width=3)
        for r_ in range(int(hgt // 46)):
            for c_ in range(3):
                d.rectangle((x0 + 12 + c_ * 32, y1 - hgt + 14 + r_ * 46, x0 + 30 + c_ * 32, y1 - hgt + 36 + r_ * 46), fill=(255, 215, 120, 230))
        fr.alpha_composite(lay)
    sp = punch_curve(t, T_SUPER) * 1.0
    sh = t - T_SUPER
    duel(fr, t, "angry" if sh < 0 else "happy", "hurt" if 0 <= sh < 1.0 else "angry", sp=sp, arot=(-9 if 0 <= sh < 0.3 else 0), items=False)
    if sh < 0.15:
        paste(fr, shield_img(260), WX - 130, CY - 20, 1, clamp01(lt / 0.3))
    elif sh < 0.8:
        paste(fr, shield_img(260, 1.0), WX - 130 + 200 * sh, CY - 20 + 300 * sh * sh, 1, clamp01(1 - sh / 0.8), rot=int(sh * 300))
    if -0.4 < sh < 0.35:
        lay = Image.new("RGBA", (W, H), (0, 0, 0, 0)); d = ImageDraw.Draw(lay)
        q = clamp01((sh + 0.4) / 0.4)
        d.rectangle((JX + 120, CY - 70, JX + 120 + 560 * q, CY + 50), fill=(255, 90, 70, 200))
        fr.alpha_composite(lay.filter(ImageFilter.GaussianBlur(12))); fr.alpha_composite(lay)
    impact(fr, t, T_SUPER, WX - 120, CY - 20, (255, 120, 60))
    shockwave(fr, t, T_SUPER, WX - 120, CY, (255, 170, 60), 900); sparks(fr, t, T_SUPER, WX - 120, CY, 50)
    dmg(fr, t, T_SUPER + 0.05, "필살기!", W / 2, 760, (255, 140, 80), 96, rise=30)
    # counters
    yrs = 10 * p
    rrect(fr, (40, 300, 1040, 470), 26, (6, 10, 24, 230), GD + (255,), 3)
    for side, v, nm, col in ((0, 10 * 1.08 ** yrs, "주식 (연 8% 가정)", STK), (1, 10 * 1.04 ** yrs, "아파트 (연 4% 가정)", APT)):
        cx = 290 if side == 0 else 790
        paste(fr, text_img(nm, 34, fill=WHITE, glow=col, shadow=False), cx, 340, 1, 1)
        paste(fr, text_img(f"{v:.2f}억", 70, fill="gold" if side == 0 else (200, 225, 255), stroke=3, stroke_fill=INK), cx, 415, 1, 1)
    paste(fr, text_img(f"{yrs:.0f}년 후", 40, fill=GOLD[0], shadow=False), W / 2, 410, 1, 1)
    if p >= 1:
        badge(fr, "차이 약 6억 8천만 원", W / 2, 540, 50, (120, 80, 10), WHITE, clamp01((t - T_GROW1) / 0.2))
    if t > T_SUPER + 0.6: result_banner(fr, t, T_SUPER + 0.6, "자산 증식(가정) — 주식 승리", STK, y0=590)
    note(fr, "※ 가상 복리 시뮬레이션 · 실제 수익률 아님 · 세금·주거비·보유 비용 제외", 1, y=1820, sz=28)

def sc4(fr, t):
    lt = t - S[4][0]; dk = dur(4)
    dark = clamp01((t - T_DARK) / 0.15)
    t1 = S[4][0] + dk * 0.2; t2 = S[4][0] + dk * 0.5
    duel(fr, t, "hurt" if t > t1 else "angry", "hurt" if t > t2 else "angry", sx=12 * math.sin(t * 9) if t > t1 else 0,
         ax=10 * math.sin(t * 8) if t > t2 else 0, srot=6 * math.sin(t * 5) if t > t1 else 0, items=False)
    fr.alpha_composite(Image.new("RGBA", (W, H), (0, 0, 0, int(150 * dark))))
    fl = 0.5 + 0.5 * math.sin(t * 14)
    fr.alpha_composite(Image.new("RGBA", (W, H), (220, 0, 0, int(60 * fl * dark))))
    if lt < 0.9 and t >= T_DARK:
        paste(fr, text_img("⚠ WARNING", 110, fill=(255, 60, 60), stroke=6, stroke_fill=INK, glow=(255, 0, 0)), W / 2, 600, pop(t, T_DARK + 0.05, 0.2), 1)
    # crash chart behind stock
    if t > t1 - 0.4:
        q = ease_out(clamp01((t - (t1 - 0.4)) / 0.6))
        lay = Image.new("RGBA", (W, H), (0, 0, 0, 0)); d = ImageDraw.Draw(lay)
        pts = [(60, 560), (160, 520), (230, 590), (300, 600 + 320 * q), (380, 650 + 420 * q)]
        d.line(pts, fill=(255, 50, 50, 255), width=14, joint="curve")
        d.polygon([(380, 650 + 420 * q + 50), (345, 650 + 420 * q - 10), (420, 650 + 420 * q - 5)], fill=(255, 50, 50, 255))
        fr.alpha_composite(lay)
        badge(fr, "주식 폭락 (예: 2008년 코스피 약 -41%)", JX + 80, 470, 36, (150, 20, 30), WHITE, clamp01((t - t1) / 0.2))
    if t > t2 - 0.3:
        for i, tx in enumerate(("집값 하락", "보유세", "수선비", "현금 부족")):
            t0 = t2 - 0.3 + i * 0.3
            if t < t0: continue
            q = clamp01((t - t0) / 0.45)
            y = 560 + i * 120 * q + 200 * q * q
            paste(fr, text_img(tx, 46, fill=WHITE, stroke=5, stroke_fill=(20, 50, 140), glow=APT), WX + (i % 2) * 60 - 30, y, 1, clamp01(1.6 - (t - t0)))
        badge(fr, "부동산 하락 (예: 2022년 서울 아파트 약 -22%)", W / 2, 1410, 34, (20, 50, 140), WHITE, clamp01((t - t2) / 0.2))
    note(fr, "※ 과거 하락 사례 · 출처는 캡션", 1, y=1820, sz=28)

def sc5(fr, t):
    lt = t - S[5][0]
    # slow-motion final punch
    q = clamp01(lt / 0.5)
    slowp = ease_out(q) * 0.75 if t < T_CLASH else 0.75 + 0.02 * math.sin(t * 3)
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
        badge(fr, "SLOW MOTION", W / 2, 520, 34, (40, 40, 60), WHITE, clamp01(l2 / 0.2)) if False else None
    else:
        badge(fr, "▶ SLOW MOTION", W / 2, 520, 34, (40, 40, 60), WHITE, 1)

def sc_end(fr, t):
    lt = t - T_END
    fr.alpha_composite(Image.new("RGBA", (W, H), (0, 0, 0, int(200 * clamp01(lt / 0.3)))))
    m = Image.new("L", (W, H), 0); ImageDraw.Draw(m).polygon([(0, 260), (W / 2 + 60, 260), (W / 2 - 60, 1660), (0, 1660)], fill=110)
    g = Image.new("RGBA", (W, H), STK + (0,)); g.putalpha(m); fr.alpha_composite(g)
    m = Image.new("L", (W, H), 0); ImageDraw.Draw(m).polygon([(W / 2 + 60, 260), (W, 260), (W, 1660), (W / 2 - 60, 1660)], fill=110)
    g = Image.new("RGBA", (W, H), APT + (0,)); g.putalpha(m); fr.alpha_composite(g)
    paste(fr, text_img("주식 10억 무주택", 76, fill=WHITE, stroke=5, stroke_fill=INK, glow=STK), W / 2, 420, pop(lt, 0.05), 1)
    paste(fr, text_img("VS", 130, fill="gold", stroke=7, stroke_fill=INK, glow=(255, 160, 30)), W / 2, 560, pop(lt, 0.25), 1)
    paste(fr, text_img("아파트 10억 현금 0원", 76, fill=WHITE, stroke=5, stroke_fill=INK, glow=APT), W / 2, 700, pop(lt, 0.45), 1)
    paste(fr, text_img("당신의 선택은?", 96, fill="gold", stroke=5, stroke_fill=INK), W / 2, 880, pop(lt, 0.8), 1)
    for side in (0, 1):
        if lt < 1.1 + side * 0.2: continue
        cx = 280 if side == 0 else 800; col = STK if side == 0 else APT
        star_burst(fr, cx, 1080, 100, col, 1, n=10, rot=t * (1 if side else -1), outline=WHITE)
        paste(fr, text_img("1번" if side == 0 else "2번", 80, fill=WHITE, stroke=6, stroke_fill=INK), cx, 1075, pop(lt, 1.1 + side * 0.2), 1)
        paste(fr, text_img("주식" if side == 0 else "부동산", 66, fill=WHITE, glow=col), cx, 1230, 1, clamp01((lt - 1.3 - side * 0.2) / 0.2))
    if lt > 1.8:
        pul = 1 + 0.05 * math.sin(t * 9)
        rrect(fr, (150, 1390 - 58 * pul, 930, 1390 + 58 * pul), 58, (250, 200, 40, 255), INK + (255,), 4)
        paste(fr, text_img("댓글로 베팅하세요!", 58, fill=INK, shadow=False), W / 2, 1390, pul, 1)
    note(fr, "※ 두 선수 모두 부채 0원 가정 · 수익률은 가상 시뮬레이션이며 미래를 보장하지 않습니다", 1, y=1560, sz=28)

SCENES = [sc0, sc1, sc2, sc3, sc4, sc5]
ROUNDS = {1: (1, "유동성"), 2: (2, "주거 안정성"), 3: (3, "자산 증식")}

def render(fi):
    random.seed(fi)
    t = fi / FPS
    k = max(i for i in range(NL) if BND[i] <= t)
    fr = RING.copy()
    dark = k == 4 and t >= T_DARK
    spot_sweep(fr, t, 0.3 if dark else 1.0)
    crowd_flash(fr, t, 0.2 if dark else (1.6 if k in (0, 5) or t >= T_END else 1.0))
    if t >= T_END:
        sc5(fr, T_END - 0.01) if False else duel(fr, T_CLASH, "angry", "angry", sp=0.75, ap=0.75, sx=80, ax=-80, items=False)
        sc_end(fr, t)
    elif k in PRE and t < S[k][0]:
        if k == 4: sc4(fr, t)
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
    for te in R1_HITS + R2_HITS + [T_SUPER, T_VS, T_CLASH]:
        if 0 <= t - te < 0.2: pz = max(pz, 0.06 * (1 - (t - te) / 0.2))
    if fl > 0: fr.alpha_composite(Image.new("RGBA", (W, H), (255, 236, 200, int(140 * fl))))
    seg0 = max([c for c in CUTS if c <= t] + [0])
    z = 1.0 + pz + 0.035 * clamp01((t - seg0) / 3.0)
    if k == 5 and T_CLASH > t: z += 0.08 * ease_out(clamp01((t - S[5][0]) / 0.5))   # slow push-in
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
    i0, i1 = int(T_DARK * SR), int((S[4][1]) * SR); bgm[i0:i1] *= 0.25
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
    for k in (1, 2, 3): add(sfx, bell, BND[k] + 0.05, 0.5)
    for te in R1_HITS + R2_HITS: add(sfx, punch, te, 0.95)
    for j in range(8): add(sfx, coin, R1_HITS[0] + j * 0.07, 0.25)
    add(sfx, crowd, R1_HITS[-1] + 0.2, 0.4); add(sfx, crowd, R2_HITS[-1] + 0.2, 0.4)
    for j, t0 in enumerate((0.5, 1.1)): add(sfx, paper, S[2][0] + t0, 0.5)
    add(sfx, boom, S[2][0] + 0.15, 0.35)
    j = 0
    while T_GROW0 + j * 0.2 < T_GROW1:
        add(sfx, coin, T_GROW0 + j * 0.2, 0.2); j += 1
    add(sfx, riser, T_SUPER - 1.2, 0.35); add(sfx, boom, T_SUPER, 0.9); add(sfx, punch, T_SUPER, 1.0); add(sfx, crowd, T_SUPER + 0.1, 0.55)
    add(sfx, boom, T_DARK, 0.6); add(sfx, alarm, T_DARK + 0.05, 0.3)
    add(sfx, punch, S[4][0] + dur(4) * 0.2, 0.6); add(sfx, punch, S[4][0] + dur(4) * 0.5, 0.6)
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
