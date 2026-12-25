s = open('render48.py').read()
def rep(a, b, cnt=None):
    global s
    assert a in s, a[:90]; s = s.replace(a, b)
def block(start, end, new):
    global s
    a = s.index(start); b = s.index(end, a); s = s[:a] + new + s[b:]
rep('TAG = "48"', 'TAG = "49"')
rep('PRE = {1: 0.55, 2: 0.55, 3: 0.55, 4: 0.55, 5: 0.3}', 'PRE = {1: 0.55, 2: 0.55, 3: 0.55, 4: 0.3}')
rep('POST = {0: 0.3, 1: 0.35, 2: 0.35, 3: 0.4, 4: 0.8, 5: 0.3, 6: 0.0}', 'POST = {0: 0.3, 1: 0.35, 2: 0.35, 3: 0.8, 4: 0.3, 5: 0.0}')
block('T_VS = S[0][0]', '# ---------- ring ----------', '''T_VS = S[0][0] + dur(0) * 0.55
R1_HITS = [S[1][0] + dur(1) * f for f in (0.55, 0.72, 0.88)]
R2_HITS = [S[2][0] + dur(2) * f for f in (0.62, 0.84)]
T_SUPER = -99
T_GROW0, T_GROW1 = S[3][0] + 0.05, S[3][0] + dur(3) * 0.9
T_DARK = BND[4] + 0.02
T_CROSS = S[4][0] + dur(4) * 0.35
T_CLASH = S[5][0] + 0.5
SCORE_T = [(R1_HITS[-1] + 0.4, "1 : 0"), (R2_HITS[-1] + 0.4, "1 : 1"), (T_GROW1 + 0.3, "2 : 1")]
CUTS = sorted(BND[1:NL] + [S[k][0] for k in PRE] + [T_VS, S[1][0] + dur(1) * 0.5, S[2][0] + dur(2) * 0.55, T_CROSS, T_END])

''')
# ---- christmas characters ----
block('    if kind == "gift":\n        # gold spoon on head', '    face(d, R, cx, ey, kind, mood, s)', '''    if kind == "gift":
        # chest: empty wallet "0원"
        d.rounded_rectangle(R(cx - 95, 405, cx + 95, 505), 14 * s, fill=(120, 70, 40), outline=INK, width=5 * s)
        d.rounded_rectangle(R(cx - 95, 405, cx + 95, 440), 14 * s, fill=(150, 90, 50), outline=INK, width=4 * s)
        d.text((cx * s, 475 * s), "통장 0원", font=font(30 * s), fill=(255, 235, 200), anchor="mm")
        ey, plate = 265, "연봉 1억"
    else:
        # chest: piggy bank with 3억
        d.ellipse(R(cx - 100, 395, cx + 100, 515), fill=(255, 170, 190), outline=INK, width=5 * s)
        d.ellipse(R(cx + 70, 430, cx + 120, 480), fill=(255, 150, 175), outline=INK, width=4 * s)
        d.rectangle(R(cx - 30, 398, cx + 30, 408), fill=INK)
        d.text((cx * s, 460 * s), "3억", font=font(40 * s), fill=(120, 30, 60), anchor="mm")
        ey, plate = 265, "연봉 4천"
    # christmas scarf (red/green stripes) under the plate
    for i in range(10):
        x0 = cx - 160 + i * 32
        d.rectangle(R(x0, 384, x0 + 32, 398), fill=(200, 30, 40) if i % 2 == 0 else (30, 140, 70))
    d.rectangle(R(cx - 160, 384, cx + 160, 398), outline=INK, width=3 * s)
    if kind == "gift":   # Santa hat
        d.polygon(R(cx - 140, 175, cx + 140, 175, cx + 60, 60, cx + 175, 95), fill=(220, 30, 40), outline=INK)
        d.ellipse(R(cx + 150, 70, cx + 205, 125), fill=WHITE, outline=INK, width=4 * s)
        d.rounded_rectangle(R(cx - 160, 150, cx + 160, 200), 24 * s, fill=WHITE, outline=INK, width=5 * s)
    else:                # reindeer antlers headband + bell
        for sg in (-1, 1):
            bx = cx + sg * 85
            d.line(R(bx, 165, bx + sg * 20, 60), fill=(130, 80, 40), width=14 * s)
            d.line(R(bx + sg * 8, 120, bx + sg * 60, 95), fill=(130, 80, 40), width=12 * s)
            d.line(R(bx + sg * 15, 85, bx + sg * 55, 45), fill=(130, 80, 40), width=11 * s)
        d.arc(R(cx - 120, 140, cx + 120, 240), 190, 350, fill=(200, 30, 40), width=12 * s)
        d.ellipse(R(cx - 20, 510, cx + 20, 548), fill=(255, 210, 60), outline=INK, width=4 * s)
''')
rep('em = ("🎁", "💰", "🥄", "🎁", "💰")[i] if kind in ("gift", "stock") else ("💼", "💵", "🏢", "💵", "💼")[i]',
    'em = ("💸", "🎅", "💳", "💸", "🎄")[i] if kind in ("gift", "stock") else ("🐷", "🎁", "💰", "⛄", "🎁")[i]')
block('def hp_at(t):', 'def score_at', '''def hp_at(t):
    s_, a_ = 100.0, 100.0          # s_ = 연봉 1억 (red), a_ = 저축왕 (blue)
    for x in R1_HITS: a_ -= 10 * ease_out((t - x) / 0.3)
    for x in R2_HITS: s_ -= 14 * ease_out((t - x) / 0.3)
    a_ -= 12 * ease_out((t - (T_GROW1 - 0.2)) / 0.4)
    s_ -= 6 * ease_out((t - T_CROSS) / 0.4)
    return s_, a_

''')
rep('((0, sv, "RED · 부모님 5억", STK), (1, av, "BLUE · 대기업", APT))', '((0, sv, "RED · 연봉 1억", STK), (1, av, "BLUE · 모은 돈 3억", APT))')
# ---- christmas overlays ----
rep('RING = build_ring()', '''RING = build_ring()
SNOW = [(random.uniform(0, W), random.uniform(0, H), random.uniform(2, 6), random.uniform(60, 160), random.uniform(0, 6)) for _ in range(140)]
BULBS = [(x, y + 8 * math.sin(x / 70), i) for y in (1170, 1300) for i, x in enumerate(range(40, W, 62))]
def xmas(fr, t, dim=1.0):
    lay = Image.new("RGBA", (W, H), (0, 0, 0, 0)); d = ImageDraw.Draw(lay)
    cols = ((255, 60, 60), (60, 220, 100), (255, 210, 60), (90, 160, 255))
    for x, y, i in BULBS:
        on = (int(t * 3) + i) % 3 != 0
        c = cols[i % 4]
        d.ellipse((x - 9, y - 6, x + 9, y + 14), fill=c + (int((255 if on else 90) * dim),))
    glow = lay.filter(ImageFilter.GaussianBlur(8)); fr.alpha_composite(glow); fr.alpha_composite(lay)
    lay = Image.new("RGBA", (W, H), (0, 0, 0, 0)); d = ImageDraw.Draw(lay)
    for x, y, r, sp, ph in SNOW:
        yy = (y + t * sp) % H; xx = x + 25 * math.sin(t * 0.8 + ph)
        d.ellipse((xx - r, yy - r, xx + r, yy + r), fill=(255, 255, 255, int(200 * dim)))
    fr.alpha_composite(lay)''')
rep('    hud(fr, t)\n    if t < T_END: subtitle(fr, t)', '''    xmas(fr, t, 0.5 if dark else 1.0)
    paste(fr, emoji("🎄", 120), 70, 1060, 1, 1); paste(fr, emoji("🎄", 120), W - 70, 1060, 1, 1)
    hud(fr, t)
    if t < T_END: subtitle(fr, t)''')
# ---- scenes ----
block('# ---------- scenes ----------\ndef sc0', 'def sc_end(fr, t):', '''# ---------- scenes ----------
def sc0(fr, t):
    lt = t - S[0][0]; dk = dur(0)
    if lt < 1.0:
        for x, col in ((90, STK), (W - 90, APT)):
            flames(fr, t, x, 1350, col, clamp01(1 - (lt - 0.6) / 0.4) if lt > 0.6 else 1)
    th = 2 * math.pi * ease_out(clamp01((lt - 0.3) / (dk * 0.5)))
    e = ease_out(clamp01(lt / 0.5))
    for kind in (("job", "gift") if math.cos(th) > 0 else ("gift", "job")):
        ang = th + (0 if kind == "gift" else math.pi)
        x = W / 2 - math.cos(ang) * 250 * e - (1 - e) * 700 * (1 if kind == "gift" else -1)
        depth = 0.86 + 0.1 * math.sin(ang)
        col = STK if kind == "gift" else APT
        robe(fr, x, CY + 40, col, depth * 0.95, 1, "고연봉" if kind == "gift" else "저축왕")
        fighter(fr, x, CY + 10 * math.sin(t * 5), kind, "angry", 1 if kind == "gift" else -1, 0, depth * 0.95)
    badge(fr, "🎄 크리스마스 특집", W / 2, 300, 44, (30, 120, 60), WHITE, clamp01((lt - 0.1) / 0.2)) if False else None
    rrect(fr, (W / 2 - 300, 262, W / 2 + 300, 340), 39, (25, 110, 55, int(240 * clamp01(lt / 0.2))), WHITE + (int(255 * clamp01(lt / 0.2)),), 3)
    paste(fr, emoji("🎄", 46), W / 2 - 240, 301, 1, clamp01(lt / 0.2)); paste(fr, emoji("🎅", 46), W / 2 + 240, 301, 1, clamp01(lt / 0.2))
    paste(fr, text_img("크리스마스 특집 · 30세", 44, fill=WHITE, shadow=False), W / 2, 301, 1, clamp01(lt / 0.2))
    if t >= T_VS:
        l2 = t - T_VS
        star_burst(fr, W / 2, 880, 210 * ease_back(l2 / 0.3), (255, 190, 40), 1, n=14, rot=l2, outline=WHITE)
        paste(fr, text_img("VS", 230, fill="gold", stroke=10, stroke_fill=INK, glow=(255, 160, 30)), W / 2, 870, pop(t, T_VS, 0.3), 1)
        sparks(fr, t, T_VS, W / 2, 880, 40)
        paste(fr, text_img("연봉 1억 · 통장 0원", 44, fill=WHITE, glow=STK), 270, 470, 1, clamp01((l2 - 0.2) / 0.2))
        paste(fr, text_img("연봉 4천 · 통장 3억", 44, fill=WHITE, glow=APT), 810, 470, 1, clamp01((l2 - 0.35) / 0.2))

def gold_stack(fr, cx, base_y, n, a=1.0):
    for i in range(n):
        y = base_y - i * 34; x = cx + (i % 2) * 14 - 7
        rrect(fr, (x - 70, y - 30, x + 70, y), 6, (240, 190, 60, int(255 * a)), (120, 80, 10, int(255 * a)), 3)
        rrect(fr, (x - 60, y - 27, x + 60, y - 20), 3, (255, 240, 170, int(180 * a)))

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

def sc1(fr, t):
    lt = t - S[1][0]
    sp = punch_val(t, R1_HITS); sh = since(t, R1_HITS)
    if lt > 0.1:
        for i in range(10):
            ph = ((lt - 0.1) * 0.9 + i / 10) % 1
            paste(fr, bill_img(), JX - 200 + (i * 41) % 400, 560 + ph * 700, 1, 0.9 * (1 - ph), rot=int(ph * 360 + i * 30) % 360)
    duel(fr, t, "happy" if 0.5 < sh < 3 else "angry", "hurt" if sh < 0.8 else "angry", sp=sp, arot=(-7 if sh < 0.25 else 0), ax=(30 if sh < 0.25 else 0))
    money_panel(fr, lt, "1억", "4천", sub=("연봉", "연봉"))
    for x in R1_HITS:
        impact(fr, t, x, WX - 140, CY - 20, (255, 225, 60))
        shockwave(fr, t, x, WX - 140, CY, (255, 215, 90), 500)
        sparks(fr, t, x, WX - 140, CY - 20, 18)
    dmg(fr, t, R1_HITS[0] + 0.03, "연봉 펀치!", WX - 20, 760, (255, 215, 90), 70, rise=30)
    result_banner(fr, t, R1_HITS[-1] + 0.3, "연봉 — 연봉 1억 승리", STK, y0=640)

def sc2(fr, t):
    lt = t - S[2][0]
    ap = punch_val(t, R2_HITS); sh = since(t, R2_HITS)
    gold_stack(fr, W - 110, 1320, int(clamp01(lt / 0.8) * 7), 1)
    duel(fr, t, "hurt" if sh < 0.8 else "angry", "happy" if 0.6 < sh < 9 else "angry", ap=ap, srot=(7 if sh < 0.25 else 0), sx=(-30 if sh < 0.25 else 0))
    money_panel(fr, lt, "0원", "3억", sub=("모은 돈", "모은 돈"))
    for x in R2_HITS:
        impact(fr, t, x, JX + 140, CY - 20, (150, 200, 255))
        shockwave(fr, t, x, JX + 140, CY, (150, 200, 255), 600)
    dmg(fr, t, R2_HITS[0] + 0.03, "3억 펀치!", JX + 40, 760, (170, 210, 255), 70, rise=30)
    result_banner(fr, t, R2_HITS[-1] + 0.3, "현재 자산 — 저축왕 승리", APT, y0=640)

CH = (130, 470, 1010, 1240)
def fv(n, p0, sv): g = 1.05 ** n; return p0 * g + sv * (g - 1) / 0.05

def draw_chart(fr, yrs, mark=None):
    x0, y0, x1, y1 = CH
    rrect(fr, (x0 - 90, y0 - 170, x1 + 50, y1 + 100), 30, (6, 10, 24, 235), GD + (255,), 3)
    def X(n): return x0 + n / 30 * (x1 - x0)
    def Y(v): return y1 - v / 28 * (y1 - y0)
    lay = Image.new("RGBA", (W, H), (0, 0, 0, 0)); d = ImageDraw.Draw(lay)
    for v in (10, 20): d.line((x0, Y(v), x1, Y(v)), fill=(80, 90, 120, 120), width=2)
    for n in (10, 20, 30): d.line((X(n), y0, X(n), y1), fill=(120, 110, 80, 90), width=2)
    fr.alpha_composite(lay)
    for v in (10, 20): paste(fr, text_img(f"{v}억", 28, fill=(150, 160, 190), shadow=False), x0 - 40, Y(v), 1, 1)
    for n, lab in ((0, "30세"), (10, "40세"), (20, "50세"), (30, "60세")): paste(fr, text_img(lab, 30, fill=(170, 180, 205), shadow=False), X(n), y1 + 40, 1, 1)
    for p0, sv, col in ((0, 0.4, STK), (3, 0.15, APT)):
        n = max(2, int(yrs * 4) + 1)
        pts = [(X(i / 4), Y(fv(i / 4, p0, sv))) for i in range(n)]
        lay = Image.new("RGBA", (W, H), (0, 0, 0, 0)); d = ImageDraw.Draw(lay)
        d.line(pts, fill=col + (255,), width=12, joint="curve")
        fr.alpha_composite(lay.filter(ImageFilter.GaussianBlur(10))); fr.alpha_composite(lay)
    for n, (a_, b_) in ((10, ("5.03억", "6.77억")), (20, ("13.23억", "12.92억")), (30, ("26.58억", "22.93억"))):
        if yrs + 0.01 < n: continue
        ra, rb = fv(n, 0, 0.4), fv(n, 3, 0.15)
        up = 1 if ra > rb else -1
        xx = X(n) - (60 if n == 30 else 0)
        badge(fr, a_, xx, Y(ra) - 45 * up, 32, (150, 25, 35), WHITE, 1)
        badge(fr, b_, xx, Y(rb) + 45 * up, 32, (25, 55, 140), WHITE, 1)
    paste(fr, text_img("연봉 1억", 34, fill=WHITE, glow=STK, shadow=False), 300, y0 - 125, 1, 1)
    paste(fr, text_img("연봉 4천 · 3억", 34, fill=WHITE, glow=APT, shadow=False), 790, y0 - 125, 1, 1)
    paste(fr, text_img(f"{fv(yrs, 0, 0.4):.2f}억", 62, fill="gold", stroke=3, stroke_fill=INK), 300, y0 - 60, 1, 1)
    paste(fr, text_img(f"{fv(yrs, 3, 0.15):.2f}억", 62, fill=(200, 225, 255), stroke=3, stroke_fill=INK), 790, y0 - 60, 1, 1)
    paste(fr, text_img(f"{30 + int(yrs)}세", 40, fill=GOLD[0], shadow=False), W / 2, y0 - 60, 1, 1)
    return X, Y

def sc3(fr, t):
    p = ease_out(clamp01((t - T_GROW0) / (T_GROW1 - T_GROW0)))
    draw_chart(fr, 30 * p)
    if t > T_GROW1 + 0.3: result_banner(fr, t, T_GROW1 + 0.3, "미래 자산 — 연봉 1억 승리", STK, y0=1410)
    note(fr, "※ 가상 조건 · 연봉·저축 고정 · 매년 말 저축 · 연 5% 복리 · 세금·수수료 제외", 1, y=1820, sz=27)

def sc4(fr, t):
    lt = t - S[4][0]
    dark = clamp01((t - T_DARK) / 0.15)
    X, Y = draw_chart(fr, 30)
    fr.alpha_composite(Image.new("RGBA", (W, H), (0, 0, 0, int(120 * dark))))
    fl = 0.5 + 0.5 * math.sin(t * 14)
    if t < T_CROSS:
        fr.alpha_composite(Image.new("RGBA", (W, H), (220, 0, 0, int(45 * fl * dark))))
        paste(fr, text_img("⚠ 잠깐!", 150, fill=(255, 70, 70), stroke=7, stroke_fill=INK, glow=(255, 0, 0)), W / 2, 820, pop(t, T_DARK + 0.05, 0.2), 1)
    else:
        l2 = t - T_CROSS
        n = 18.78; cx, cy = X(n), Y(fv(n, 0, 0.4))
        r = 40 + 30 * math.sin(t * 8)
        lay = Image.new("RGBA", (W, H), (0, 0, 0, 0)); d = ImageDraw.Draw(lay)
        d.ellipse((cx - r, cy - r, cx + r, cy + r), outline=GOLD[0] + (255,), width=8)
        fr.alpha_composite(lay)
        star_burst(fr, cx, cy, 34, (255, 210, 60), 1, n=8, rot=t * 2, outline=WHITE)
        paste(fr, text_img("약 19년 만에 역전!", 78, fill="gold", stroke=4, stroke_fill=INK, glow=(255, 160, 30)), W / 2, 700, pop(l2, 0.0), 1)
        paste(fr, text_img("49세쯤 크로스!", 60, fill=WHITE, stroke=4, stroke_fill=INK), W / 2, 800, pop(l2, 0.25), 1)
        badge(fr, "연봉·저축이 30년 내내 그대로일 때", W / 2, 1410, 40, (110, 60, 180), WHITE, clamp01((l2 - 0.5) / 0.2))
        sparks(fr, t, T_CROSS, cx, cy, 30)

def sc5(fr, t):
    lt = t - S[5][0]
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
        paste(fr, text_img("VS", 280, fill="gold", stroke=12, stroke_fill=INK, glow=(255, 160, 30)), W / 2, CY - 30, pop(t, T_CLASH + 0.05, 0.35), 1)
    else:
        badge(fr, "▶ SLOW MOTION", W / 2, 520, 34, (40, 40, 60), WHITE, 1)

''')
block('def sc_end(fr, t):', 'SCENES = [', '''def sc_end(fr, t):
    lt = t - T_END
    fr.alpha_composite(Image.new("RGBA", (W, H), (0, 0, 0, int(200 * clamp01(lt / 0.3)))))
    m = Image.new("L", (W, H), 0); ImageDraw.Draw(m).polygon([(0, 260), (W / 2 + 60, 260), (W / 2 - 60, 1660), (0, 1660)], fill=110)
    g = Image.new("RGBA", (W, H), STK + (0,)); g.putalpha(m); fr.alpha_composite(g)
    m = Image.new("L", (W, H), 0); ImageDraw.Draw(m).polygon([(W / 2 + 60, 260), (W, 260), (W, 1660), (W / 2 - 60, 1660)], fill=110)
    g = Image.new("RGBA", (W, H), APT + (0,)); g.putalpha(m); fr.alpha_composite(g)
    paste(fr, emoji("💍", 80), W / 2, 330, pop(lt, 0.0), 1)
    paste(fr, text_img("결혼 상대를 고른다면?", 78, fill=WHITE, stroke=5, stroke_fill=INK), W / 2, 440, pop(lt, 0.05), 1)
    paste(fr, text_img("연봉 1억 · 모은 돈 0원", 64, fill=WHITE, stroke=5, stroke_fill=INK, glow=STK), W / 2, 570, pop(lt, 0.2), 1)
    paste(fr, text_img("VS", 100, fill="gold", stroke=7, stroke_fill=INK, glow=(255, 160, 30)), W / 2, 680, pop(lt, 0.35), 1)
    paste(fr, text_img("연봉 4천 · 모은 돈 3억", 64, fill=WHITE, stroke=5, stroke_fill=INK, glow=APT), W / 2, 790, pop(lt, 0.5), 1)
    paste(fr, text_img("당신의 선택은?", 90, fill="gold", stroke=5, stroke_fill=INK), W / 2, 930, pop(lt, 0.8), 1)
    for side in (0, 1):
        if lt < 1.1 + side * 0.2: continue
        cx = 280 if side == 0 else 800; col = STK if side == 0 else APT
        star_burst(fr, cx, 1110, 100, col, 1, n=10, rot=t * (1 if side else -1), outline=WHITE)
        paste(fr, text_img("1번" if side == 0 else "2번", 80, fill=WHITE, stroke=6, stroke_fill=INK), cx, 1105, pop(lt, 1.1 + side * 0.2), 1)
        paste(fr, text_img("연봉 1억" if side == 0 else "모은 돈 3억", 56, fill=WHITE, glow=col), cx, 1260, 1, clamp01((lt - 1.3 - side * 0.2) / 0.2))
    if lt > 1.7:
        pul = 1 + 0.05 * math.sin(t * 9)
        rrect(fr, (150, 1410 - 58 * pul, 930, 1410 + 58 * pul), 58, (250, 200, 40, 255), INK + (255,), 4)
        paste(fr, text_img("댓글로 골라주세요!", 58, fill=INK, shadow=False), W / 2, 1410, pul, 1)
    paste(fr, text_img("Merry Christmas", 44, fill="gold", shadow=False), W / 2, 1520, 1, clamp01((lt - 0.5) / 0.3))
    note(fr, "※ 연봉·저축 고정 · 매년 말 저축 복리 · 수익률 5% 가정 · 세금·수수료 제외", 1, y=1600, sz=28)

''')
rep('SCENES = [sc0, sc1, sc2, sc3, sc4, sc5, sc6]', 'SCENES = [sc0, sc1, sc2, sc3, sc4, sc5]')
rep('ROUNDS = {1: (1, "출발 자산"), 2: (2, "연봉·저축 능력"), 3: (3, "복리 효과"), 4: (4, "미래 자산 대결")}', 'ROUNDS = {1: (1, "연봉 대결"), 2: (2, "현재 자산 대결"), 3: (3, "미래 자산 대결")}')
rep('dark = k == 5 and t >= T_DARK', 'dark = k == 4 and t >= T_DARK')
rep('(1.6 if k in (0, 6) or t >= T_END else 1.0)', '(1.6 if k in (0, 5) or t >= T_END else 1.0)')
rep('''        if k == 5: sc5(fr, t)
        else: duel(fr, t, "angry", "angry")''', '''        if k == 4: sc4(fr, t)
        elif k == 3: draw_chart(fr, 0)
        else: duel(fr, t, "angry", "angry")''')
rep('if k == 6 and T_CLASH > t: z += 0.08 * ease_out(clamp01((t - S[5][0]) / 0.5))', 'if k == 5 and T_CLASH > t: z += 0.08 * ease_out(clamp01((t - S[5][0]) / 0.5))')
rep('for te in R1_HITS + R2_HITS + [T_SUPER, T_VS, T_CLASH]:', 'for te in R1_HITS + R2_HITS + [T_VS, T_CLASH, T_CROSS]:')
rep('i0, i1 = int(T_DARK * SR), int((S[5][0] + dur(5) * 0.6) * SR); bgm[i0:i1] *= 0.3', 'i0, i1 = int(T_DARK * SR), int(T_CROSS * SR); bgm[i0:i1] *= 0.3')
block('    for k in (1, 2, 3, 4): add(sfx, bell, BND[k] + 0.05, 0.5)', '    mix = np.tanh', '''    for k in (1, 2, 3): add(sfx, bell, BND[k] + 0.05, 0.5)
    for te in R1_HITS + R2_HITS: add(sfx, punch, te, 0.95)
    for j in range(5): add(sfx, paper, S[1][0] + 0.2 + j * 0.3, 0.3)
    for j in range(6): add(sfx, coin, S[2][0] + 0.1 + j * 0.12, 0.25)
    add(sfx, crowd, R1_HITS[-1] + 0.2, 0.4); add(sfx, crowd, R2_HITS[-1] + 0.2, 0.4)
    j = 0
    while T_GROW0 + j * 0.2 < T_GROW1:
        add(sfx, coin, T_GROW0 + j * 0.2, 0.18); j += 1
    add(sfx, boom, T_GROW1, 0.5); add(sfx, crowd, T_GROW1 + 0.3, 0.4)
    add(sfx, boom, T_DARK, 0.6); add(sfx, alarm, T_DARK + 0.05, 0.3)
    add(sfx, riser, T_CROSS - 0.8, 0.3); add(sfx, boom, T_CROSS, 0.7); add(sfx, crowd, T_CROSS + 0.1, 0.5)
    add(sfx, riser, T_CLASH - 1.1, 0.3); add(sfx, boom, T_CLASH, 0.9)
    add(sfx, crowd, T_END, 0.55); add(sfx, bell, T_END + 0.1, 0.55); add(sfx, bell, T_END + 0.45, 0.5); add(sfx, crowd, T_END + 2.0, 0.5)
    # jingle bells over the end screen
    tj = np.arange(int(0.25 * SR)) / SR
    for j in range(16):
        f = (1319, 1319, 1319, 0, 1319, 1319, 1319, 0, 1319, 1568, 1047, 1175, 1319, 0, 0, 0)[j]
        if f: add(sfx, np.sin(2 * np.pi * f * tj) * np.exp(-tj * 9) * (0.6 + 0.4 * np.sin(2 * np.pi * 7 * tj)), T_END + 0.6 + j * 0.18, 0.25)
''')
for bad in ('부모님', '대기업', 'sc6'):
    assert bad not in s, (bad, [l for l in s.split('\n') if bad in l][:3])
open('render49.py', 'w').write(s)
