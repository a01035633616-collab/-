s = open('render48.py').read()
def rep(a, b):
    global s
    assert a in s, a[:90]; s = s.replace(a, b)
def block(start, end, new):
    global s
    a = s.index(start); b = s.index(end, a); s = s[:a] + new + s[b:]
rep('TAG = "48"', 'TAG = "50"')
rep('POST = {0: 0.3, 1: 0.35, 2: 0.35, 3: 0.4, 4: 0.8, 5: 0.3, 6: 0.0}', 'POST = {0: 0.3, 1: 0.4, 2: 0.4, 3: 0.6, 4: 0.6, 5: 0.5, 6: 0.0}')
rep('END = 3.3', 'END = 3.2')
block('T_VS = S[0][0]', '# ---------- ring ----------', '''T_VS = S[0][0] + dur(0) * 0.55
R1_HITS = [S[1][0] + dur(1) * f for f in (0.55, 0.72, 0.88)]     # blue (work) hits red
R2_HITS = [S[2][0] + dur(2) * f for f in (0.62, 0.82)]           # red (free) hits blue
T_SUPER = S[3][0] + dur(3) * 0.82                                # blue super
T_SUPER2 = S[4][0] + dur(4) * 0.8                                # red super
T_GROW0, T_GROW1 = S[3][0] + 0.1, S[3][0] + dur(3) * 0.75
T_HR0, T_HR1 = S[4][0] + 0.1, S[4][0] + dur(4) * 0.7
T_DARK = BND[5] + 0.02
T_CLASH = S[6][0] + 0.5
SCORE_T = [(R1_HITS[-1] + 0.4, "0 : 1"), (R2_HITS[-1] + 0.4, "1 : 1"), (T_SUPER + 0.5, "1 : 2"), (T_SUPER2 + 0.5, "2 : 2")]
CUTS = sorted(BND[1:NL] + [S[k][0] for k in PRE] + [T_VS, S[1][0] + dur(1) * 0.5, S[2][0] + dur(2) * 0.55, S[5][0] + dur(5) * 0.5, T_END])

''')
# character: red = 불로소득 (sunglasses, hawaiian shirt, lei), blue = 근로소득 (suit)
rep('kind = {"stock": "gift", "apt": "job"}.get(kind, kind)', 'kind = {"stock": "free", "apt": "job"}.get(kind, kind)')
rep('col = STK if kind == "gift" else APT\n    box', 'col = STK if kind == "free" else APT\n    box')
block('    if kind == "gift":\n        # gold spoon on head', '    else:\n        # hair tuft', '''    if kind == "free":
        # hawaiian shirt flowers
        for fx, fy in ((-110, 230), (95, 215), (-60, 470), (110, 470), (0, 520), (-120, 520), (40, 205)):
            for a_ in range(5):
                ang = a_ * 2 * math.pi / 5
                d.ellipse(R(cx + fx + 13 * math.cos(ang) - 9, fy + 13 * math.sin(ang) - 9, cx + fx + 13 * math.cos(ang) + 9, fy + 13 * math.sin(ang) + 9), fill=(255, 225, 120))
            d.ellipse(R(cx + fx - 7, fy - 7, cx + fx + 7, fy + 7), fill=(255, 140, 40))
        # straw hat
        d.ellipse(R(cx - 175, 140, cx + 175, 200), fill=(235, 200, 120), outline=INK, width=5 * s)
        d.chord(R(cx - 100, 70, cx + 100, 230), 180, 360, fill=(240, 210, 135), outline=INK, width=5 * s)
        d.rectangle(R(cx - 98, 135, cx + 98, 152), fill=(220, 50, 60))
        # flower lei
        for i in range(11):
            ang = math.pi * (0.1 + 0.8 * i / 10)
            lx, ly = cx + math.cos(ang) * 130, 400 + math.sin(ang) * 70
            d.ellipse(R(lx - 17, ly - 17, lx + 17, ly + 17), fill=((255, 90, 160), (255, 220, 70), (120, 220, 255))[i % 3], outline=INK, width=2 * s)
        # cocktail glass
        d.polygon(R(cx - 40, 445, cx + 40, 445, cx, 495), fill=(255, 170, 80), outline=INK)
        d.line(R(cx, 495, cx, 525), fill=INK, width=5 * s); d.line(R(cx - 22, 525, cx + 22, 525), fill=INK, width=5 * s)
        d.line(R(cx + 15, 450, cx + 45, 410), fill=(60, 200, 120), width=5 * s)
        ey, plate = 268, "월 300 불로"
''')
rep('ey, plate = 270, "대기업"', 'ey, plate = 270, "월 800 근로"')
rep('''    face(d, R, cx, ey, kind, mood, s)''', '''    face(d, R, cx, ey, kind, mood, s)
    if kind == "free" and mood != "hurt":   # sunglasses
        d.rounded_rectangle(R(cx - 112, ey - 30, cx - 14, ey + 22), 18 * s, fill=(15, 15, 25), outline=INK, width=4 * s)
        d.rounded_rectangle(R(cx + 14, ey - 30, cx + 112, ey + 22), 18 * s, fill=(15, 15, 25), outline=INK, width=4 * s)
        d.line(R(cx - 14, ey - 12, cx + 14, ey - 12), fill=INK, width=6 * s)
        d.line(R(cx - 95, ey - 20, cx - 60, ey - 20), fill=(255, 255, 255, 160), width=5 * s)
        d.line(R(cx + 31, ey - 20, cx + 66, ey - 20), fill=(255, 255, 255, 160), width=5 * s)''')
rep('em = ("🎁", "💰", "🥄", "🎁", "💰")[i] if kind in ("gift", "stock") else ("💼", "💵", "🏢", "💵", "💼")[i]',
    'em = ("😎", "🏖️", "🍹", "☀️", "🌴")[i] if kind in ("free", "stock") else ("💼", "💵", "⏰", "💵", "💼")[i]')
block('def hp_at(t):', 'def score_at', '''def hp_at(t):
    s_, a_ = 100.0, 100.0          # s_ = 불로소득 (red), a_ = 근로소득 (blue)
    for x in R1_HITS: s_ -= 10 * ease_out((t - x) / 0.3)
    for x in R2_HITS: a_ -= 13 * ease_out((t - x) / 0.3)
    s_ -= 16 * ease_out((t - T_SUPER) / 0.4)
    a_ -= 18 * ease_out((t - T_SUPER2) / 0.4)
    return s_, a_

''')
rep('((0, sv, "RED · 부모님 5억", STK), (1, av, "BLUE · 대기업", APT))', '((0, sv, "RED · 불로소득 월 300", STK), (1, av, "BLUE · 근로소득 월 800", APT))')
# ---- scenes ----
block('# ---------- scenes ----------', 'def sc_end(fr, t):', '''# ---------- scenes ----------
def sc0(fr, t):
    lt = t - S[0][0]; dk = dur(0)
    if lt < 1.0:
        for x, col in ((90, STK), (W - 90, APT)):
            flames(fr, t, x, 1350, col, clamp01(1 - (lt - 0.6) / 0.4) if lt > 0.6 else 1)
    th = 2 * math.pi * ease_out(clamp01((lt - 0.3) / (dk * 0.5)))
    e = ease_out(clamp01(lt / 0.5))
    for kind in (("job", "free") if math.cos(th) > 0 else ("free", "job")):
        ang = th + (0 if kind == "free" else math.pi)
        x = W / 2 - math.cos(ang) * 250 * e - (1 - e) * 700 * (1 if kind == "free" else -1)
        depth = 0.86 + 0.1 * math.sin(ang)
        col = STK if kind == "free" else APT
        robe(fr, x, CY + 40, col, depth * 0.95, 1, "불로소득" if kind == "free" else "근로소득")
        fighter(fr, x, CY + 10 * math.sin(t * 5), kind, "angry", 1 if kind == "free" else -1, 0, depth * 0.95)
    paste(fr, text_img("30세 · 세후 · 생활비 월 200만", 54, fill=WHITE, stroke=4, stroke_fill=INK), W / 2, 300, 1, clamp01((lt - 0.2) / 0.2))
    if t >= T_VS:
        l2 = t - T_VS
        star_burst(fr, W / 2, 880, 210 * ease_back(l2 / 0.3), (255, 190, 40), 1, n=14, rot=l2, outline=WHITE)
        paste(fr, text_img("VS", 230, fill="gold", stroke=10, stroke_fill=INK, glow=(255, 160, 30)), W / 2, 870, pop(t, T_VS, 0.3), 1)
        sparks(fr, t, T_VS, W / 2, 880, 40)
        paste(fr, text_img("놀면서 월 300", 50, fill=WHITE, glow=STK), 270, 450, 1, clamp01((l2 - 0.2) / 0.2))
        paste(fr, text_img("일하면서 월 800", 50, fill=WHITE, glow=APT), 810, 450, 1, clamp01((l2 - 0.35) / 0.2))
        paste(fr, text_img("근무 0시간", 38, fill="gold", shadow=False), 270, 515, 1, clamp01((l2 - 0.3) / 0.2))
        paste(fr, text_img("주 40시간", 38, fill=(200, 225, 255), shadow=False), 810, 515, 1, clamp01((l2 - 0.45) / 0.2))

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

def sc1(fr, t):
    lt = t - S[1][0]
    ap = punch_val(t, R1_HITS); sh = since(t, R1_HITS)
    if lt > 0.2:
        for i in range(12):
            ph = ((lt - 0.2) * 0.9 + i / 12) % 1
            paste(fr, bill_img(), WX - 200 + (i * 37) % 400, 560 + ph * 700, 1, 0.9 * (1 - ph), rot=int(ph * 360 + i * 30) % 360)
    duel(fr, t, "hurt" if sh < 0.8 else "angry", "happy" if 0.6 < sh < 9 else "angry", ap=ap, srot=(7 if sh < 0.25 else 0), sx=(-30 if sh < 0.25 else 0))
    money_panel(fr, lt, "월 300", "월 800", sub=("연 3,600만", "연 9,600만"))
    for x in R1_HITS:
        impact(fr, t, x, JX + 140, CY - 20, (150, 200, 255))
        shockwave(fr, t, x, JX + 140, CY, (150, 200, 255), 600)
        sparks(fr, t, x, JX + 140, CY - 20, 18)
    dmg(fr, t, R1_HITS[0] + 0.03, "월급 펀치!", JX + 40, 760, (170, 210, 255), 70, rise=30)
    result_banner(fr, t, R1_HITS[-1] + 0.3, "소득 — 근로소득 승리", APT, y0=640)

def sc2(fr, t):
    lt = t - S[2][0]
    sp = punch_val(t, R2_HITS); sh = since(t, R2_HITS)
    # blue: spinning office clock + stress; red: sunshine
    lay = Image.new("RGBA", (W, H), (0, 0, 0, 0)); r = 230 + 20 * math.sin(t * 4)
    ImageDraw.Draw(lay).ellipse((JX - r, CY - r - 80, JX + r, CY + r - 80), fill=(255, 200, 80, int(90 * clamp01(lt / 0.3))))
    fr.alpha_composite(lay.filter(ImageFilter.GaussianBlur(45)))
    clock(fr, WX + 150, 700, 70, t, 9.0, APT, clamp01(lt / 0.3))
    for i, (em, txt) in enumerate((("🚇", "출근"), ("🌙", "야근"), ("😩", "상사"))):
        t0 = 0.25 + i * 0.35
        if lt < t0: continue
        q = clamp01((lt - t0) / 0.2)
        y = 720 + i * 0
        x = WX - 170 + i * 0
        bx, by = W - 140, 900 + i * 120
        rrect(fr, (bx - 110, by - 42, bx + 110, by + 42), 21, (30, 40, 70, int(220 * q)), WHITE + (int(200 * q),), 2)
        paste(fr, emoji(em, 44), bx - 62, by, 1, q)
        paste(fr, text_img(txt, 38, fill=WHITE, shadow=False), bx + 22, by, 1, q)
        if lt > 1.6 + i * 0.12:
            lay = Image.new("RGBA", (W, H), (0, 0, 0, 0)); d = ImageDraw.Draw(lay)
            d.line((bx - 100, by - 30, bx + 100, by + 30), fill=(255, 70, 70, 255), width=8)
            fr.alpha_composite(lay)
    for i in range(3):
        paste(fr, emoji(("☀️", "🏖️", "🍹")[i], 64), 90 + i * 0, 700 + i * 140, 1 + 0.06 * math.sin(t * 5 + i), clamp01((lt - 0.2 - i * 0.2) / 0.2))
    duel(fr, t, "happy" if 0.5 < sh < 9 else "angry", "hurt" if sh < 0.8 else "angry", sp=sp, arot=(-7 if sh < 0.25 else 0), ax=(30 if sh < 0.25 else 0))
    money_panel(fr, lt, "근무 0시간", "주 40시간", sub=("출근·야근 없음", "출퇴근·업무 스트레스"))
    for x in R2_HITS:
        impact(fr, t, x, WX - 140, CY - 20, (255, 225, 60))
        shockwave(fr, t, x, WX - 140, CY, (255, 215, 90), 500)
        sparks(fr, t, x, WX - 140, CY - 20, 18)
    dmg(fr, t, R2_HITS[0] + 0.03, "자유 펀치!", WX - 20, 760, (255, 215, 90), 70, rise=30)
    result_banner(fr, t, R2_HITS[-1] + 0.3, "시간과 자유 — 불로소득 승리", STK, y0=640)

def bars(fr, t, p, y0=360):
    a = 1
    rrect(fr, (40, y0, 1040, y0 + 330), 26, (6, 10, 24, 235), GD + (255,), 3)
    yrs = 30 * p
    paste(fr, text_img(f"30년 누적 저축 · {int(yrs)}년차", 40, fill=GOLD[0], shadow=False), W / 2, y0 + 50, 1, a)
    for i, (lab, per, col, fillc) in enumerate((("불로", 0.12, STK, "gold"), ("근로", 0.72, APT, (200, 225, 255)))):
        y = y0 + 140 + i * 120; v = per * yrs
        x0b, x1b = 170, 830
        rrect(fr, (x0b, y - 34, x1b, y + 34), 17, (30, 34, 50, 255))
        w = (x1b - x0b) * v / 21.6
        if w > 4:
            lay = Image.new("RGBA", (W, H), (0, 0, 0, 0)); d = ImageDraw.Draw(lay)
            d.rounded_rectangle((x0b, y - 34, x0b + w, y + 34), 17, fill=col + (255,))
            fr.alpha_composite(lay.filter(ImageFilter.GaussianBlur(8))); fr.alpha_composite(lay)
        paste(fr, text_img(lab, 40, fill=WHITE, glow=col, shadow=False), 105, y, 1, a)
        ev = v * 10000
        txt = f"{int(ev // 10000)}억 {int(ev % 10000 // 1000)}천" if ev >= 10000 else f"{int(ev // 1000)}천만"
        if v < 0.05: txt = "0원"
        paste(fr, text_img(txt, 46, fill=fillc, stroke=3, stroke_fill=INK), 945, y, 1, a)

def sc3(fr, t):
    lt = t - S[3][0]
    p = ease_out(clamp01((t - T_GROW0) / (T_GROW1 - T_GROW0)))
    for x, col, k in ((WX, APT, 1.0), (JX, STK, 0.5)):
        lay = Image.new("RGBA", (W, H), (0, 0, 0, 0)); r = (260 + 20 * math.sin(t * 10)) * k
        ImageDraw.Draw(lay).ellipse((x - r, CY - r - 60, x + r, CY + r - 60), fill=col + (int(110 * clamp01(lt / 0.3)),))
        fr.alpha_composite(lay.filter(ImageFilter.GaussianBlur(40)))
    for i in range(int(14 * p)):
        ang = i * 2.4 + t * 0.8
        paste(fr, coin_img(42), WX + 40 + math.cos(ang) * 200, 1250 + math.sin(ang) * 40 - (i % 4) * 18, 1, 1)
    ap = punch_curve(t, T_SUPER); sh = t - T_SUPER
    duel(fr, t, "hurt" if 0 <= sh < 1.0 else "angry", "angry" if sh < 0 else "happy", ap=ap, srot=(9 if 0 <= sh < 0.3 else 0), items=False)
    if -0.4 < sh < 0.35:
        lay = Image.new("RGBA", (W, H), (0, 0, 0, 0)); d = ImageDraw.Draw(lay)
        qq = clamp01((sh + 0.4) / 0.4)
        d.rectangle((WX - 120 - 560 * qq, CY - 70, WX - 120, CY + 50), fill=(120, 180, 255, 200))
        fr.alpha_composite(lay.filter(ImageFilter.GaussianBlur(12))); fr.alpha_composite(lay)
    impact(fr, t, T_SUPER, JX + 120, CY - 20, (150, 200, 255))
    shockwave(fr, t, T_SUPER, JX + 120, CY, (150, 200, 255), 900); sparks(fr, t, T_SUPER, JX + 120, CY, 50)
    dmg(fr, t, T_SUPER + 0.05, "18억 필살기!", W / 2, 760, (170, 210, 255), 84, rise=30)
    bars(fr, t, p)
    if t > T_SUPER + 0.5: result_banner(fr, t, T_SUPER + 0.5, "누적 저축 — 근로소득 승리", APT, y0=1400)
    note(fr, "※ 월 저축: 불로 100만 · 근로 600만 × 12개월 × 30년 (투자수익 제외)", 1, y=1820, sz=27)

def sc4(fr, t):
    lt = t - S[4][0]
    p = ease_out(clamp01((t - T_HR0) / (T_HR1 - T_HR0)))
    for x, col, k in ((JX, STK, 1.0), (WX, APT, 0.5)):
        lay = Image.new("RGBA", (W, H), (0, 0, 0, 0)); r = (260 + 20 * math.sin(t * 10)) * k
        ImageDraw.Draw(lay).ellipse((x - r, CY - r - 60, x + r, CY + r - 60), fill=col + (int(110 * clamp01(lt / 0.3)),))
        fr.alpha_composite(lay.filter(ImageFilter.GaussianBlur(40)))
    sp = punch_curve(t, T_SUPER2); sh = t - T_SUPER2
    duel(fr, t, "angry" if sh < 0 else "happy", "hurt" if 0 <= sh < 1.0 else "angry", sp=sp, arot=(-9 if 0 <= sh < 0.3 else 0), items=False)
    if -0.4 < sh < 0.35:
        lay = Image.new("RGBA", (W, H), (0, 0, 0, 0)); d = ImageDraw.Draw(lay)
        qq = clamp01((sh + 0.4) / 0.4)
        d.rectangle((JX + 120, CY - 70, JX + 120 + 560 * qq, CY + 50), fill=(255, 200, 70, 200))
        fr.alpha_composite(lay.filter(ImageFilter.GaussianBlur(12))); fr.alpha_composite(lay)
    impact(fr, t, T_SUPER2, WX - 120, CY - 20, (255, 200, 60))
    shockwave(fr, t, T_SUPER2, WX - 120, CY, (255, 200, 60), 900); sparks(fr, t, T_SUPER2, WX - 120, CY, 50)
    dmg(fr, t, T_SUPER2 + 0.05, "자유시간 필살기!", W / 2, 760, (255, 200, 80), 80, rise=30)
    # hours panel
    y0 = 340
    rrect(fr, (40, y0, 1040, y0 + 360), 26, (6, 10, 24, 235), GD + (255,), 3)
    hrs = int(62400 * p)
    clock(fr, 150, y0 + 130, 70, t, 30.0 * (1 if p < 1 else 0.05), APT)
    paste(fr, text_img("30년 근무시간", 38, fill=(200, 210, 235), shadow=False), 560, y0 + 75, 1, 1)
    paste(fr, text_img(f"{hrs:,}시간", 96, fill=(200, 225, 255), stroke=4, stroke_fill=INK, glow=APT), 560, y0 + 160, 1, 1)
    paste(fr, text_img("주 40시간 × 52주 × 30년", 32, fill=(160, 170, 195), shadow=False), 560, y0 + 235, 1, 1)
    if lt > dur(4) * 0.55:
        q = clamp01((lt - dur(4) * 0.55) / 0.2)
        paste(fr, text_img("= 깨어있는 시간 약 10.7년, 전부 자유!", 44, fill="gold", stroke=3, stroke_fill=INK), W / 2, y0 + 305, pop(lt, dur(4) * 0.55), q)
    if t > T_SUPER2 + 0.5: result_banner(fr, t, T_SUPER2 + 0.5, "자유시간 — 불로소득 승리", STK, y0=1400)
    note(fr, "※ 휴가·공휴일·출퇴근 시간 제외 · 깨어있는 시간 하루 16시간 기준", 1, y=1820, sz=27)

def scale_img(fr, t, cx, cy, tilt, a, L, Rr):
    lay = Image.new("RGBA", (W, H), (0, 0, 0, 0)); d = ImageDraw.Draw(lay)
    d.rectangle((cx - 10, cy - 220, cx + 10, cy + 120), fill=GD + (int(255 * a),))
    d.polygon([(cx - 90, cy + 140), (cx + 90, cy + 140), (cx, cy + 100)], fill=GD + (int(255 * a),))
    dx, dy = math.cos(tilt) * 330, math.sin(tilt) * 330
    d.line((cx - dx, cy - 220 - dy, cx + dx, cy - 220 + dy), fill=GD + (int(255 * a),), width=12)
    fr.alpha_composite(lay)
    for sgn, col, (em, txt1, txt2) in ((-1, APT, L), (1, STK, Rr)):
        px, py = cx + sgn * dx, cy - 220 + sgn * dy
        rrect(fr, (px - 180, py + 40, px + 180, py + 240), 24, darken(col, 0.4) + (int(235 * a),), GD + (int(255 * a),), 4)
        paste(fr, emoji(em, 54), px, py + 85, 1, a)
        paste(fr, text_img(txt1, 36, fill=WHITE, shadow=False), px, py + 145, 1, a)
        paste(fr, text_img(txt2, 50, fill="gold", shadow=False), px, py + 200, 1, a)

def sc5(fr, t):
    lt = t - S[5][0]; dk = dur(5)
    dark = clamp01((t - T_DARK) / 0.15)
    fr.alpha_composite(Image.new("RGBA", (W, H), (0, 0, 0, int(175 * dark))))
    if lt < 0.6:
        fl = 0.5 + 0.5 * math.sin(t * 14)
        fr.alpha_composite(Image.new("RGBA", (W, H), (220, 0, 0, int(50 * fl * dark))))
    if t >= T_DARK and lt < 0.75:
        paste(fr, text_img("⚠ 잠깐!", 150, fill=(255, 70, 70), stroke=7, stroke_fill=INK, glow=(255, 0, 0)), W / 2, 560, pop(t, T_DARK + 0.05, 0.2), 1)
    if lt >= 0.45:
        q = clamp01((lt - 0.45) / 0.2)
        scale_img(fr, t, W / 2, 900, 0.03 * math.sin(t * 3), q, ("💰", "근로소득 추가 저축", "+18억"), ("⏰", "불로소득 자유시간", "+62,400시간"))
    if lt >= dk * 0.5:
        l2 = lt - dk * 0.5
        rrect(fr, (70, 1230, 1010, 1450), 30, (8, 10, 24, int(230 * clamp01(l2 / 0.15))), GD + (255,), 3)
        paste(fr, text_img("18억 ÷ 62,400시간", 46, fill=WHITE, shadow=False), W / 2, 1285, 1, clamp01(l2 / 0.2))
        paste(fr, text_img("자유 1시간 = 약 2.9만 원", 70, fill="gold", stroke=4, stroke_fill=INK, glow=(255, 160, 30)), W / 2, 1380, pop(l2, 0.15), 1)
        sparks(fr, t, S[5][0] + dk * 0.5 + 0.15, W / 2, 1380, 30)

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
        paste(fr, text_img("돈 VS 시간", 90, fill=WHITE, stroke=6, stroke_fill=INK), W / 2, 560, pop(t, T_CLASH + 0.3, 0.3), 1)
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
    paste(fr, text_img("더 가치 있는 건 돈? 시간?", 66, fill=WHITE, stroke=5, stroke_fill=INK), W / 2, 380, pop(lt, 0.05), 1)
    paste(fr, text_img("평생 일하지 않고 월 300", 64, fill=WHITE, stroke=5, stroke_fill=INK, glow=STK), W / 2, 520, pop(lt, 0.2), 1)
    paste(fr, text_img("VS", 100, fill="gold", stroke=7, stroke_fill=INK, glow=(255, 160, 30)), W / 2, 635, pop(lt, 0.35), 1)
    paste(fr, text_img("직장 다니며 월 800", 64, fill=WHITE, stroke=5, stroke_fill=INK, glow=APT), W / 2, 750, pop(lt, 0.5), 1)
    paste(fr, text_img("당신의 선택은?", 92, fill="gold", stroke=5, stroke_fill=INK), W / 2, 900, pop(lt, 0.8), 1)
    for side in (0, 1):
        if lt < 1.0 + side * 0.2: continue
        cx = 280 if side == 0 else 800; col = STK if side == 0 else APT
        star_burst(fr, cx, 1090, 100, col, 1, n=10, rot=t * (1 if side else -1), outline=WHITE)
        paste(fr, text_img("1번" if side == 0 else "2번", 80, fill=WHITE, stroke=6, stroke_fill=INK), cx, 1085, pop(lt, 1.0 + side * 0.2), 1)
        paste(fr, text_img("시간 (월 300)" if side == 0 else "돈 (월 800)", 54, fill=WHITE, glow=col), cx, 1240, 1, clamp01((lt - 1.2 - side * 0.2) / 0.2))
    if lt > 1.6:
        pul = 1 + 0.05 * math.sin(t * 9)
        rrect(fr, (150, 1400 - 58 * pul, 930, 1400 + 58 * pul), 58, (250, 200, 40, 255), INK + (255,), 4)
        paste(fr, text_img("댓글로 골라주세요!", 58, fill=INK, shadow=False), W / 2, 1400, pul, 1)
    note(fr, "※ 30년 소득 유지 가정 · 기존 자산·투자수익·물가·휴가 제외 · 불로소득은 변동 가능", 1, y=1560, sz=27)

''')
rep('ROUNDS = {1: (1, "출발 자산"), 2: (2, "연봉·저축 능력"), 3: (3, "복리 효과"), 4: (4, "미래 자산 대결")}', 'ROUNDS = {1: (1, "소득 대결"), 2: (2, "시간과 자유"), 3: (3, "30년 누적 저축"), 4: (4, "인생의 자유시간")}')
rep('for te in R1_HITS + R2_HITS + [T_SUPER, T_VS, T_CLASH]:', 'for te in R1_HITS + R2_HITS + [T_SUPER, T_SUPER2, T_VS, T_CLASH]:')
rep('i0, i1 = int(T_DARK * SR), int((S[5][0] + dur(5) * 0.6) * SR); bgm[i0:i1] *= 0.3', 'i0, i1 = int(T_DARK * SR), int((S[5][0] + dur(5) * 0.5) * SR); bgm[i0:i1] *= 0.3')
block('    for j in range(6): add(sfx, coin, R1_HITS[0] + j * 0.08, 0.25)', '    mix = np.tanh', '''    for j in range(5): add(sfx, paper, S[1][0] + 0.3 + j * 0.35, 0.35)
    add(sfx, crowd, R1_HITS[-1] + 0.2, 0.4); add(sfx, crowd, R2_HITS[-1] + 0.2, 0.45)
    add(sfx, alarm, S[2][0] + 0.25, 0.15)
    j = 0
    while T_GROW0 + j * 0.2 < T_GROW1:
        add(sfx, coin, T_GROW0 + j * 0.2, 0.18); j += 1
    add(sfx, riser, T_SUPER - 1.2, 0.35); add(sfx, boom, T_SUPER, 0.9); add(sfx, punch, T_SUPER, 1.0); add(sfx, crowd, T_SUPER + 0.1, 0.55)
    j = 0
    while T_HR0 + j * 0.12 < T_HR1:
        add(sfx, coin, T_HR0 + j * 0.12, 0.08); j += 1
    add(sfx, riser, T_SUPER2 - 1.2, 0.35); add(sfx, boom, T_SUPER2, 0.9); add(sfx, punch, T_SUPER2, 1.0); add(sfx, crowd, T_SUPER2 + 0.1, 0.55)
    add(sfx, boom, T_DARK, 0.6); add(sfx, alarm, T_DARK + 0.05, 0.3)
    add(sfx, riser, S[5][0] + dur(5) * 0.5 - 0.8, 0.3); add(sfx, boom, S[5][0] + dur(5) * 0.5 + 0.15, 0.6); add(sfx, crowd, S[5][0] + dur(5) * 0.5 + 0.2, 0.4)
    add(sfx, riser, T_CLASH - 1.1, 0.3); add(sfx, boom, T_CLASH, 0.9)
    add(sfx, crowd, T_END, 0.55); add(sfx, bell, T_END + 0.1, 0.55); add(sfx, bell, T_END + 0.45, 0.5); add(sfx, crowd, T_END + 2.0, 0.5)
''')
for bad in ('부모님', '대기업', '금수저', 'T_GROW1 + 0.3: result'):
    assert bad not in s, (bad, [l for l in s.split('\n') if bad in l][:3])
open('render50.py', 'w').write(s)
