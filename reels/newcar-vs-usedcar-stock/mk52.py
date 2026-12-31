s = open('render51.py').read()
def rep(a, b):
    global s
    assert a in s, a[:90]; s = s.replace(a, b)
def block(start, end, new):
    global s
    a = s.index(start); b = s.index(end, a); s = s[:a] + new + s[b:]
rep('TAG = "51"', 'TAG = "52"')
rep('POST = {0: 0.3, 1: 0.35, 2: 0.35, 3: 0.5, 4: 0.5, 5: 0.7, 6: 0.0}', 'POST = {0: 0.3, 1: 0.35, 2: 0.35, 3: 0.6, 4: 0.4, 5: 0.6, 6: 0.0}')
block('T_VS = S[0][0]', '# ---------- ring ----------', '''T_VS = S[0][0] + dur(0) * 0.55
R1_HITS = [S[1][0] + dur(1) * f for f in (0.6, 0.75, 0.9)]      # red (new car) hits blue
R2_HITS = [S[2][0] + dur(2) * f for f in (0.6, 0.8)]             # blue hits red
T_GROW0, T_GROW1 = S[3][0] + 0.1, S[3][0] + dur(3) * 0.85
T_SUPER = S[3][0] + dur(3) * 0.88                                # blue super
T_SUPER2 = S[4][0] + dur(4) * 0.72                               # red counter
T_DARK = BND[5] + 0.02
T_CLASH = S[6][0] + 0.5
SCORE_T = [(R1_HITS[-1] + 0.4, "1 : 0"), (R2_HITS[-1] + 0.4, "1 : 1"), (T_SUPER + 0.5, "1 : 2"), (T_SUPER2 + 0.5, "2 : 2")]
CUTS = sorted(BND[1:NL] + [S[k][0] for k in PRE] + [T_VS, S[1][0] + dur(1) * 0.5, S[2][0] + dur(2) * 0.55, S[5][0] + dur(5) * 0.5, T_END])

''')
rep('kind = {"stock": "seoul", "apt": "local"}.get(kind, kind)', 'kind = {"stock": "new", "apt": "used"}.get(kind, kind)')
rep('col = STK if kind == "seoul" else APT\n    box', 'col = STK if kind == "new" else APT\n    box')
block('    if kind == "seoul":', '    face(d, R, cx, ey, kind, mood, s)', '''    def car(x0, y0, w, body, shine, old=False):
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
''')
rep('em = ("🏙️", "☕", "🚇", "🎭", "💼")[i] if kind in ("seoul", "stock") else ("🏡", "🌳", "☀️", "🚗", "🌾")[i]',
    'em = ("✨", "🚗", "🔑", "✨", "🎀")[i] if kind in ("new", "stock") else ("📈", "🚙", "💰", "📈", "🔧")[i]')
block('def hp_at(t):', 'def score_at', '''def hp_at(t):
    s_, a_ = 100.0, 100.0          # s_ = 신차 (red), a_ = 중고+주식 (blue)
    for x in R1_HITS: a_ -= 10 * ease_out((t - x) / 0.3)
    for x in R2_HITS: s_ -= 13 * ease_out((t - x) / 0.3)
    s_ -= 16 * ease_out((t - T_SUPER) / 0.4)
    a_ -= 16 * ease_out((t - T_SUPER2) / 0.4)
    return s_, a_

''')
rep('((0, sv, "RED · 서울 연봉 8천", STK), (1, av, "BLUE · 지방 연봉 5천", APT))', '((0, sv, "RED · 신차 5천", STK), (1, av, "BLUE · 중고 1천 + 주식 4천", APT))')
block('def sc0(fr, t):', 'def money_panel(', '''def sc0(fr, t):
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

''')
block('def sc1(fr, t):', 'def sc6(fr, t):', '''def checklist(fr, lt, y0, L, Rr, title=None):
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
    v = 4000 * 1.07 ** yrs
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

''')
rep('paste(fr, text_img("서울 VS 지방", 90,', 'paste(fr, text_img("만족 VS 미래", 90,')
block('def sc_end(fr, t):', 'SCENES = [', '''def sc_end(fr, t):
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

''')
rep('ROUNDS = {1: (1, "연봉 대결"), 2: (2, "주거비와 생활비"), 3: (3, "10년간 누적 저축액"), 4: (4, "삶의 질")}', 'ROUNDS = {1: (1, "승차감과 만족도"), 2: (2, "감가상각"), 3: (3, "주식 복리 효과"), 4: (4, "유지비와 수리비")}')
rep('i0, i1 = int(T_DARK * SR), int((T_WF[4] + 0.5) * SR); bgm[i0:i1] *= 0.3', 'i0, i1 = int(T_DARK * SR), int((S[5][0] + 1.2) * SR); bgm[i0:i1] *= 0.3')
block('    for j in range(5): add(sfx, paper, S[1][0] + 0.3 + j * 0.35, 0.3)', '    mix = np.tanh', '''    for j in range(6): add(sfx, coin, S[1][0] + 0.2 + j * 0.3, 0.12)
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
''')
for bad in ('서울', '지방', 'T_WF'):
    assert bad not in s, (bad, [l for l in s.split('\n') if bad in l][:3])
open('render52.py', 'w').write(s)
