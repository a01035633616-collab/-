s = open('render50.py').read()
def rep(a, b):
    global s
    assert a in s, a[:90]; s = s.replace(a, b)
def block(start, end, new):
    global s
    a = s.index(start); b = s.index(end, a); s = s[:a] + new + s[b:]
rep('TAG = "50"', 'TAG = "51"')
rep('POST = {0: 0.3, 1: 0.4, 2: 0.4, 3: 0.6, 4: 0.6, 5: 0.5, 6: 0.0}', 'POST = {0: 0.3, 1: 0.4, 2: 0.4, 3: 0.6, 4: 0.6, 5: 0.9, 6: 0.0}')
block('T_VS = S[0][0]', '# ---------- ring ----------', '''T_VS = S[0][0] + dur(0) * 0.55
R1_HITS = [S[1][0] + dur(1) * f for f in (0.55, 0.72, 0.88)]     # red (seoul) hits blue
R2_HITS = [S[2][0] + dur(2) * f for f in (0.6, 0.8)]             # blue (local) hits red
T_SUPER = S[3][0] + dur(3) * 0.82                                # red super
T_GROW0, T_GROW1 = S[3][0] + 0.1, S[3][0] + dur(3) * 0.75
T_SUPER2 = S[4][0] + dur(4) * 0.78                               # double counter
T_DARK = BND[5] + 0.02
T_WF = [S[5][0] + 0.45 + i * 0.62 for i in range(5)]
T_CLASH = S[6][0] + 0.5
SCORE_T = [(R1_HITS[-1] + 0.4, "1 : 0"), (R2_HITS[-1] + 0.4, "1 : 1"), (T_SUPER + 0.5, "2 : 1")]
CUTS = sorted(BND[1:NL] + [S[k][0] for k in PRE] + [T_VS, S[1][0] + dur(1) * 0.5, S[2][0] + dur(2) * 0.55, T_END])

''')
rep('kind = {"stock": "free", "apt": "job"}.get(kind, kind)', 'kind = {"stock": "seoul", "apt": "local"}.get(kind, kind)')
rep('col = STK if kind == "free" else APT\n    box', 'col = STK if kind == "seoul" else APT\n    box')
block('    if kind == "free":', '    face(d, R, cx, ey, kind, mood, s)', '''    if kind == "seoul":
        # headphones
        d.arc(R(cx - 150, 95, cx + 150, 330), 190, 350, fill=(30, 30, 40), width=16 * s)
        for sg in (-1, 1):
            d.rounded_rectangle(R(cx + sg * 160 - 26, 220, cx + sg * 160 + 26, 300), 14 * s, fill=(40, 40, 55), outline=INK, width=4 * s)
        # skyline on chest
        bl = [(-120, 430), (-80, 470), (-40, 410), (5, 455), (45, 395), (90, 440), (125, 470)]
        for i, (bx, top) in enumerate(bl):
            d.rectangle(R(cx + bx - 20, top, cx + bx + 20, 535), fill=(40, 40, 70), outline=INK, width=2 * s)
            for wy in range(top + 10, 525, 18):
                for wx in (-9, 5):
                    if (wy + bx + wx) % 3: d.rectangle(R(cx + bx + wx, wy, cx + bx + wx + 6, wy + 8), fill=(255, 220, 110))
        ey, plate = 268, "서울 8천"
    else:
        # leaf sprout + house on chest
        d.line(R(cx, 160, cx, 95), fill=(60, 150, 60), width=9 * s)
        d.ellipse(R(cx - 70, 70, cx, 115), fill=(110, 210, 110), outline=INK, width=4 * s)
        d.ellipse(R(cx, 60, cx + 75, 105), fill=(110, 210, 110), outline=INK, width=4 * s)
        d.chord(R(cx - 150, 470, cx + 150, 610), 180, 360, fill=(110, 190, 100))
        d.rectangle(R(cx - 60, 445, cx + 60, 525), fill=(255, 240, 210), outline=INK, width=4 * s)
        d.polygon(R(cx - 80, 450, cx, 395, cx + 80, 450), fill=(220, 90, 60), outline=INK)
        d.rectangle(R(cx - 15, 485, cx + 15, 525), fill=(150, 100, 60))
        d.rectangle(R(cx + 25, 462, cx + 48, 482), fill=(140, 200, 255), outline=INK)
        d.ellipse(R(cx + 85, 430, cx + 140, 485), fill=(70, 170, 80), outline=INK, width=3 * s)
        d.rectangle(R(cx + 108, 480, cx + 117, 525), fill=(120, 80, 40))
        ey, plate = 270, "지방 5천"
''')
block('    if kind == "free" and mood != "hurt":   # sunglasses', '    for ex in (-96, 96):', '')
rep('em = ("😎", "🏖️", "🍹", "☀️", "🌴")[i] if kind in ("free", "stock") else ("💼", "💵", "⏰", "💵", "💼")[i]',
    'em = ("🏙️", "☕", "🚇", "🎭", "💼")[i] if kind in ("seoul", "stock") else ("🏡", "🌳", "☀️", "🚗", "🌾")[i]')
block('def hp_at(t):', 'def score_at', '''def hp_at(t):
    s_, a_ = 100.0, 100.0          # s_ = 서울 (red), a_ = 지방 (blue)
    for x in R1_HITS: a_ -= 10 * ease_out((t - x) / 0.3)
    for x in R2_HITS: s_ -= 14 * ease_out((t - x) / 0.3)
    a_ -= 14 * ease_out((t - T_SUPER) / 0.4)
    s_ -= 9 * ease_out((t - T_SUPER2) / 0.4); a_ -= 9 * ease_out((t - T_SUPER2) / 0.4)
    return s_, a_

''')
rep('((0, sv, "RED · 불로소득 월 300", STK), (1, av, "BLUE · 근로소득 월 800", APT))', '((0, sv, "RED · 서울 연봉 8천", STK), (1, av, "BLUE · 지방 연봉 5천", APT))')
# scenes
block('def sc0(fr, t):', 'def money_panel(', '''def sc0(fr, t):
    lt = t - S[0][0]; dk = dur(0)
    if lt < 1.0:
        for x, col in ((90, STK), (W - 90, APT)):
            flames(fr, t, x, 1350, col, clamp01(1 - (lt - 0.6) / 0.4) if lt > 0.6 else 1)
    th = 2 * math.pi * ease_out(clamp01((lt - 0.3) / (dk * 0.5)))
    e = ease_out(clamp01(lt / 0.5))
    for kind in (("local", "seoul") if math.cos(th) > 0 else ("seoul", "local")):
        ang = th + (0 if kind == "seoul" else math.pi)
        x = W / 2 - math.cos(ang) * 250 * e - (1 - e) * 700 * (1 if kind == "seoul" else -1)
        depth = 0.86 + 0.1 * math.sin(ang)
        col = STK if kind == "seoul" else APT
        robe(fr, x, CY + 40, col, depth * 0.95, 1, "서울" if kind == "seoul" else "지방")
        fighter(fr, x, CY + 10 * math.sin(t * 5), kind, "angry", 1 if kind == "seoul" else -1, 0, depth * 0.95)
    paste(fr, text_img("30세 · 미혼 · 직장인", 58, fill=WHITE, stroke=4, stroke_fill=INK), W / 2, 300, 1, clamp01((lt - 0.2) / 0.2))
    if t >= T_VS:
        l2 = t - T_VS
        star_burst(fr, W / 2, 880, 210 * ease_back(l2 / 0.3), (255, 190, 40), 1, n=14, rot=l2, outline=WHITE)
        paste(fr, text_img("VS", 230, fill="gold", stroke=10, stroke_fill=INK, glow=(255, 160, 30)), W / 2, 870, pop(t, T_VS, 0.3), 1)
        sparks(fr, t, T_VS, W / 2, 880, 40)
        paste(fr, text_img("서울 연봉 8천", 50, fill=WHITE, glow=STK), 270, 450, 1, clamp01((l2 - 0.2) / 0.2))
        paste(fr, text_img("지방 연봉 5천", 50, fill=WHITE, glow=APT), 810, 450, 1, clamp01((l2 - 0.35) / 0.2))
        paste(fr, text_img("실수령 월 약 530만", 34, fill="gold", shadow=False), 270, 515, 1, clamp01((l2 - 0.3) / 0.2))
        paste(fr, text_img("실수령 월 약 350만", 34, fill=(200, 225, 255), shadow=False), 810, 515, 1, clamp01((l2 - 0.45) / 0.2))

''')
block('def sc1(fr, t):', 'def scale_img(', '''def sc1(fr, t):
    lt = t - S[1][0]
    sp = punch_val(t, R1_HITS); sh = since(t, R1_HITS)
    if lt > 0.2:
        for i in range(12):
            ph = ((lt - 0.2) * 0.9 + i / 12) % 1
            paste(fr, bill_img(), JX - 200 + (i * 37) % 400, 560 + ph * 700, 1, 0.9 * (1 - ph), rot=int(ph * 360 + i * 30) % 360)
    duel(fr, t, "happy" if 0.5 < sh < 9 else "angry", "hurt" if sh < 0.8 else "angry", sp=sp, arot=(-7 if sh < 0.25 else 0), ax=(30 if sh < 0.25 else 0))
    money_panel(fr, lt, "연봉 8천", "연봉 5천", sub=("실수령 월 약 530만", "실수령 월 약 350만"))
    for x in R1_HITS:
        impact(fr, t, x, WX - 140, CY - 20, (255, 225, 60))
        shockwave(fr, t, x, WX - 140, CY, (255, 215, 90), 500)
        sparks(fr, t, x, WX - 140, CY - 20, 18)
    dmg(fr, t, R1_HITS[0] + 0.03, "연봉 펀치!", WX - 20, 820, (255, 215, 90), 70, rise=30)
    result_banner(fr, t, R1_HITS[-1] + 0.3, "연봉 — 서울 승리", STK, y0=640)

def sc2(fr, t):
    lt = t - S[2][0]
    ap = punch_val(t, R2_HITS); sh = since(t, R2_HITS)
    # money flying away from seoul fighter
    if lt > 0.2:
        for i in range(10):
            ph = ((lt - 0.2) * 1.1 + i / 10) % 1
            paste(fr, bill_img(), JX + math.cos(i * 1.7) * 120 * (1 + ph * 2), CY - 100 - ph * 500, 1, 0.9 * (1 - ph), rot=int(ph * 500 + i * 40) % 360)
    duel(fr, t, "hurt" if sh < 0.8 else "angry", "happy" if 0.6 < sh < 9 else "angry", ap=ap, srot=(7 if sh < 0.25 else 0), sx=(-30 if sh < 0.25 else 0))
    money_panel(fr, lt, "월세 120만", "월세 50만", sub=("생활비 160만", "생활비 100만"))
    if lt > 0.6:
        q = clamp01((lt - 0.6) / 0.2)
        badge(fr, "월 저축 250만", 290, 690, 40, (150, 25, 35), WHITE, q)
        badge(fr, "월 저축 200만", 790, 690, 40, (25, 55, 140), WHITE, q)
    for x in R2_HITS:
        impact(fr, t, x, JX + 140, CY - 20, (150, 200, 255))
        shockwave(fr, t, x, JX + 140, CY, (150, 200, 255), 600)
    dmg(fr, t, R2_HITS[0] + 0.03, "월세 펀치!", JX + 40, 820, (170, 210, 255), 70, rise=30)
    result_banner(fr, t, R2_HITS[-1] + 0.3, "주거비·생활비 — 지방 승리", APT, y0=760)

def bars(fr, t, p, y0=360):
    rrect(fr, (40, y0, 1040, y0 + 330), 26, (6, 10, 24, 235), GD + (255,), 3)
    yrs = 10 * p
    paste(fr, text_img(f"10년 누적 저축 · {int(yrs)}년차", 40, fill=GOLD[0], shadow=False), W / 2, y0 + 50, 1, 1)
    for i, (lab, per, col, fillc) in enumerate((("서울", 0.30, STK, "gold"), ("지방", 0.24, APT, (200, 225, 255)))):
        y = y0 + 140 + i * 120; v = per * yrs
        x0b, x1b = 170, 830
        rrect(fr, (x0b, y - 34, x1b, y + 34), 17, (30, 34, 50, 255))
        w = (x1b - x0b) * v / 3.0
        if w > 4:
            lay = Image.new("RGBA", (W, H), (0, 0, 0, 0)); d = ImageDraw.Draw(lay)
            d.rounded_rectangle((x0b, y - 34, x0b + w, y + 34), 17, fill=col + (255,))
            fr.alpha_composite(lay.filter(ImageFilter.GaussianBlur(8))); fr.alpha_composite(lay)
        paste(fr, text_img(lab, 40, fill=WHITE, glow=col, shadow=False), 105, y, 1, 1)
        ev = round(v * 10000 / 100) * 100
        txt = (f"{int(ev // 10000)}억 {int(ev % 10000 // 1000)}천" if ev % 10000 >= 1000 else f"{int(ev // 10000)}억") if ev >= 10000 else (f"{int(ev // 1000)}천만" if ev >= 1000 else "0원")
        paste(fr, text_img(txt, 46, fill=fillc, stroke=3, stroke_fill=INK), 945, y, 1, 1)

def sc3(fr, t):
    lt = t - S[3][0]
    p = ease_out(clamp01((t - T_GROW0) / (T_GROW1 - T_GROW0)))
    for x, col, k in ((JX, STK, 1.0), (WX, APT, 0.5)):
        lay = Image.new("RGBA", (W, H), (0, 0, 0, 0)); r = (260 + 20 * math.sin(t * 10)) * k
        ImageDraw.Draw(lay).ellipse((x - r, CY - r - 60, x + r, CY + r - 60), fill=col + (int(110 * clamp01(lt / 0.3)),))
        fr.alpha_composite(lay.filter(ImageFilter.GaussianBlur(40)))
    for i in range(int(14 * p)):
        ang = i * 2.4 + t * 0.8
        paste(fr, coin_img(42), JX - 40 + math.cos(ang) * 200, 1250 + math.sin(ang) * 40 - (i % 4) * 18, 1, 1)
    sp = punch_curve(t, T_SUPER); sh = t - T_SUPER
    duel(fr, t, "angry" if sh < 0 else "happy", "hurt" if 0 <= sh < 1.0 else "angry", sp=sp, arot=(-9 if 0 <= sh < 0.3 else 0), items=False)
    if -0.4 < sh < 0.35:
        lay = Image.new("RGBA", (W, H), (0, 0, 0, 0)); d = ImageDraw.Draw(lay)
        qq = clamp01((sh + 0.4) / 0.4)
        d.rectangle((JX + 120, CY - 70, JX + 120 + 560 * qq, CY + 50), fill=(255, 200, 70, 200))
        fr.alpha_composite(lay.filter(ImageFilter.GaussianBlur(12))); fr.alpha_composite(lay)
    impact(fr, t, T_SUPER, WX - 120, CY - 20, (255, 200, 60))
    shockwave(fr, t, T_SUPER, WX - 120, CY, (255, 200, 60), 900); sparks(fr, t, T_SUPER, WX - 120, CY, 50)
    dmg(fr, t, T_SUPER + 0.05, "6천만 차이 펀치!", W / 2, 820, (255, 200, 80), 76, rise=30)
    bars(fr, t, p)
    if t > T_SUPER + 0.5: result_banner(fr, t, T_SUPER + 0.5, "10년 저축 — 서울 승리", STK, y0=1400)
    note(fr, "※ 월 저축 250만 vs 200만 × 12개월 × 10년 · 투자수익·연봉 상승 제외", 1, y=1820, sz=27)

def sc4(fr, t):
    lt = t - S[4][0]
    sh = t - T_SUPER2
    pv = punch_curve(t, T_SUPER2)
    duel(fr, t, "hurt" if 0 <= sh < 1.0 else "angry", "hurt" if 0 <= sh < 1.0 else "angry", sp=pv, ap=pv, sx=40 * clamp01(lt / 0.5), ax=-40 * clamp01(lt / 0.5), items=False)
    impact(fr, t, T_SUPER2, W / 2, CY - 40, (255, 240, 200))
    shockwave(fr, t, T_SUPER2, W / 2, CY, (255, 240, 200), 800); sparks(fr, t, T_SUPER2, W / 2, CY - 20, 50)
    dmg(fr, t, T_SUPER2 + 0.05, "더블 크로스 카운터!", W / 2, 820, (255, 230, 150), 70, rise=30)
    y0 = 330
    rrect(fr, (40, y0, 1040, y0 + 380), 26, (6, 10, 24, 235), GD + (255,), 3)
    lay = Image.new("RGBA", (W, H), (0, 0, 0, 0)); ImageDraw.Draw(lay).line((W / 2, y0 + 30, W / 2, y0 + 350), fill=GD + (180,), width=3); fr.alpha_composite(lay)
    paste(fr, text_img("서울", 46, fill=WHITE, glow=STK), 290, y0 + 55, 1, 1)
    paste(fr, text_img("지방", 46, fill=WHITE, glow=APT), 790, y0 + 55, 1, 1)
    L = (("🏢", "다양한 취업 기회"), ("🎭", "문화생활"), ("🚇", "편리한 교통"))
    Rr = (("💰", "낮은 주거비"), ("🏡", "여유로운 집"), ("🌳", "한적한 환경"))
    for i in range(3):
        t0 = 0.3 + i * 0.4
        if lt < t0: continue
        q = clamp01((lt - t0) / 0.2); y = y0 + 140 + i * 80
        for cx, (em, tx) in ((290, L[i]), (790, Rr[i])):
            paste(fr, emoji(em, 44), cx - 170, y, 1, q)
            paste(fr, text_img(tx, 40, fill=WHITE, shadow=False), cx + 20, y, 1, q)
    if t > T_SUPER2 + 0.5: result_banner(fr, t, T_SUPER2 + 0.5, "삶의 질 — 무승부", GD, y0=1400)

''')
block('def scale_img(', 'def sc6(fr, t):', '''def sc5(fr, t):
    lt = t - S[5][0]
    dark = clamp01((t - T_DARK) / 0.15)
    fr.alpha_composite(Image.new("RGBA", (W, H), (0, 0, 0, int(185 * dark))))
    if lt < 0.4:
        fl = 0.5 + 0.5 * math.sin(t * 14)
        fr.alpha_composite(Image.new("RGBA", (W, H), (220, 0, 0, int(50 * fl * dark))))
        paste(fr, text_img("⚠ 잠깐!", 150, fill=(255, 70, 70), stroke=7, stroke_fill=INK, glow=(255, 0, 0)), W / 2, 700, pop(t, T_DARK + 0.05, 0.2), 1)
        return
    rrect(fr, (60, 330, 1020, 1480), 30, (6, 10, 24, 240), GD + (255,), 3)
    paste(fr, text_img("연봉 3,000만 차이는 어디로?", 54, fill=WHITE, stroke=3, stroke_fill=INK), W / 2, 410, 1, 1)
    rows = (("연봉 차이", "3,000만", 3000, (255, 215, 90)), ("세금·4대보험", "−840만", 840, (255, 110, 110)),
            ("주거비 (월 70만)", "−840만", 840, (255, 110, 110)), ("생활비 (월 60만)", "−720만", 720, (255, 110, 110)),
            ("남는 저축 차이", "600만", 600, (120, 230, 140)))
    left = 3000
    for i, (lab, val, amt, col) in enumerate(rows):
        t0 = T_WF[i]
        if t < t0: continue
        q = clamp01((t - t0) / 0.2); y = 530 + i * 170
        if i == 0: x0, x1 = 0, 3000
        elif i == 4: x0, x1 = 0, 600
        else: x0, x1 = left - amt, left
        if 0 < i < 4: left -= amt
        X = lambda v: 400 + v / 3000 * 560
        rrect(fr, (X(x0), y - 40, X(x0) + (X(x1) - X(x0)) * ease_out(q), y + 40), 12, col + (255,))
        paste(fr, text_img(lab, 38, fill=WHITE, shadow=False), 230, y, 1, q)
        paste(fr, text_img(val, 50 if i < 4 else 64, fill=WHITE if i < 4 else (120, 255, 150), stroke=3, stroke_fill=INK), min(X(x1) + 90, 960) if i in (0,) else X(x1) + 90 if i == 4 else X(x0) - 90 if X(x0) > 560 else X(x1) + 90, y, pop(t, t0, 0.2), 1)
    if t > T_WF[4] + 0.4:
        badge(fr, "연봉 차이의 겨우 5분의 1!", W / 2, 1400, 46, (150, 25, 35), WHITE, clamp01((t - T_WF[4] - 0.4) / 0.2))
    note(fr, "※ 실수령 차이 월 180만(연 2,160만) 기준 · 연간 금액", 1, y=1820, sz=27)

''')
rep('paste(fr, text_img("돈 VS 시간", 90,', 'paste(fr, text_img("서울 VS 지방", 90,')
block('def sc_end(fr, t):', 'SCENES = [', '''def sc_end(fr, t):
    lt = t - T_END
    fr.alpha_composite(Image.new("RGBA", (W, H), (0, 0, 0, int(200 * clamp01(lt / 0.3)))))
    m = Image.new("L", (W, H), 0); ImageDraw.Draw(m).polygon([(0, 260), (W / 2 + 60, 260), (W / 2 - 60, 1660), (0, 1660)], fill=110)
    g = Image.new("RGBA", (W, H), STK + (0,)); g.putalpha(m); fr.alpha_composite(g)
    m = Image.new("L", (W, H), 0); ImageDraw.Draw(m).polygon([(W / 2 + 60, 260), (W, 260), (W, 1660), (W / 2 - 60, 1660)], fill=110)
    g = Image.new("RGBA", (W, H), APT + (0,)); g.putalpha(m); fr.alpha_composite(g)
    paste(fr, text_img("당신이라면 어디에서 살겠습니까?", 58, fill=WHITE, stroke=5, stroke_fill=INK), W / 2, 380, pop(lt, 0.05), 1)
    paste(fr, text_img("서울에서 연봉 8천", 68, fill=WHITE, stroke=5, stroke_fill=INK, glow=STK), W / 2, 520, pop(lt, 0.2), 1)
    paste(fr, text_img("VS", 100, fill="gold", stroke=7, stroke_fill=INK, glow=(255, 160, 30)), W / 2, 635, pop(lt, 0.35), 1)
    paste(fr, text_img("지방에서 연봉 5천", 68, fill=WHITE, stroke=5, stroke_fill=INK, glow=APT), W / 2, 750, pop(lt, 0.5), 1)
    paste(fr, text_img("당신의 선택은?", 92, fill="gold", stroke=5, stroke_fill=INK), W / 2, 900, pop(lt, 0.8), 1)
    for side in (0, 1):
        if lt < 1.0 + side * 0.2: continue
        cx = 280 if side == 0 else 800; col = STK if side == 0 else APT
        star_burst(fr, cx, 1090, 100, col, 1, n=10, rot=t * (1 if side else -1), outline=WHITE)
        paste(fr, text_img("1번" if side == 0 else "2번", 80, fill=WHITE, stroke=6, stroke_fill=INK), cx, 1085, pop(lt, 1.0 + side * 0.2), 1)
        paste(fr, text_img("서울 8천" if side == 0 else "지방 5천", 56, fill=WHITE, glow=col), cx, 1240, 1, clamp01((lt - 1.2 - side * 0.2) / 0.2))
    if lt > 1.6:
        pul = 1 + 0.05 * math.sin(t * 9)
        rrect(fr, (150, 1400 - 58 * pul, 930, 1400 + 58 * pul), 58, (250, 200, 40, 255), INK + (255,), 4)
        paste(fr, text_img("댓글로 골라주세요!", 58, fill=INK, shadow=False), W / 2, 1400, pul, 1)
    note(fr, "※ 실수령액은 추정치 · 주거비·생활비는 가상 조건(지역 평균 아님) · 연봉 상승·투자수익 제외", 1, y=1560, sz=26)

''')
rep('ROUNDS = {1: (1, "소득 대결"), 2: (2, "시간과 자유"), 3: (3, "30년 누적 저축"), 4: (4, "인생의 자유시간")}', 'ROUNDS = {1: (1, "연봉 대결"), 2: (2, "주거비와 생활비"), 3: (3, "10년간 누적 저축액"), 4: (4, "삶의 질")}')
rep('i0, i1 = int(T_DARK * SR), int((S[5][0] + dur(5) * 0.5) * SR); bgm[i0:i1] *= 0.3', 'i0, i1 = int(T_DARK * SR), int((T_WF[4] + 0.5) * SR); bgm[i0:i1] *= 0.3')
block('    for j in range(5): add(sfx, paper, S[1][0] + 0.3 + j * 0.35, 0.35)', '    mix = np.tanh', '''    for j in range(5): add(sfx, paper, S[1][0] + 0.3 + j * 0.35, 0.3)
    for j in range(5): add(sfx, paper, S[2][0] + 0.3 + j * 0.35, 0.3)
    add(sfx, crowd, R1_HITS[-1] + 0.2, 0.4); add(sfx, crowd, R2_HITS[-1] + 0.2, 0.45)
    j = 0
    while T_GROW0 + j * 0.2 < T_GROW1:
        add(sfx, coin, T_GROW0 + j * 0.2, 0.18); j += 1
    add(sfx, riser, T_SUPER - 1.2, 0.35); add(sfx, boom, T_SUPER, 0.9); add(sfx, punch, T_SUPER, 1.0); add(sfx, crowd, T_SUPER + 0.1, 0.55)
    add(sfx, riser, T_SUPER2 - 1.2, 0.35); add(sfx, boom, T_SUPER2, 0.9); add(sfx, punch, T_SUPER2, 1.0); add(sfx, punch, T_SUPER2 + 0.03, 0.8); add(sfx, crowd, T_SUPER2 + 0.1, 0.55)
    add(sfx, boom, T_DARK, 0.6); add(sfx, alarm, T_DARK + 0.05, 0.3)
    for j, te in enumerate(T_WF): add(sfx, punch if j < 4 else boom, te, 0.5 if j < 4 else 0.7)
    add(sfx, crowd, T_WF[4] + 0.2, 0.45)
    add(sfx, riser, T_CLASH - 1.1, 0.3); add(sfx, boom, T_CLASH, 0.9)
    add(sfx, crowd, T_END, 0.55); add(sfx, bell, T_END + 0.1, 0.55); add(sfx, bell, T_END + 0.45, 0.5); add(sfx, crowd, T_END + 2.0, 0.5)
''')
for bad in ('불로', '근로', 'T_HR'):
    assert bad not in s, (bad, [l for l in s.split('\n') if bad in l][:3])
open('render51.py', 'w').write(s)
