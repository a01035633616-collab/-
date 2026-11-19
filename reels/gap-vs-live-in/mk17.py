s = open('render16.py').read()
def replace_block(start, end, new):
    global s
    a = s.index(start); b = s.index(end, a)
    s = s[:a] + new + s[b:]
def rep(a, b):
    global s
    assert a in s, a[:80]; s = s.replace(a, b)

rep('f"{D}/g7/n{i}.wav"', 'f"{D}/g8/n{i}.wav"')
rep('LDC = (225, 170, 70)     # 경매 (gold/wood)', 'LDC = (240, 175, 60)     # 갭투자 (gold)')
rep('EXC = (90, 170, 255)     # 저평가 가치주 (blue)', 'EXC = (110, 195, 255)    # 실거주 (sky blue)')
replace_block('T_C = [S[1][0]', 'def last_hit', '''T_G1 = [S[1][0] + dur(1) * f for f in (0.33, 0.48)]          # 갭 combo -> 실거주 (수익률)
T_L1 = S[1][0] + dur(1) * 0.85                               # 실거주 반격 (대출 쓰면 똑같다) -> 갭
T_G2 = [S[2][0] + dur(2) * f for f in (0.48, 0.82)]          # 갭 연타 (이자 0 빚, DSR 무관) -> 실거주
T_TB = S[3][0] + dur(3) * 0.38                               # 토허제 blocks -> 갭
T_L3 = S[3][0] + dur(3) * 0.8                                # 실거주 펀치 (비과세) -> 갭
T_FOLLOW = S[5][0] + dur(5) * 0.5
T_TAP = S[5][1] + 0.15
T_C = T_G1                       # (used by legacy sound cue)
LAND_PUNCH = T_G1 + T_G2         # 갭투자 punches
EXEC_PUNCH = [T_L1, T_L3]        # 실거주 punches
ALL_HITS = LAND_PUNCH + EXEC_PUNCH + [T_TB]

def hp_at(t):
    l, e = 100.0, 100.0   # l = 갭투자, e = 실거주
    for tg in T_G1: e -= 10 * ease_out((t - tg) / 0.25)
    l -= 12 * ease_out((t - T_L1) / 0.35)
    for tg in T_G2: e -= 16 * ease_out((t - tg) / 0.3)
    l -= 20 * ease_out((t - T_TB) / 0.35)
    l -= 20 * ease_out((t - T_L3) / 0.35)
    return l, e

''')
rep('ts = EXEC_PUNCH if who == "l" else LAND_PUNCH + [T_CR]', 'ts = EXEC_PUNCH + [T_TB] if who == "l" else LAND_PUNCH')
# sprite: replace auction / value branches with gap / live houses
a = s.index('    if kind == "auc":   # house + gavel on the roof'); b = s.index('    face_col = WHITE if kind == "val" else INK')
s = s[:a] + '''    if kind == "gap":
        body0, body1, roof0, roof1 = (255, 235, 175), (220, 170, 80), (215, 120, 50), (150, 75, 30)
    else:
        body0, body1, roof0, roof1 = (225, 242, 255), (135, 185, 235), (70, 95, 160), (40, 55, 105)
    d.rectangle(R(cx + 75, 90, cx + 118, 175), fill=roof1, outline=INK, width=6 * s)
    bm = Image.new("L", (Wc, Hc), 0)
    ImageDraw.Draw(bm).rounded_rectangle(R(cx - 150, 205, cx + 150, 525), 26 * s, fill=255)
    im.alpha_composite(shaded_fill(bm, body0, body1))
    d = ImageDraw.Draw(im)
    d.rounded_rectangle(R(cx - 150, 205, cx + 150, 525), 26 * s, outline=INK, width=8 * s)
    rm = Image.new("L", (Wc, Hc), 0)
    pts = R(cx - 195, 225, cx, 55, cx + 195, 225)
    ImageDraw.Draw(rm).polygon(pts, fill=255)
    im.alpha_composite(shaded_fill(rm, roof0, roof1))
    d = ImageDraw.Draw(im)
    d.line(list(pts) + [pts[0], pts[1]], fill=INK, width=8 * s, joint="curve")
    if kind == "gap":   # coin stack on the roof peak
        for k in range(5):
            y = 58 - k * 15
            d.ellipse(R(cx - 38, y - 10, cx + 38, y + 12), fill=(255, 205, 70), outline=INK, width=3 * s)
        plate, ey = "갭투자", 295
    else:               # attic window with a family inside
        d.ellipse(R(cx - 48, 110, cx + 48, 200), fill=(255, 235, 170), outline=INK, width=5 * s)
        for hx, hr, by in ((-22, 11, 182), (22, 11, 182), (0, 8, 186)):
            d.ellipse(R(cx + hx - hr, by - 38 - hr, cx + hx + hr, by - 38 + hr), fill=(90, 60, 50))
            d.rounded_rectangle(R(cx + hx - hr - 3, by - 26, cx + hx + hr + 3, by), 6 * s, fill=(230, 90, 80))
        plate, ey = "실거주", 295
''' + s[b:]
rep('    face_col = WHITE if kind == "val" else INK', '    face_col = INK')
rep('''    if kind == "auc":
        for ex in (-100, 100):''', '''    if True:
        for ex in (-100, 100):''')
a = s.index('    if kind == "auc":   # red 경매 stamp'); b = s.index('    d.rounded_rectangle(R(cx - 118, 412 if kind == "auc"')
s = s[:a] + '''    if kind == "gap":   # tenant tag (after flip so text reads correctly)
        d.rounded_rectangle(R(cx + 62, 222, cx + 146, 266), 8 * s, fill=(255, 255, 255, 230), outline=(200, 120, 30), width=4 * s)
        d.text(((cx + 104) * s, 244 * s), "세입자", font=font(24 * s), fill=(160, 90, 20), anchor="mm")
''' + s[b:]
rep('d.rounded_rectangle(R(cx - 118, 412 if kind == "auc" else 400, cx + 118, 466 if kind == "auc" else 452)',
    'd.rounded_rectangle(R(cx - 100, 412, cx + 100, 466)')
rep('d.text((cx * s, (439 if kind == "auc" else 426) * s), plate, font=font(36 * s), fill=INK, anchor="mm")',
    'd.text((cx * s, 439 * s), plate, font=font(40 * s), fill=INK, anchor="mm")')
rep('"부동산 링  EP.7"', '"부동산 링  EP.8"')
rep('((0, av, "부동산 경매", LDC), (1, sv, "저평가 가치주", EXC))', '((0, av, "전세 끼고 (갭투자)", LDC), (1, sv, "실거주", EXC))')
replace_block('CAPS = [', 'def caption', '''CAPS = [
    "똑같은 8억 아파트, 전세 끼고 사기 vs 실거주로 사기",
    "R1 수익률: +10%면 갭 26.7% · 실거주도 대출 5억이면 26.7% (같아요!)",
    "R2 빚의 비용: 대출이자 연 약 2,440만 vs 내 집 월세 연 약 1,750만",
    "R3 규제: 서울 전역 토지거래허가구역 → 갭투자 사실상 금지 · 실거주 비과세",
    "서울은 실거주 · 규제 밖은 대출 어려우면 갭, 금리 감당되면 실거주",
    "1 갭투자 · 2 실거주, 번호+이유 댓글로!",
]

''')
replace_block('def intro(fr, t):', 'def fighters(fr, t, k):', '''def intro(fr, t):
    lt = t - S[0][0]
    e = ease_out(lt / 0.35)
    paste(fr, text_img("똑같은 8억 아파트", 84, glow=(255, 190, 80)), W / 2, 285, pop(lt, 0.0), clamp01(lt / 0.1))
    if lt > 0.5:
        badge(fr, "같은 내 돈 3억으로 비교", W / 2, 385, 40, (160, 20, 30), WHITE, clamp01((lt - 0.5) / 0.15))
    for side in (0, 1):
        off = (1 - e) * (-W if side == 0 else W)
        if side == 0:
            poly = [(0 + off, 430), (W / 2 + 90 + off, 430), (W / 2 - 90 + off, 1390), (0 + off, 1390)]
            c0, c1, edge = (130, 90, 25), (40, 26, 8), LDC
        else:
            poly = [(W / 2 + 90 + off, 430), (W + off, 430), (W + off, 1390), (W / 2 - 90 + off, 1390)]
            c0, c1, edge = (30, 70, 130), (8, 20, 45), EXC
        m = Image.new("L", (W, H), 0); ImageDraw.Draw(m).polygon(poly, fill=235)
        g = vgrad(W, H, c0, c1).convert("RGBA"); g.putalpha(m); fr.alpha_composite(g)
        lay = Image.new("RGBA", (W, H), (0, 0, 0, 0))
        ImageDraw.Draw(lay).line(poly + [poly[0]], fill=edge + (255,), width=6); fr.alpha_composite(lay)
        cx = (285 if side == 0 else 795) + off
        if side == 0:
            paste(fr, text_img("전세 끼고", 80, fill=WHITE, stroke=5, stroke_fill=INK), cx, 530, 1, 1)
            paste(fr, text_img("8억", 160, glow=(255, 190, 80)), cx, 690, pop(lt, 0.3), 1)
            subs = ("전세 5억 + 내 돈 3억", "세입자가 거주")
        else:
            paste(fr, text_img("실거주", 80, fill=WHITE, stroke=5, stroke_fill=INK), cx, 530, 1, 1)
            paste(fr, text_img("8억", 160, fill=(200, 230, 255), stroke=6, stroke_fill=INK, glow=EXC), cx, 690, pop(lt, 0.55), 1)
            subs = ("대출 5억 + 내 돈 3억", "내가 거주")
        paste(fr, text_img(subs[0], 42, fill=(235, 235, 235)), cx, 830, 1, clamp01((lt - 0.7) / 0.2))
        paste(fr, text_img(subs[1], 44, fill=(235, 235, 235)), cx, 888, 1, clamp01((lt - 0.8) / 0.2))
        if lt > 0.9:
            fighter(fr, cx, 1180, "gap" if side == 0 else "live", "angry", 1 if side == 0 else -1, 0, 0.45 * pop(lt, 0.9 + side * 0.1))
    tq = dur(0) * 0.5
    if 0.45 < lt < tq + 0.15:
        va = 1 - clamp01((lt - tq) / 0.15)
        star_burst(fr, W / 2, 1010, 110 * va, RED, 1, n=10, rot=lt * 2, outline=WHITE)
        paste(fr, text_img("VS", 110, fill=WHITE, stroke=6, stroke_fill=INK), W / 2, 1005, pop(lt, 0.45) * va, 1)
    if lt > tq:
        sh = math.sin(lt * 40) * 6 if lt - tq < 0.3 else 0
        paste(fr, text_img("누가 더 남을까?", 130, fill=WHITE, stroke=10, stroke_fill=RED, glow=(255, 40, 40)), W / 2 + sh, 1030,
              pop(lt, tq) * (1 + 0.04 * math.sin(lt * 12)), 1, rot=-4)
    note(fr, "※ 실거주를 '내 돈 8억'으로 보면 착시! 대출 5억을 쓰면 갭투자와 같은 내 돈 3억이에요", clamp01((lt - 1) / 0.3))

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
    if k == 2 and t > T_G2[1] + 0.5: lf = "happy"
    if k == 3 and t > T_L3 + 0.5: ef = "happy"
    if k == 5: lf = ef = "happy"
    lsh = (random.uniform(-14, 14) if ll < 0.25 else 0) - 40 * max(0, 1 - ll / 0.3)
    esh = (random.uniform(-14, 14) if le < 0.25 else 0) + 40 * max(0, 1 - le / 0.3)
    fighter(fr, jx + lsh, CY + bob, "gap", lf, +1, lp, 1.0, rot=(7 if ll < 0.3 else 0))
    fighter(fr, wx + esh, CY - bob, "live", ef, -1, ep, 1.0, rot=(-7 if le < 0.3 else 0))
    for te in LAND_PUNCH: impact(fr, t, te, WX - 150, CY - 20)
    for te in EXEC_PUNCH: impact(fr, t, te, JX + 150, CY - 20)
    impact(fr, t, T_TB, jx, CY - 230, (255, 90, 60))
    drop_blocks(fr, t, T_TB, jx, CY - 240, "토허제", (200, 40, 50))

''')
replace_block('def overlay(fr, t, k):', '_av = {}', '''def overlay(fr, t, k):
    lt = t - S[k][0]; dk = dur(k)
    if k == 1:
        round_badge(fr, lt, "ROUND 1 · 수익률 착시")
        card(fr, 566, "집값 +10%(8천만) → 갭투자 내 돈 3억 기준 +26.7%", LDC, (50, 35, 8), clamp01((lt - 0.2) / 0.15), 42)
        card(fr, 651, "실거주도 대출 5억이면 내 돈 3억 → +26.7% (같아요!)", EXC, (10, 30, 60), clamp01((lt - dk * 0.6) / 0.15), 40)
        for i, (tg, tx) in enumerate(zip(T_G1, ["+26.7%!", "내 돈 3억!"])):
            dmg(fr, t, tg + 0.03, tx, WX - 40, 790 + i * 90, (255, 210, 80), 72, rise=0)
        dmg(fr, t, T_L1 + 0.05, "대출 쓰면 똑같다!", JX + 70, 860, (150, 210, 255), 66, rise=30)
        note(fr, "※ 실거주를 '내 돈 8억'으로 보면 +10%라 착시 · 레버리지는 둘 다 5억 (전세금 vs 대출)\\n※ 반대로 집값 -10%면 둘 다 내 돈 기준 -26.7%", clamp01((lt - 0.3) / 0.3))
    elif k == 2:
        round_badge(fr, lt, "ROUND 2 · 빚의 비용")
        card(fr, 566, "실거주: 대출 5억 이자 연 약 2,440만 (금리 4.88%)", EXC, (10, 30, 60), clamp01((lt - 0.2) / 0.15), 42)
        card(fr, 651, "갭투자: 전세금 이자 0 · 내가 살 집 월세 연 약 1,750만", LDC, (50, 35, 8), clamp01((lt - dk * 0.3) / 0.15), 40)
        card(fr, 736, "실거주 대출 5억 → 연소득 약 8천만 필요 (DSR 40%)", EXC, (10, 30, 60), clamp01((lt - dk * 0.65) / 0.15), 40)
        for i, (tg, tx) in enumerate(zip(T_G2, ["연 690만 차이!", "DSR 무관!"])):
            dmg(fr, t, tg + 0.03, tx, WX - 40, 880, (255, 210, 80), 70, rise=20)
        note(fr, "※ 월세: 전세 5억 상당을 서울 아파트 전월세전환율 약 3.5%(민간 집계)로 환산\\n※ 금리: 한국은행 2026년 9월 주담대 신규취급 4.88% · 30년 원리금균등 월 약 265만", clamp01((lt - 0.3) / 0.3))
    elif k == 3:
        round_badge(fr, lt, "ROUND 3 · 규제 & 세금")
        card(fr, 566, "서울 전역·경기 15곳 토허구역 → 2년 실거주 의무", (200, 80, 80), (50, 10, 10), clamp01((lt - 0.2) / 0.15), 42)
        card(fr, 651, "갭투자 사실상 금지 (무주택자 입주 유예 최장 2년)", (200, 80, 80), (50, 10, 10), clamp01((lt - dk * 0.3) / 0.15), 40)
        card(fr, 736, "실거주 2년 → 12억까지 양도세 비과세", EXC, (10, 30, 60), clamp01((lt - dk * 0.62) / 0.15), 44)
        dmg(fr, t, T_L3 + 0.05, "비과세!", JX + 70, 900, (150, 210, 255), 80, rise=20)
        note(fr, "※ 토허구역 2026년 12월 31일까지(연장 검토) · 입주 유예는 2026년 5월 도입, 2028년 5월까지 입주\\n※ 갭투자 리스크: 역전세 시 보증금 차액 반환 · 실거주 리스크: 금리 상승", clamp01((lt - 0.3) / 0.3))
    elif k == 4:
        e = ease_out(lt / 0.3)
        rrect(fr, (50, 400 + (1 - e) * 60, 1030, 990), 36, (10, 10, 14, int(238 * e)), GOLD[1] + (int(255 * e),), 5)
        badge(fr, "심판 판정: 박빙!", W / 2, 465, 44, (160, 20, 30), WHITE, e)
        rows = [("서울 (토지거래허가구역)", "실거주", EXC, 0.3), ("규제 밖 · 대출이 어려우면", "갭투자", LDC, dk * 0.42),
                ("규제 밖 · 금리 감당 가능", "실거주", EXC, dk * 0.7), ("공통 체크", "역전세 · 금리 · DSR", GOLD[1], dk * 0.85)]
        for i, (a_, b_, col, t0) in enumerate(rows):
            if lt < t0: continue
            y = 560 + i * 100
            rrect(fr, (80, y - 42, 1000, y + 42), 22, col + (60,), col + (255,), 3)
            im1 = text_img(a_, 38, fill=WHITE)
            fr.alpha_composite(im1, (100, int(y - im1.height / 2)))
            im2 = text_img(b_, 46 if len(b_) < 8 else 36, fill=WHITE, stroke=4, stroke_fill=INK)
            paste(fr, im2, 990 - im2.width / 2, y, pop(lt, t0), 1)
        note(fr, "※ 집값이 똑같이 오르면 수익률도 같아요 → 차이는 빚의 비용 · 규제 · 세금 · 투자 권유 아님", clamp01((lt - 0.5) / 0.3))
    elif k == 5:
        paste(fr, text_img("당신의 선택은?", 130, glow=(255, 190, 80)), W / 2, 500, pop(lt, 0), 1)
        for i, (num, x, col) in enumerate((("1", JX, LDC), ("2", WX, EXC))):
            t0 = 0.4 + i * 0.25
            if lt > t0:
                star_burst(fr, x, 680, 100, col, 1, n=10, rot=lt * 1.5 * (1 if i else -1))
                paste(fr, text_img(num, 130, fill=WHITE, stroke=7, stroke_fill=INK), x, 675, pop(lt, t0) * (1 + 0.07 * math.sin(lt * 9 + i * 3)), 1)
                paste(fr, emoji("💰" if i == 0 else "🏡", 96), x + 120, 620, pop(lt, t0 + 0.15), 1, rot=12 * math.sin(lt * 6 + i))
        if lt > 0.9:
            badge(fr, "번호 + 이유 댓글로!", W / 2, 820, 58, (160, 20, 30), WHITE, 1)

''')
rep('add(sfx, whistle, T_CR - 0.55, 0.4)', 'add(sfx, whistle, T_TB - 0.55, 0.4)')
rep('add(sfx, crowd, T_A1 + 0.1, 0.3)', 'add(sfx, crowd, T_G2[1] + 0.1, 0.3)')
rep('add(sfx, crowd, T_C[2] + 0.2, 0.3)', 'add(sfx, crowd, T_G1[-1] + 0.2, 0.3)')
rep('add(sfx, crowd, T_A3 + 0.1, 0.3)', 'add(sfx, crowd, T_L3 + 0.1, 0.3)')
s = s.replace('mix16.wav', 'mix17.wav').replace('reel16.mp4', 'reel17.mp4').replace('p16_{s}', 'p17_{s}')
for bad in ('T_A1', 'T_A3', 'T_CR', 'T_V3', '"auc"', '"val"'):
    assert bad not in s, (bad, [l for l in s.split('\n') if bad in l][:3])
open('render17.py', 'w').write(s)
