s = open('render15.py').read()
def replace_block(start, end, new):
    global s
    a = s.index(start); b = s.index(end, a)
    s = s[:a] + new + s[b:]
def rep(a, b):
    global s
    assert a in s, a[:80]; s = s.replace(a, b)

rep('f"{D}/g6/n{i}.wav"', 'f"{D}/g7/n{i}.wav"')
rep('NL = 7', 'NL = 6')
rep('LDC = (245, 150, 60)     # 상가 (orange)', 'LDC = (225, 170, 70)     # 경매 (gold/wood)')
rep('EXC = (70, 210, 130)     # 배당 ETF (green)', 'EXC = (90, 170, 255)     # 저평가 가치주 (blue)')
replace_block('T_C = [S[1][0]', 'def last_hit', '''T_C = [S[1][0] + dur(1) * f for f in (0.45, 0.62, 0.8)]    # 가치주 combo -> 경매 (할인 없음)
T_A1 = S[2][0] + dur(2) * 0.42                               # 경매 펀치 (폭락) -> 가치주
T_CR = S[2][0] + dur(2) * 0.75                               # 폭락 blocks -> 가치주
T_V3 = S[3][0] + dur(3) * 0.35                               # 가치주 펀치 (양도세 70%) -> 경매
T_A3 = S[3][0] + dur(3) * 0.78                               # 경매 펀치 (토허제 면제) -> 가치주
T_FOLLOW = S[5][0] + dur(5) * 0.5
T_TAP = S[5][1] + 0.15
LAND_PUNCH = [T_A1, T_A3]        # 경매 punches
EXEC_PUNCH = T_C + [T_V3]        # 가치주 punches
ALL_HITS = LAND_PUNCH + EXEC_PUNCH + [T_CR]

def hp_at(t):
    l, e = 100.0, 100.0   # l = 경매, e = 가치주
    for tc in T_C: l -= 14 * ease_out((t - tc) / 0.25)
    e -= 26 * ease_out((t - T_A1) / 0.35)
    e -= 14 * ease_out((t - T_CR) / 0.35)
    l -= 10 * ease_out((t - T_V3) / 0.35)
    e -= 12 * ease_out((t - T_A3) / 0.35)
    return l, e

''')
rep('ts = EXEC_PUNCH + [T_TX] if who == "l" else LAND_PUNCH + [T_TX]', 'ts = EXEC_PUNCH if who == "l" else LAND_PUNCH + [T_CR]')
replace_block('def sprite(kind, face, facing):', 'def fighter(', '''def sprite(kind, face, facing):
    key = (kind, face, facing)
    if key in _char: return _char[key]
    s = SS
    Wc, Hc = 520 * s, 640 * s
    im = Image.new("RGBA", (Wc, Hc), (0, 0, 0, 0)); d = ImageDraw.Draw(im)
    cx = 260
    def R(*v): return tuple(int(x * s) for x in v)
    for lx in (-60, 60):
        d.rounded_rectangle(R(cx + lx - 22, 505, cx + lx + 22, 575), 10 * s, fill=(34, 30, 40))
        d.ellipse(R(cx + lx - 46, 552, cx + lx + 42, 592), fill=(25, 22, 30), outline=INK, width=4 * s)
        d.ellipse(R(cx + lx - 34, 558, cx + lx - 4, 572), fill=(90, 90, 110))
    if kind == "auc":   # house + gavel on the roof
        d.rectangle(R(cx + 75, 90, cx + 118, 175), fill=(120, 60, 40), outline=INK, width=6 * s)
        bm = Image.new("L", (Wc, Hc), 0)
        ImageDraw.Draw(bm).rounded_rectangle(R(cx - 150, 205, cx + 150, 525), 26 * s, fill=255)
        im.alpha_composite(shaded_fill(bm, (255, 235, 200), (215, 175, 120)))
        d = ImageDraw.Draw(im)
        d.rounded_rectangle(R(cx - 150, 205, cx + 150, 525), 26 * s, outline=INK, width=8 * s)
        rm = Image.new("L", (Wc, Hc), 0)
        pts = R(cx - 195, 225, cx, 55, cx + 195, 225)
        ImageDraw.Draw(rm).polygon(pts, fill=255)
        im.alpha_composite(shaded_fill(rm, (170, 100, 55), (110, 60, 30)))
        d = ImageDraw.Draw(im)
        d.line(list(pts) + [pts[0], pts[1]], fill=INK, width=8 * s, joint="curve")
        # gavel lying across roof peak
        d.polygon(R(cx - 20, 70, cx + 110, -5, cx + 120, 12, cx - 10, 88), fill=(150, 90, 45), outline=INK)
        d.rounded_rectangle(R(cx - 95, 30, cx + 5, 95), 14 * s, fill=(120, 65, 30), outline=INK, width=6 * s)
        d.rectangle(R(cx - 80, 30, cx - 66, 95), fill=(240, 190, 70))
        d.rectangle(R(cx - 26, 30, cx - 12, 95), fill=(240, 190, 70))
        plate, ey = "부동산 경매", 290
    else:               # value stock: monitor (chart drawn after flip)
        d.rounded_rectangle(R(cx - 30, 470, cx + 30, 510), 6 * s, fill=(70, 70, 85), outline=INK, width=5 * s)
        d.rounded_rectangle(R(cx - 170, 95, cx + 170, 478), 30 * s, fill=(45, 50, 65), outline=INK, width=8 * s)
        sm = Image.new("L", (Wc, Hc), 0)
        ImageDraw.Draw(sm).rounded_rectangle(R(cx - 148, 117, cx + 148, 456), 18 * s, fill=255)
        im.alpha_composite(shaded_fill(sm, (25, 45, 80), (10, 20, 40)))
        d = ImageDraw.Draw(im)
        plate, ey = "저평가 가치주", 300
    face_col = WHITE if kind == "val" else INK
    if face == "hurt":
        for ex in (-52, 52):
            for sg in (1, -1):
                d.line(R(cx + ex - 22, ey - 22 * sg, cx + ex + 22, ey + 22 * sg), fill=face_col, width=11 * s)
        d.ellipse(R(cx - 22, ey + 40, cx + 22, ey + 84), fill=(140, 20, 30), outline=face_col, width=5 * s)
        d.ellipse(R(cx + 92, ey - 50, cx + 114, ey - 20), fill=(120, 200, 255))
    elif face == "happy":
        for ex in (-52, 52):
            d.arc(R(cx + ex - 28, ey - 20, cx + ex + 28, ey + 30), 200, 340, fill=face_col, width=11 * s)
        d.chord(R(cx - 48, ey + 30, cx + 48, ey + 94), 0, 180, fill=(140, 20, 30), outline=face_col, width=5 * s)
    else:
        for ex in (-52, 52):
            d.ellipse(R(cx + ex - 27, ey - 22, cx + ex + 27, ey + 30), fill=WHITE, outline=INK, width=5 * s)
            px = cx + ex + 8
            d.ellipse(R(px - 12, ey - 2, px + 12, ey + 22), fill=INK)
            d.ellipse(R(px - 6, ey + 1, px, ey + 7), fill=WHITE)
            sg = 1 if ex < 0 else -1
            d.line(R(cx + ex - 33, ey - 40 - 12 * sg, cx + ex + 33, ey - 40 + 12 * sg), fill=face_col, width=12 * s)
        d.arc(R(cx - 40, ey + 30, cx + 40, ey + 80), 20, 160, fill=face_col, width=9 * s)
    if kind == "auc":
        for ex in (-100, 100):
            d.ellipse(R(cx + ex - 18, ey + 44, cx + ex + 18, ey + 64), fill=(255, 130, 130, 140))
    if facing < 0: im = im.transpose(Image.FLIP_LEFT_RIGHT)
    d = ImageDraw.Draw(im)
    if kind == "auc":   # red 경매 stamp (after flip so text reads correctly)
        d.rounded_rectangle(R(cx + 70, 225, cx + 145, 275), 8 * s, fill=(255, 255, 255, 220), outline=(220, 30, 40), width=4 * s)
        d.text(((cx + 108) * s, 250 * s), "경매", font=font(26 * s), fill=(220, 30, 40), anchor="mm")
    else:               # chart + price tag
        xs = [cx - 125, cx - 85, cx - 45, cx - 5, cx + 35, cx + 75, cx + 115]
        hs = [150, 175, 165, 200, 190, 215, 205]
        for i in range(len(xs) - 1):
            up = hs[i + 1] < hs[i]
            col = (60, 220, 130) if up else (240, 80, 80)
            d.rectangle(R(xs[i] + 8, min(hs[i], hs[i + 1]), xs[i] + 22, max(hs[i], hs[i + 1]) + 6), fill=col)
        d.line(R(*sum(([x + 15, h] for x, h in zip(xs, hs)), [])), fill=(255, 220, 90), width=4 * s)
        d.polygon(R(cx + 95, 90, cx + 175, 90, cx + 200, 125, cx + 175, 160, cx + 95, 160), fill=(255, 215, 60), outline=INK)
        d.ellipse(R(cx + 168, 118, cx + 182, 132), fill=INK)
        d.text(((cx + 135) * s, 112 * s), "저PBR", font=font(22 * s), fill=INK, anchor="mm")
        d.text(((cx + 135) * s, 141 * s), "SALE", font=font(22 * s), fill=(220, 30, 40), anchor="mm")
    d.rounded_rectangle(R(cx - 118, 412 if kind == "auc" else 400, cx + 118, 466 if kind == "auc" else 452), 14 * s, fill=(255, 255, 255, 240), outline=INK, width=4 * s)
    d.text((cx * s, (439 if kind == "auc" else 426) * s), plate, font=font(36 * s), fill=INK, anchor="mm")
    im = im.resize((520, 640), Image.LANCZOS)
    _char[key] = im
    return im

''')
rep('"부동산 링  EP.6"', '"부동산 링  EP.7"')
rep('((0, av, "상가 월세", LDC), (1, sv, "배당 ETF", EXC))', '((0, av, "부동산 경매", LDC), (1, sv, "저평가 가치주", EXC))')
replace_block('CAPS = [', 'def caption', '''CAPS = [
    "같은 1억, 부동산 경매 vs 저평가 가치주",
    "R1 진짜 싸게 사나? 서울 아파트 낙찰가율 100.1% · 전국 약 85%",
    "R2 변동성: 코스피 고점 9,114 → 4,968, 약 -45%",
    "R3 세금·규제: 경매 집 1년 내 매도 양도세 70% · 토지거래허가 면제",
    "시간·공부는 경매 · 소액·분산·유동성은 가치주 · 핵심은 가치보다 싸게!",
    "1 부동산 경매 · 2 저평가 가치주, 번호+이유 댓글로!",
]

''')
replace_block('def intro(fr, t):', 'def fighters(fr, t, k):', '''def intro(fr, t):
    lt = t - S[0][0]
    e = ease_out(lt / 0.35)
    paste(fr, text_img("싸게 사는 투자, 같은 1억!", 80, glow=(255, 190, 80)), W / 2, 285, pop(lt, 0.0), clamp01(lt / 0.1))
    if lt > 0.5:
        badge(fr, "싸게 vs 가치보다 싸게", W / 2, 385, 40, (160, 20, 30), WHITE, clamp01((lt - 0.5) / 0.15))
    for side in (0, 1):
        off = (1 - e) * (-W if side == 0 else W)
        if side == 0:
            poly = [(0 + off, 430), (W / 2 + 90 + off, 430), (W / 2 - 90 + off, 1390), (0 + off, 1390)]
            c0, c1, edge = (120, 80, 30), (40, 25, 8), LDC
        else:
            poly = [(W / 2 + 90 + off, 430), (W + off, 430), (W + off, 1390), (W / 2 - 90 + off, 1390)]
            c0, c1, edge = (25, 60, 130), (8, 18, 45), EXC
        m = Image.new("L", (W, H), 0); ImageDraw.Draw(m).polygon(poly, fill=235)
        g = vgrad(W, H, c0, c1).convert("RGBA"); g.putalpha(m); fr.alpha_composite(g)
        lay = Image.new("RGBA", (W, H), (0, 0, 0, 0))
        ImageDraw.Draw(lay).line(poly + [poly[0]], fill=edge + (255,), width=6); fr.alpha_composite(lay)
        cx = (285 if side == 0 else 795) + off
        if side == 0:
            paste(fr, text_img("부동산 경매", 76, fill=WHITE, stroke=5, stroke_fill=INK), cx, 530, 1, 1)
            paste(fr, text_img("1억", 160, glow=(255, 190, 80)), cx, 690, pop(lt, 0.3), 1)
            subs = ("실물을 싸게 낙찰", "+ 시세차익·임대")
        else:
            paste(fr, text_img("저평가 가치주", 72, fill=WHITE, stroke=5, stroke_fill=INK), cx, 530, 1, 1)
            paste(fr, text_img("1억", 160, fill=(200, 225, 255), stroke=6, stroke_fill=INK, glow=EXC), cx, 690, pop(lt, 0.55), 1)
            subs = ("기업가치보다 싸게", "+ 재평가·배당")
        paste(fr, text_img(subs[0], 44, fill=(235, 235, 235)), cx, 830, 1, clamp01((lt - 0.7) / 0.2))
        paste(fr, text_img(subs[1], 44, fill=(235, 235, 235)), cx, 888, 1, clamp01((lt - 0.8) / 0.2))
        if lt > 0.9:
            fighter(fr, cx, 1180, "auc" if side == 0 else "val", "angry", 1 if side == 0 else -1, 0, 0.45 * pop(lt, 0.9 + side * 0.1))
    tq = dur(0) * 0.5
    if 0.45 < lt < tq + 0.15:
        va = 1 - clamp01((lt - tq) / 0.15)
        star_burst(fr, W / 2, 1010, 110 * va, RED, 1, n=10, rot=lt * 2, outline=WHITE)
        paste(fr, text_img("VS", 110, fill=WHITE, stroke=6, stroke_fill=INK), W / 2, 1005, pop(lt, 0.45) * va, 1)
    if lt > tq:
        sh = math.sin(lt * 40) * 6 if lt - tq < 0.3 else 0
        paste(fr, text_img("누가 더 벌까?", 140, fill=WHITE, stroke=10, stroke_fill=RED, glow=(255, 40, 40)), W / 2 + sh, 1030,
              pop(lt, tq) * (1 + 0.04 * math.sin(lt * 12)), 1, rot=-4)
    note(fr, "※ 2026년 11월 공개 자료 기준 · 같은 1억이라도 물건·종목에 따라 결과는 천차만별", clamp01((lt - 1) / 0.3))

''')
replace_block('def fighters(fr, t, k):', 'def round_badge', '''def fighters(fr, t, k):
    bob = 12 * math.sin(t * 7)
    jx, wx = JX, WX
    if k == 1:
        e = ease_back((t - BND[1]) / 0.4)
        jx = -300 + (JX + 300) * e; wx = W + 300 - (W + 300 - WX) * e
    lp = max(punch_curve(t, x) for x in LAND_PUNCH)
    ep = max(punch_curve(t, x) for x in EXEC_PUNCH)
    ll, le = last_hit(t, "l"), last_hit(t, "e")
    lf = "hurt" if ll < 0.6 else "angry"
    ef = "hurt" if le < 0.8 else "angry"
    if k == 1 and t > T_C[2] + 0.5: ef = "happy"
    if k == 2 and t > T_CR + 0.5: lf = "happy"
    if k == 5: lf = ef = "happy"
    lsh = (random.uniform(-14, 14) if ll < 0.25 else 0) - 40 * max(0, 1 - ll / 0.3)
    esh = (random.uniform(-14, 14) if le < 0.25 else 0) + 40 * max(0, 1 - le / 0.3)
    fighter(fr, jx + lsh, CY + bob, "auc", lf, +1, lp, 1.0, rot=(7 if ll < 0.3 else 0))
    fighter(fr, wx + esh, CY - bob, "val", ef, -1, ep, 1.0, rot=(-7 if le < 0.3 else 0))
    for te in LAND_PUNCH: impact(fr, t, te, WX - 150, CY - 20)
    for te in EXEC_PUNCH: impact(fr, t, te, JX + 150, CY - 20)
    impact(fr, t, T_CR, wx, CY - 230, (255, 90, 60))
    drop_blocks(fr, t, T_CR, wx, CY - 240, "폭락", (40, 90, 220))

''')
replace_block('def overlay(fr, t, k):', '_av = {}', '''def overlay(fr, t, k):
    lt = t - S[k][0]; dk = dur(k)
    if k == 1:
        round_badge(fr, lt, "ROUND 1 · 진짜 싸게 사나?")
        card(fr, 566, "서울 아파트 낙찰가율 100.1% (15억 이하 103.6%)", LDC, (50, 30, 8), clamp01((lt - 0.25) / 0.15), 42)
        card(fr, 651, "전국 아파트 약 85% · 서울 낙찰률 21.8%", LDC, (50, 30, 8), clamp01((lt - dk * 0.45) / 0.15), 44)
        for i, (tc, tx) in enumerate(zip(T_C, ["할인 0%!", "경쟁 5.5대1!", "명도·수리비!"])):
            dmg(fr, t, tc + 0.03, tx, JX + 40, 770 + i * 90, RED, 62 + i * 4, rise=0)
        note(fr, "※ 지지옥션 2026년 10월 경매동향 · 낙찰가율 = 감정가 대비 낙찰가\\n※ 전국 아파트 경매 3,851건 → 2014년 3월 이후 최다 (물건은 많아요)", clamp01((lt - 0.3) / 0.3))
    elif k == 2:
        round_badge(fr, lt, "ROUND 2 · 변동성")
        card(fr, 566, "코스피 장중 최고 9,114 (6월) → 4,968 (11월 17일)", EXC, (10, 25, 60), clamp01((lt - 0.2) / 0.15), 42)
        card(fr, 651, "고점 대비 약 -45% · 하루 5% 넘게 움직인 날 40일", EXC, (10, 25, 60), clamp01((lt - dk * 0.4) / 0.15), 42)
        dmg(fr, t, T_A1 + 0.05, "-45% 폭락!", WX - 40, 820, (255, 210, 80), 84, rise=40)
        note(fr, "※ 밸류업 지수는 5월까지 코스피보다 21%p 더 올랐지만 이후 급락\\n※ 싼 주식이 계속 싼 '가치 함정'도 주의", clamp01((lt - 0.3) / 0.3))
    elif k == 3:
        round_badge(fr, lt, "ROUND 3 · 세금 & 규제")
        card(fr, 566, "경매 집 1년 내 매도 → 양도세 70% (2년 내 60%)", LDC, (50, 30, 8), clamp01((lt - 0.2) / 0.15), 42)
        card(fr, 651, "국내 주식: 소액주주 양도세 0 · 거래세 0.2%", EXC, (10, 25, 60), clamp01((lt - dk * 0.25) / 0.15), 42)
        card(fr, 736, "경매: 토지거래허가 면제 → 실거주 의무 없음", LDC, (50, 30, 8), clamp01((lt - dk * 0.65) / 0.15), 42)
        dmg(fr, t, T_V3 + 0.05, "양도세 70%!", JX + 50, 860, RED, 80, rise=30)
        dmg(fr, t, T_A3 + 0.05, "토허제 면제!", WX - 40, 860, (255, 210, 80), 78, rise=30)
        note(fr, "※ 주택 단기 양도세 기준 · 경락잔금대출은 수도권 6억 한도·6개월 내 전입 조건(2025년 대책)\\n※ 국내 주식 대주주 기준 50억 유지 · 증권거래세 2026년 0.20%", clamp01((lt - 0.3) / 0.3))
    elif k == 4:
        e = ease_out(lt / 0.3)
        rrect(fr, (50, 400 + (1 - e) * 60, 1030, 990), 36, (10, 10, 14, int(238 * e)), GOLD[1] + (int(255 * e),), 5)
        badge(fr, "심판 판정: 박빙!", W / 2, 465, 44, (160, 20, 30), WHITE, e)
        rows = [("시간 · 공부 · 실물", "부동산 경매", LDC, 0.3), ("소액 · 분산 · 빠른 매매", "저평가 가치주", EXC, dk * 0.3),
                ("진짜 기준", "가치보다 싸게!", GOLD[1], dk * 0.62), ("공통 함정", "권리분석 · 가치 함정", (200, 80, 80), dk * 0.8)]
        for i, (a_, b_, col, t0) in enumerate(rows):
            if lt < t0: continue
            y = 560 + i * 100
            rrect(fr, (80, y - 42, 1000, y + 42), 22, col + (60,), col + (255,), 3)
            im1 = text_img(a_, 38, fill=WHITE)
            fr.alpha_composite(im1, (100, int(y - im1.height / 2)))
            im2 = text_img(b_, 44 if len(b_) < 8 else 38, fill=WHITE, stroke=4, stroke_fill=INK)
            paste(fr, im2, 990 - im2.width / 2, y, pop(lt, t0), 1)
        note(fr, "※ 싸게 산 줄 알았는데 원래 가치가 낮았다면? 경매는 권리·하자, 주식은 실적 확인이 필수 · 투자 권유 아님", clamp01((lt - 0.5) / 0.3))
    elif k == 5:
        paste(fr, text_img("당신의 선택은?", 130, glow=(255, 190, 80)), W / 2, 500, pop(lt, 0), 1)
        for i, (num, x, col) in enumerate((("1", JX, LDC), ("2", WX, EXC))):
            t0 = 0.4 + i * 0.25
            if lt > t0:
                star_burst(fr, x, 680, 100, col, 1, n=10, rot=lt * 1.5 * (1 if i else -1))
                paste(fr, text_img(num, 130, fill=WHITE, stroke=7, stroke_fill=INK), x, 675, pop(lt, t0) * (1 + 0.07 * math.sin(lt * 9 + i * 3)), 1)
                paste(fr, emoji("🔨" if i == 0 else "📊", 96), x + 120, 620, pop(lt, t0 + 0.15), 1, rot=12 * math.sin(lt * 6 + i))
        if lt > 0.9:
            badge(fr, "번호 + 이유 댓글로!", W / 2, 820, 58, (160, 20, 30), WHITE, 1)

''')
rep('add(sfx, whistle, T_TX - 0.55, 0.4)', 'add(sfx, whistle, T_CR - 0.55, 0.4)')
rep('add(sfx, crowd, T_EZ + 0.1, 0.3)', 'add(sfx, crowd, T_A1 + 0.1, 0.3)')
rep('add(sfx, crowd, T_S2 + 0.1, 0.3)', 'add(sfx, crowd, T_A3 + 0.1, 0.3)')
rep('for k in (1, 2, 3, 4): add(sfx, bell, S[k][0] + 0.02, 0.45)', 'for k in (1, 2, 3): add(sfx, bell, S[k][0] + 0.02, 0.45)')
rep('add(sfx, bell, S[5][0] + 0.02, 0.4); add(sfx, bell, S[5][0] + 0.3, 0.35)', 'add(sfx, bell, S[4][0] + 0.02, 0.4); add(sfx, bell, S[4][0] + 0.3, 0.35)')
rep('add(sfx, crowd, S[5][0] + 0.2, 0.3)', 'add(sfx, crowd, S[4][0] + 0.2, 0.3)')
s = s.replace('mix15.wav', 'mix16.wav').replace('reel15.mp4', 'reel16.mp4').replace('p15_{s}', 'p16_{s}')
for bad in ('T_EZ', 'T_S1', 'T_S2', 'T_TX', '"shop"', '"etf"', 'S[6]'):
    assert bad not in s, (bad, [l for l in s.split('\n') if bad in l][:3])
open('render16.py', 'w').write(s)
