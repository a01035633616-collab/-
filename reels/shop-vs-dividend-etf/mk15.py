s = open('render14.py').read()
def replace_block(start, end, new):
    global s
    a = s.index(start); b = s.index(end, a)
    s = s[:a] + new + s[b:]
def rep(a, b):
    global s
    assert a in s, a[:80]; s = s.replace(a, b)

rep('f"{D}/g5/n{i}.wav"', 'f"{D}/g6/n{i}.wav"')
rep('LDC = (240, 185, 70)     # 매매 (gold)', 'LDC = (245, 150, 60)     # 상가 (orange)')
rep('EXC = (110, 190, 255)    # 전세 (sky blue)', 'EXC = (70, 210, 130)     # 배당 ETF (green)')
replace_block('T_C = [S[1][0]', 'def last_hit', '''T_C = [S[1][0] + dur(1) * f for f in (0.35, 0.5, 0.65)]    # ETF combo -> 상가 (취득세·공실·관리비)
T_EZ = S[2][0] + dur(2) * 0.4                                # ETF 펀치 (관리 제로) -> 상가
T_S1 = S[3][0] + dur(3) * 0.3                                # 상가 펀치 (하락장) -> ETF
T_S2 = S[3][0] + dur(3) * 0.72                               # 상가 펀치 (레버리지·임대료) -> ETF
T_TX = S[4][0] + dur(4) * 0.5                                # 세금 blocks -> 둘 다
T_FOLLOW = S[6][0] + dur(6) * 0.5
T_TAP = S[6][1] + 0.15
LAND_PUNCH = [T_S1, T_S2]        # 상가 punches
EXEC_PUNCH = T_C + [T_EZ]        # ETF punches
ALL_HITS = LAND_PUNCH + EXEC_PUNCH + [T_TX]

def hp_at(t):
    l, e = 100.0, 100.0   # l = 상가, e = ETF
    for tc in T_C: l -= 12 * ease_out((t - tc) / 0.25)
    l -= 12 * ease_out((t - T_EZ) / 0.35)
    e -= 20 * ease_out((t - T_S1) / 0.35)
    e -= 16 * ease_out((t - T_S2) / 0.35)
    l -= 4 * ease_out((t - T_TX) / 0.35)
    e -= 16 * ease_out((t - T_TX) / 0.35)
    return l, e

''')
rep('ts = EXEC_PUNCH + [T_DN] if who == "l" else LAND_PUNCH + [T_BZ]', 'ts = EXEC_PUNCH + [T_TX] if who == "l" else LAND_PUNCH + [T_TX]')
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
    if kind == "shop":   # storefront: sign board, striped awning, glass front
        bm = Image.new("L", (Wc, Hc), 0)
        ImageDraw.Draw(bm).rectangle(R(cx - 160, 150, cx + 160, 525), fill=255)
        im.alpha_composite(shaded_fill(bm, (255, 240, 215), (215, 185, 150)))
        d = ImageDraw.Draw(im)
        d.rectangle(R(cx - 175, 92, cx + 175, 150), fill=(60, 50, 45), outline=INK, width=6 * s)
        d.text((cx * s, 121 * s), "상가 임대", font=font(38 * s), fill=(255, 215, 120), anchor="mm")
        for i in range(8):   # awning stripes
            x0 = cx - 175 + i * 43.75
            d.polygon(R(x0, 150, x0 + 43.75, 150, x0 + 43.75 + 6, 205, x0 + 6, 205), fill=(230, 60, 55) if i % 2 == 0 else (255, 250, 245))
        d.line(R(cx - 175, 150, cx + 175, 150), fill=INK, width=5 * s)
        for i in range(8):
            x0 = cx - 175 + i * 43.75 + 6
            d.chord(R(x0, 186, x0 + 43.75, 222), 0, 180, fill=(230, 60, 55) if i % 2 == 0 else (255, 250, 245), outline=INK, width=3 * s)
        d.rounded_rectangle(R(cx - 140, 225, cx + 140, 410), 10 * s, fill=(200, 230, 245), outline=INK, width=5 * s)
        d.line(R(cx - 118, 245, cx - 70, 290), fill=(255, 255, 255), width=6 * s)
        d.rectangle(R(cx - 160, 150, cx + 160, 525), outline=INK, width=8 * s)
        plate, ey = "상가 월세", 300
    else:                # dividend ETF: monitor with up-chart + coin stack
        d.rounded_rectangle(R(cx - 30, 470, cx + 30, 510), 6 * s, fill=(70, 70, 85), outline=INK, width=5 * s)
        d.rounded_rectangle(R(cx - 170, 95, cx + 170, 478), 30 * s, fill=(45, 50, 65), outline=INK, width=8 * s)
        sm = Image.new("L", (Wc, Hc), 0)
        ImageDraw.Draw(sm).rounded_rectangle(R(cx - 148, 117, cx + 148, 456), 18 * s, fill=255)
        im.alpha_composite(shaded_fill(sm, (25, 45, 80), (10, 20, 40)))
        d = ImageDraw.Draw(im)
        for k in range(4):   # coin stack (right bottom outside screen)
            y = 470 - k * 16
            d.ellipse(R(cx + 150, y - 10, cx + 210, y + 12), fill=(255, 205, 70), outline=INK, width=3 * s)
        plate, ey = "배당 ETF", 300
    face_col = WHITE if kind == "etf" else INK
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
    if kind == "shop":
        for ex in (-100, 100):
            d.ellipse(R(cx + ex - 18, ey + 44, cx + ex + 18, ey + 64), fill=(255, 130, 130, 140))
    if facing < 0: im = im.transpose(Image.FLIP_LEFT_RIGHT)
    d = ImageDraw.Draw(im)
    if kind == "etf":   # chart drawn after flip so it always rises left -> right
            xs = [cx - 125, cx - 85, cx - 45, cx - 5, cx + 35, cx + 75, cx + 115]
            hs = [205, 190, 198, 172, 178, 150, 138]
            for i in range(len(xs) - 1):
                up = hs[i + 1] < hs[i]
                col = (60, 220, 130) if up else (240, 80, 80)
                d.rectangle(R(xs[i] + 8, min(hs[i], hs[i + 1]), xs[i] + 22, max(hs[i], hs[i + 1]) + 6), fill=col)
            d.line(R(*sum(([x + 15, h] for x, h in zip(xs, hs)), [])), fill=(255, 220, 90), width=4 * s)
            d.text(((cx - 95) * s, 140 * s), "배당", font=font(26 * s), fill=(255, 220, 90), anchor="mm")
    d.rounded_rectangle(R(cx - 105, 412 if kind == "shop" else 400, cx + 105, 466 if kind == "shop" else 452), 14 * s, fill=(255, 255, 255, 240), outline=INK, width=4 * s)
    d.text((cx * s, (439 if kind == "shop" else 426) * s), plate, font=font(40 * s), fill=INK, anchor="mm")
    im = im.resize((520, 640), Image.LANCZOS)
    _char[key] = im
    return im

''')
rep('"부동산 링  EP.5"', '"부동산 링  EP.6"')
rep('((0, av, "매매 (집 사기)", LDC), (1, sv, "전세 살기", EXC))', '((0, av, "상가 월세", LDC), (1, sv, "배당 ETF", EXC))')
replace_block('CAPS = [', 'def caption', '''CAPS = [
    "똑같은 5억(무대출), 상가 월세 vs 배당 ETF",
    "R1 세후 월수입: 상가 약 70~107만 vs 배당 ETF 약 102~141만",
    "R2 귀찮음: ETF 공실·관리 0 vs 상가 공실률 13.7%",
    "R3 상가의 반격: 하락장 ETF 원금 출렁 · 상가는 임대료 인상·레버리지",
    "R4 세금 함정: 금융소득 2천만 초과 종합과세 · 상가 임대소득도 종합과세",
    "편하게 꾸준히는 배당 ETF · 실물과 레버리지는 상가 · 핵심은 세후!",
    "1 상가 월세 · 2 배당 ETF, 번호+이유 댓글로!",
]

''')
replace_block('def intro(fr, t):', 'def fighters(fr, t, k):', '''def intro(fr, t):
    lt = t - S[0][0]
    e = ease_out(lt / 0.35)
    paste(fr, text_img("똑같은 5억 (무대출)", 84, glow=(255, 190, 80)), W / 2, 285, pop(lt, 0.0), clamp01(lt / 0.1))
    if lt > 0.5:
        badge(fr, "세전 말고 세후로!", W / 2, 385, 40, (160, 20, 30), WHITE, clamp01((lt - 0.5) / 0.15))
    for side in (0, 1):
        off = (1 - e) * (-W if side == 0 else W)
        if side == 0:
            poly = [(0 + off, 430), (W / 2 + 90 + off, 430), (W / 2 - 90 + off, 1390), (0 + off, 1390)]
            c0, c1, edge = (130, 70, 25), (40, 20, 8), LDC
        else:
            poly = [(W / 2 + 90 + off, 430), (W + off, 430), (W + off, 1390), (W / 2 - 90 + off, 1390)]
            c0, c1, edge = (20, 95, 60), (6, 30, 20), EXC
        m = Image.new("L", (W, H), 0); ImageDraw.Draw(m).polygon(poly, fill=235)
        g = vgrad(W, H, c0, c1).convert("RGBA"); g.putalpha(m); fr.alpha_composite(g)
        lay = Image.new("RGBA", (W, H), (0, 0, 0, 0))
        ImageDraw.Draw(lay).line(poly + [poly[0]], fill=edge + (255,), width=6); fr.alpha_composite(lay)
        cx = (285 if side == 0 else 795) + off
        if side == 0:
            paste(fr, text_img("상가 월세", 80, fill=WHITE, stroke=5, stroke_fill=INK), cx, 530, 1, 1)
            paste(fr, text_img("5억", 160, glow=(255, 190, 80)), cx, 690, pop(lt, 0.3), 1)
            subs = ("세전 연 3~4%면", "월 125~167만?")
        else:
            paste(fr, text_img("배당 ETF", 80, fill=WHITE, stroke=5, stroke_fill=INK), cx, 530, 1, 1)
            paste(fr, text_img("5억", 160, fill=(180, 255, 210), stroke=6, stroke_fill=INK, glow=EXC), cx, 690, pop(lt, 0.55), 1)
            subs = ("세전 연 3~4%면", "월 125~167만?")
        paste(fr, text_img(subs[0], 44, fill=(235, 235, 235)), cx, 830, 1, clamp01((lt - 0.7) / 0.2))
        paste(fr, text_img(subs[1], 50, fill=WHITE, stroke=3, stroke_fill=INK), cx, 890, 1, clamp01((lt - 0.8) / 0.2))
        if lt > 0.9:
            fighter(fr, cx, 1180, "shop" if side == 0 else "etf", "angry", 1 if side == 0 else -1, 0, 0.45 * pop(lt, 0.9 + side * 0.1))
    tq = dur(0) * 0.5
    if 0.45 < lt < tq + 0.15:
        va = 1 - clamp01((lt - tq) / 0.15)
        star_burst(fr, W / 2, 1010, 110 * va, RED, 1, n=10, rot=lt * 2, outline=WHITE)
        paste(fr, text_img("VS", 110, fill=WHITE, stroke=6, stroke_fill=INK), W / 2, 1005, pop(lt, 0.45) * va, 1)
    if lt > tq:
        sh = math.sin(lt * 40) * 6 if lt - tq < 0.3 else 0
        paste(fr, text_img("진짜 월수입은?", 130, fill=WHITE, stroke=10, stroke_fill=RED, glow=(255, 40, 40)), W / 2 + sh, 1030,
              pop(lt, tq) * (1 + 0.04 * math.sin(lt * 12)), 1, rot=-4)
    note(fr, "※ 세전 단순 계산: 5억 × 연 3~4% = 월 125~167만 원 · 하지만 세금·비용을 빼면?", clamp01((lt - 1) / 0.3))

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
    if k in (1, 2) and t > T_C[2] + 0.5 and le > 0.8: ef = "happy"
    if k == 3 and t > T_S2 + 0.5: lf = "happy"
    if k == 6: lf = ef = "happy"
    lsh = (random.uniform(-14, 14) if ll < 0.25 else 0) - 40 * max(0, 1 - ll / 0.3)
    esh = (random.uniform(-14, 14) if le < 0.25 else 0) + 40 * max(0, 1 - le / 0.3)
    fighter(fr, jx + lsh, CY + bob, "shop", lf, +1, lp, 1.0, rot=(7 if ll < 0.3 else 0))
    fighter(fr, wx + esh, CY - bob, "etf", ef, -1, ep, 1.0, rot=(-7 if le < 0.3 else 0))
    for te in LAND_PUNCH: impact(fr, t, te, WX - 150, CY - 20)
    for te in EXEC_PUNCH: impact(fr, t, te, JX + 150, CY - 20)
    impact(fr, t, T_TX, jx, CY - 230, (255, 90, 60))
    impact(fr, t, T_TX, wx, CY - 230, (255, 90, 60))
    drop_blocks(fr, t, T_TX, jx, CY - 240, "세금", (200, 40, 50))
    drop_blocks(fr, t, T_TX, wx, CY - 240, "세금", (200, 40, 50))

''')
replace_block('def overlay(fr, t, k):', '_av = {}', '''def overlay(fr, t, k):
    lt = t - S[k][0]; dk = dur(k)
    if k == 1:
        round_badge(fr, lt, "ROUND 1 · 세후 월수입")
        card(fr, 566, "상가  취득세 4.6%·공실·관리비·세금 → 월 약 70~107만", LDC, (50, 25, 8), clamp01((lt - 0.25) / 0.15), 40)
        card(fr, 651, "배당 ETF  배당세 15.4% → 월 약 102~141만", EXC, (8, 40, 24), clamp01((lt - dk * 0.55) / 0.15), 42)
        for i, (tc, tx) in enumerate(zip(T_C, ["취득세 4.6%!", "공실!", "관리비!"])):
            dmg(fr, t, tc + 0.03, tx, JX + 40, 770 + i * 90, RED, 62 + i * 4, rise=0)
        note(fr, "※ 상가: 소득수익률 약 2.1%(부동산원 3분기 소규모 상가 연환산)~표면 4%(공실·관리 20% 차감), 임대소득세 약 15% 가정\\n※ ETF: 미국배당다우존스 최근 1년 분배율 약 2.9%~4% 가정 · 배당소득세 15.4%", clamp01((lt - 0.3) / 0.3))
    elif k == 2:
        round_badge(fr, lt, "ROUND 2 · 귀찮음")
        card(fr, 566, "배당 ETF  공실 0 · 관리 0 · 클릭 한 번에 매도", EXC, (8, 40, 24), clamp01((lt - 0.2) / 0.15), 44)
        card(fr, 651, "상가  전국 일반 상가 공실률 13.7% (서울 9.6%)", LDC, (50, 25, 8), clamp01((lt - dk * 0.55) / 0.15), 44)
        dmg(fr, t, T_EZ + 0.05, "관리 제로!", JX + 60, 830, (255, 210, 80), 80, rise=40)
        note(fr, "※ 공실률: 한국부동산원 2026년 3분기 일반 상가 (중대형 14.7% · 소규모 8.7%)", clamp01((lt - 0.3) / 0.3))
    elif k == 3:
        round_badge(fr, lt, "ROUND 3 · 상가의 반격")
        card(fr, 566, "하락장엔 ETF 원금도 출렁 (2022년 S&P500 약 -18%)", EXC, (8, 40, 24), clamp01((lt - 0.2) / 0.15), 42)
        card(fr, 651, "상가  임대료 인상 가능 · 대출 레버리지 가능", LDC, (50, 25, 8), clamp01((lt - dk * 0.5) / 0.15), 44)
        dmg(fr, t, T_S1 + 0.05, "원금 출렁!", WX - 40, 820, (255, 210, 80), 80, rise=40)
        dmg(fr, t, T_S2 + 0.05, "레버리지!", WX - 40, 900, (255, 210, 80), 76, rise=30)
        note(fr, "※ 단, 상가도 시세 하락·매도 어려움(환금성) 위험이 있고, 임대료 인상은 갱신 시 5% 상한", clamp01((lt - 0.3) / 0.3))
    elif k == 4:
        round_badge(fr, lt, "ROUND 4 · 세금 함정")
        card(fr, 566, "배당 등 금융소득 연 2천만 원 초과 → 종합과세", EXC, (8, 40, 24), clamp01((lt - 0.2) / 0.15), 42)
        card(fr, 651, "건보 피부양자: 소득 2천만 원 넘으면 탈락 위험", (200, 80, 80), (50, 10, 10), clamp01((lt - dk * 0.3) / 0.15), 42)
        card(fr, 736, "상가 임대소득도 종합과세 + 건보료", LDC, (50, 25, 8), clamp01((lt - dk * 0.65) / 0.15), 42)
        note(fr, "※ 5억 × 4% = 연 2,000만 원 → 딱 경계선! · 절세 팁: ISA(비과세 200만·초과분 9.9%)·연금계좌", clamp01((lt - 0.3) / 0.3))
    elif k == 5:
        e = ease_out(lt / 0.3)
        rrect(fr, (50, 400 + (1 - e) * 60, 1030, 990), 36, (10, 10, 14, int(238 * e)), GOLD[1] + (int(255 * e),), 5)
        badge(fr, "심판 판정: 박빙!", W / 2, 465, 44, (160, 20, 30), WHITE, e)
        rows = [("편하게 · 꾸준히 · 소액", "배당 ETF", EXC, 0.3), ("실물 · 레버리지 · 임대료 인상", "상가", LDC, dk * 0.3),
                ("세후 월수입", "ETF 근소 우세", EXC, dk * 0.55), ("핵심 체크", "세후 · 공실 · 성향", GOLD[1], dk * 0.75)]
        for i, (a_, b_, col, t0) in enumerate(rows):
            if lt < t0: continue
            y = 560 + i * 100
            rrect(fr, (80, y - 42, 1000, y + 42), 22, col + (60,), col + (255,), 3)
            im1 = text_img(a_, 38, fill=WHITE)
            fr.alpha_composite(im1, (100, int(y - im1.height / 2)))
            im2 = text_img(b_, 46 if len(b_) < 8 else 38, fill=WHITE, stroke=4, stroke_fill=INK)
            paste(fr, im2, 990 - im2.width / 2, y, pop(lt, t0), 1)
        note(fr, "※ 단순 시뮬레이션 · 상가 입지·임대료, ETF 종류(커버드콜 등)에 따라 결과가 크게 달라져요 · 투자 권유 아님", clamp01((lt - 0.5) / 0.3))
    elif k == 6:
        paste(fr, text_img("당신의 선택은?", 130, glow=(255, 190, 80)), W / 2, 500, pop(lt, 0), 1)
        for i, (num, x, col) in enumerate((("1", JX, LDC), ("2", WX, EXC))):
            t0 = 0.4 + i * 0.25
            if lt > t0:
                star_burst(fr, x, 680, 100, col, 1, n=10, rot=lt * 1.5 * (1 if i else -1))
                paste(fr, text_img(num, 130, fill=WHITE, stroke=7, stroke_fill=INK), x, 675, pop(lt, t0) * (1 + 0.07 * math.sin(lt * 9 + i * 3)), 1)
                paste(fr, emoji("🏪" if i == 0 else "📈", 96), x + 120, 620, pop(lt, t0 + 0.15), 1, rot=12 * math.sin(lt * 6 + i))
        if lt > 0.9:
            badge(fr, "번호 + 이유 댓글로!", W / 2, 820, 58, (160, 20, 30), WHITE, 1)

''')
rep('add(sfx, whistle, T_DN - 0.55, 0.35); add(sfx, whistle, T_BZ - 0.55, 0.35); add(sfx, boing, T_FC, 0.4)', 'add(sfx, whistle, T_TX - 0.55, 0.4)')
rep('add(sfx, crowd, T_UP + 0.1, 0.3)', 'add(sfx, crowd, T_EZ + 0.1, 0.3)')
rep('add(sfx, crowd, T_JS + 0.1, 0.3)', 'add(sfx, crowd, T_S2 + 0.1, 0.3)')
s = s.replace('mix14.wav', 'mix15.wav').replace('reel14.mp4', 'reel15.mp4').replace('p14_{s}', 'p15_{s}')
for bad in ('T_UP', 'T_DN', 'T_JS', 'T_BZ', 'T_FC', '"buy"', '"rent"'):
    assert bad not in s, (bad, [l for l in s.split('\n') if bad in l][:3])
open('render15.py', 'w').write(s)
