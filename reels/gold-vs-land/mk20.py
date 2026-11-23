s = open('render16.py').read()
def replace_block(start, end, new):
    global s
    a = s.index(start); b = s.index(end, a)
    s = s[:a] + new + s[b:]
def rep(a, b):
    global s
    assert a in s, a[:80]; s = s.replace(a, b)

rep('f"{D}/g7/n{i}.wav"', 'f"{D}/g11/n{i}.wav"')
rep('LDC = (225, 170, 70)     # 경매 (gold/wood)', 'LDC = (250, 195, 60)     # 금 (gold)')
rep('EXC = (90, 170, 255)     # 저평가 가치주 (blue)', 'EXC = (110, 200, 110)    # 토지 (green)')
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
    if kind == "gold":   # gold ingot (trapezoid with a top face)
        top = R(cx - 112, 175, cx + 112, 175, cx + 92, 130, cx - 92, 130)
        tm = Image.new("L", (Wc, Hc), 0); ImageDraw.Draw(tm).polygon(top, fill=255)
        im.alpha_composite(shaded_fill(tm, (255, 245, 190), (250, 215, 110)))
        bm = Image.new("L", (Wc, Hc), 0)
        body = R(cx - 155, 520, cx + 155, 520, cx + 112, 175, cx - 112, 175)
        ImageDraw.Draw(bm).polygon(body, fill=255)
        im.alpha_composite(shaded_fill(bm, (255, 220, 100), (200, 140, 30)))
        d = ImageDraw.Draw(im)
        d.line(list(top) + list(top[:2]), fill=INK, width=7 * s, joint="curve")
        d.line(list(body) + list(body[:2]), fill=INK, width=8 * s, joint="curve")
        d.line(R(cx - 100, 190, cx - 135, 500), fill=(255, 250, 220, 200), width=8 * s)
        for (px, py, r) in ((cx + 150, 120, 20), (cx - 160, 230, 14)):
            d.polygon(R(px, py - r, px + r * 0.3, py - r * 0.3, px + r, py, px + r * 0.3, py + r * 0.3,
                        px, py + r, px - r * 0.3, py + r * 0.3, px - r, py, px - r * 0.3, py - r * 0.3), fill=(255, 245, 200))
        plate, ey, py0 = "금 투자", 290, 412
    else:                # land parcel: soil block + grass + map pin
        bm = Image.new("L", (Wc, Hc), 0)
        ImageDraw.Draw(bm).rounded_rectangle(R(cx - 165, 250, cx + 165, 525), 24 * s, fill=255)
        im.alpha_composite(shaded_fill(bm, (170, 120, 75), (110, 70, 40)))
        d = ImageDraw.Draw(im)
        gm = Image.new("L", (Wc, Hc), 0)
        ImageDraw.Draw(gm).rounded_rectangle(R(cx - 165, 235, cx + 165, 300), 24 * s, fill=255)
        im.alpha_composite(shaded_fill(gm, (150, 225, 110), (80, 170, 70)))
        d = ImageDraw.Draw(im)
        for gx in range(-150, 151, 30):
            d.polygon(R(cx + gx - 8, 238, cx + gx, 220, cx + gx + 8, 238), fill=(90, 180, 70))
        for yy in (330, 400, 470):
            for xx in range(-140, 141, 40):
                d.line(R(cx + xx, yy, cx + xx + 18, yy), fill=(90, 55, 30), width=3 * s)
        d.rounded_rectangle(R(cx - 165, 235, cx + 165, 525), 24 * s, outline=INK, width=8 * s)
        # map pin
        d.ellipse(R(cx - 48, 60, cx + 48, 156), fill=(230, 50, 50), outline=INK, width=6 * s)
        d.polygon(R(cx - 38, 130, cx + 38, 130, cx, 222), fill=(230, 50, 50))
        d.line(R(cx - 38, 130, cx, 222, cx + 38, 130), fill=INK, width=6 * s)
        d.ellipse(R(cx - 20, 88, cx + 20, 128), fill=WHITE, outline=INK, width=4 * s)
        plate, ey, py0 = "토지 투자", 345, 440
    if face == "hurt":
        for ex in (-52, 52):
            for sg in (1, -1):
                d.line(R(cx + ex - 22, ey - 22 * sg, cx + ex + 22, ey + 22 * sg), fill=INK, width=11 * s)
        d.ellipse(R(cx - 20, ey + 34, cx + 20, ey + 72), fill=(140, 20, 30), outline=INK, width=5 * s)
        d.ellipse(R(cx + 92, ey - 50, cx + 114, ey - 20), fill=(120, 200, 255))
    elif face == "happy":
        for ex in (-52, 52):
            d.arc(R(cx + ex - 28, ey - 20, cx + ex + 28, ey + 30), 200, 340, fill=INK, width=11 * s)
        d.chord(R(cx - 44, ey + 26, cx + 44, ey + 80), 0, 180, fill=(140, 20, 30), outline=INK, width=5 * s)
    else:
        for ex in (-52, 52):
            d.ellipse(R(cx + ex - 27, ey - 22, cx + ex + 27, ey + 30), fill=WHITE, outline=INK, width=5 * s)
            px = cx + ex + 8
            d.ellipse(R(px - 12, ey - 2, px + 12, ey + 22), fill=INK)
            d.ellipse(R(px - 6, ey + 1, px, ey + 7), fill=WHITE)
            sg = 1 if ex < 0 else -1
            d.line(R(cx + ex - 33, ey - 40 - 12 * sg, cx + ex + 33, ey - 40 + 12 * sg), fill=INK, width=12 * s)
        d.arc(R(cx - 38, ey + 26, cx + 38, ey + 72), 20, 160, fill=INK, width=9 * s)
    for ex in (-100, 100):
        d.ellipse(R(cx + ex - 18, ey + 40, cx + ex + 18, ey + 60), fill=(255, 130, 130, 140))
    if facing < 0: im = im.transpose(Image.FLIP_LEFT_RIGHT)
    d = ImageDraw.Draw(im)
    if kind == "gold":   # 999.9 stamp (after flip)
        d.rounded_rectangle(R(cx - 60, 190, cx + 60, 228), 8 * s, fill=(240, 200, 90), outline=(150, 100, 20), width=3 * s)
        d.text((cx * s, 209 * s), "999.9", font=font(26 * s), fill=(120, 75, 10), anchor="mm")
    d.rounded_rectangle(R(cx - 105, py0, cx + 105, py0 + 54), 14 * s, fill=(255, 255, 255, 240), outline=INK, width=4 * s)
    d.text((cx * s, (py0 + 27) * s), plate, font=font(40 * s), fill=INK, anchor="mm")
    im = im.resize((520, 640), Image.LANCZOS)
    _char[key] = im
    return im

''')
replace_block('T_C = [S[1][0]', 'def last_hit', '''T_C = [S[1][0] + dur(1) * f for f in (0.35, 0.55, 0.8)]    # 금 combo -> 토지
T_L2 = [S[2][0] + dur(2) * f for f in (0.38, 0.8)]           # 토지 반격 -> 금
T_TX = S[3][0] + dur(3) * 0.5                                # 세금 blocks -> 둘 다
T_FOLLOW = S[5][0] + dur(5) * 0.5
T_TAP = S[5][1] + 0.15
LAND_PUNCH = T_C                 # 금 punches (left)
EXEC_PUNCH = T_L2                # 토지 punches (right)
ALL_HITS = LAND_PUNCH + EXEC_PUNCH + [T_TX]

def hp_at(t):
    l, e = 100.0, 100.0   # l = 금, e = 토지
    for tc in T_C: e -= 14 * ease_out((t - tc) / 0.25)
    l -= 22 * ease_out((t - T_L2[0]) / 0.3)
    l -= 18 * ease_out((t - T_L2[1]) / 0.3)
    e -= 10 * ease_out((t - T_TX) / 0.35)
    l -= 12 * ease_out((t - T_TX) / 0.35)
    return l, e

''')
rep('ts = EXEC_PUNCH if who == "l" else LAND_PUNCH + [T_CR]', 'ts = EXEC_PUNCH + [T_TX] if who == "l" else LAND_PUNCH + [T_TX]')
rep('"부동산 링  EP.7"', '"부동산 링  EP.11"')
rep('((0, av, "부동산 경매", LDC), (1, sv, "저평가 가치주", EXC))', '((0, av, "금 투자", LDC), (1, sv, "토지 투자", EXC))')
replace_block('CAPS = [', 'def caption', '''CAPS = [
    "같은 1억, 금 투자 vs 토지 투자",
    "R1 지난 10년 실제: 금 약 3.4배 vs 전국 땅값 약 1.36배",
    "R2 토지의 반격: 금 1월 최고점 대비 30%↑ 폭락 · 이자·배당 0 · 땅은 개발 대박 가능",
    "R3 비용·세금: 토지 취득세 4.6%·비사업용 양도세 중과 vs 골드바 부가세 10%",
    "지난 10년은 금 우세 · 안정·현금화는 금, 개발 호재 아는 장기투자는 토지",
    "1 금 투자 · 2 토지 투자, 번호+이유 댓글로!",
]

''')
replace_block('def intro(fr, t):', 'def fighters(fr, t, k):', '''def intro(fr, t):
    lt = t - S[0][0]
    e = ease_out(lt / 0.35)
    paste(fr, text_img("같은 1억, 10년 뒤?", 88, glow=(255, 190, 80)), W / 2, 285, pop(lt, 0.0), clamp01(lt / 0.1))
    if lt > 0.4:
        badge(fr, "지난 10년 실제 기록으로 비교", W / 2, 385, 38, (160, 20, 30), WHITE, clamp01((lt - 0.4) / 0.15))
    for side in (0, 1):
        off = (1 - e) * (-W if side == 0 else W)
        if side == 0:
            poly = [(0 + off, 430), (W / 2 + 90 + off, 430), (W / 2 - 90 + off, 1390), (0 + off, 1390)]
            c0, c1, edge = (130, 95, 20), (40, 28, 6), LDC
        else:
            poly = [(W / 2 + 90 + off, 430), (W + off, 430), (W + off, 1390), (W / 2 - 90 + off, 1390)]
            c0, c1, edge = (30, 90, 40), (8, 28, 12), EXC
        m = Image.new("L", (W, H), 0); ImageDraw.Draw(m).polygon(poly, fill=235)
        g = vgrad(W, H, c0, c1).convert("RGBA"); g.putalpha(m); fr.alpha_composite(g)
        lay = Image.new("RGBA", (W, H), (0, 0, 0, 0))
        ImageDraw.Draw(lay).line(poly + [poly[0]], fill=edge + (255,), width=6); fr.alpha_composite(lay)
        cx = (285 if side == 0 else 795) + off
        if side == 0:
            paste(fr, text_img("금 투자", 84, fill=WHITE, stroke=5, stroke_fill=INK), cx, 530, 1, 1)
            paste(fr, text_img("1억", 160, glow=(255, 190, 80)), cx, 690, pop(lt, 0.3), 1)
            subs = ("안전자산 · 현금화 쉬움", "이자·배당 없음")
        else:
            paste(fr, text_img("토지 투자", 84, fill=WHITE, stroke=5, stroke_fill=INK), cx, 530, 1, 1)
            paste(fr, text_img("1억", 160, fill=(200, 255, 190), stroke=6, stroke_fill=INK, glow=EXC), cx, 690, pop(lt, 0.5), 1)
            subs = ("개발되면 대박?", "팔기는 어려움")
        paste(fr, text_img(subs[0], 42, fill=(235, 235, 235)), cx, 830, 1, clamp01((lt - 0.6) / 0.2))
        paste(fr, text_img(subs[1], 42, fill=(235, 235, 235)), cx, 888, 1, clamp01((lt - 0.7) / 0.2))
        if lt > 0.8:
            fighter(fr, cx, 1180, "gold" if side == 0 else "land", "angry", 1 if side == 0 else -1, 0, 0.45 * pop(lt, 0.8 + side * 0.1))
    tq = dur(0) * 0.5
    if 0.4 < lt < tq + 0.15:
        va = 1 - clamp01((lt - tq) / 0.15)
        star_burst(fr, W / 2, 1010, 110 * va, RED, 1, n=10, rot=lt * 2, outline=WHITE)
        paste(fr, text_img("VS", 110, fill=WHITE, stroke=6, stroke_fill=INK), W / 2, 1005, pop(lt, 0.4) * va, 1)
    if lt > tq:
        sh = math.sin(lt * 40) * 6 if lt - tq < 0.3 else 0
        paste(fr, text_img("누가 더 웃을까?", 130, fill=WHITE, stroke=10, stroke_fill=RED, glow=(255, 40, 40)), W / 2 + sh, 1030,
              pop(lt, tq) * (1 + 0.04 * math.sin(lt * 12)), 1, rot=-4)
    note(fr, "※ 과거 수익률은 미래를 보장하지 않아요 · 2016년 말 → 2026년 11월 공개 자료 기준", clamp01((lt - 1) / 0.3))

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
    if k == 1 and t > T_C[2] + 0.5: lf = "happy"
    if k == 2 and t > T_L2[1] + 0.5: ef = "happy"
    if k == 5: lf = ef = "happy"
    lsh = (random.uniform(-14, 14) if ll < 0.25 else 0) - 40 * max(0, 1 - ll / 0.3)
    esh = (random.uniform(-14, 14) if le < 0.25 else 0) + 40 * max(0, 1 - le / 0.3)
    fighter(fr, jx + lsh, CY + bob, "gold", lf, +1, lp, 1.0, rot=(7 if ll < 0.3 else 0))
    fighter(fr, wx + esh, CY - bob, "land", ef, -1, ep, 1.0, rot=(-7 if le < 0.3 else 0))
    for te in LAND_PUNCH: impact(fr, t, te, WX - 150, CY - 20)
    for te in EXEC_PUNCH: impact(fr, t, te, JX + 150, CY - 20)
    impact(fr, t, T_TX, jx, CY - 210, (255, 90, 60))
    impact(fr, t, T_TX, wx, CY - 240, (255, 90, 60))
    drop_blocks(fr, t, T_TX, jx, CY - 220, "부가세", (200, 40, 50))
    drop_blocks(fr, t, T_TX, wx, CY - 250, "세금", (200, 40, 50))

''')
replace_block('def overlay(fr, t, k):', '_av = {}', '''def overlay(fr, t, k):
    lt = t - S[k][0]; dk = dur(k)
    if k == 1:
        round_badge(fr, lt, "ROUND 1 · 지난 10년 실제 기록")
        card(fr, 566, "금  달러 기준 연 약 12% + 환율 → 1억이 약 3.4억", LDC, (50, 38, 8), clamp01((lt - 0.2) / 0.15), 42)
        card(fr, 651, "전국 땅값  연 약 3.1% → 1억이 약 1.36억", EXC, (12, 40, 15), clamp01((lt - dk * 0.5) / 0.15), 44)
        for i, (tc, tx) in enumerate(zip(T_C, ["연 12%!", "환율 보너스!", "약 3.4배!"])):
            dmg(fr, t, tc + 0.03, tx, WX - 40, 780 + i * 80, (255, 220, 100), 66, rise=0)
        note(fr, "※ 금: 10년 연 약 12%(달러, GLD·현물 기준) · 온스 약 1,200→3,570달러 · 환율 약 1,180→1,337원\\n※ 토지: 국토교통부 전국 지가변동률 2016~2025년 누적 약 +35.5% (서울은 2025년 4.02%)", clamp01((lt - 0.3) / 0.3))
    elif k == 2:
        round_badge(fr, lt, "ROUND 2 · 토지의 반격")
        card(fr, 566, "금  1월 최고 약 5,594달러 → 지금 약 3,570달러 (-30%↑)", LDC, (50, 38, 8), clamp01((lt - 0.2) / 0.15), 40)
        card(fr, 651, "금은 이자·배당 0 · 금리 오르면 약세", LDC, (50, 38, 8), clamp01((lt - dk * 0.35) / 0.15), 44)
        card(fr, 736, "토지  개발·용도변경 되면 몇 배도 가능", EXC, (12, 40, 15), clamp01((lt - dk * 0.65) / 0.15), 44)
        for i, (tl, tx) in enumerate(zip(T_L2, ["-30% 폭락!", "개발 대박!"])):
            dmg(fr, t, tl + 0.03, tx, JX + 60, 880, (180, 255, 160), 72, rise=20)
        note(fr, "※ 금 고점 대비 하락률은 기준일에 따라 약 28~36% · 단, 개발 호재 토지는 일부일 뿐, 평균은 연 약 3%\\n※ 고점(1월)에 금을 샀다면 지금 손실 중", clamp01((lt - 0.3) / 0.3))
    elif k == 3:
        round_badge(fr, lt, "ROUND 3 · 비용 & 세금")
        card(fr, 566, "토지: 취득세 4.6% (농지 3.4%) · 비사업용 양도세 +10%p", EXC, (12, 40, 15), clamp01((lt - 0.2) / 0.15), 40)
        card(fr, 651, "토지: 매수자 찾기 어려움 · 맹지·규제·개발 지연 위험", EXC, (12, 40, 15), clamp01((lt - dk * 0.35) / 0.15), 40)
        card(fr, 736, "금: 골드바 실물은 부가세 10% · KRX 금시장은 비과세", LDC, (50, 38, 8), clamp01((lt - dk * 0.62) / 0.15), 40)
        note(fr, "※ KRX 금시장: 매매차익 비과세·장내 부가세 없음(실물 인출 시 10%) · 국내 금 ETF는 매매차익 15.4% 과세\\n※ 농지는 농지취득자격증명 필요 · 토지거래허가구역은 허가 필요", clamp01((lt - 0.3) / 0.3))
    elif k == 4:
        e = ease_out(lt / 0.3)
        rrect(fr, (50, 400 + (1 - e) * 60, 1030, 990), 36, (10, 10, 14, int(238 * e)), GOLD[1] + (int(255 * e),), 5)
        badge(fr, "심판 판정", W / 2, 465, 44, (160, 20, 30), WHITE, e)
        rows = [("✓ 지난 10년 (실제)", "금 우세", LDC, 0.3), ("금의 약점", "변동성 · 이자 0", LDC, dk * 0.3),
                ("안정 · 현금화가 먼저면", "금 투자", LDC, dk * 0.6), ("개발 호재를 아는 장기투자", "토지 투자", EXC, dk * 0.78)]
        for i, (a_, b_, col, t0) in enumerate(rows):
            if lt < t0: continue
            y = 560 + i * 100
            rrect(fr, (80, y - 42, 1000, y + 42), 22, col + (60,), col + (255,), 3)
            im1 = text_img(a_, 38, fill=WHITE)
            fr.alpha_composite(im1, (100, int(y - im1.height / 2)))
            im2 = text_img(b_, 44 if len(b_) < 8 else 38, fill=WHITE, stroke=4, stroke_fill=INK)
            paste(fr, im2, 990 - im2.width / 2, y, pop(lt, t0), 1)
        note(fr, "※ 땅은 '어디냐'가 전부 · 전국 평균과 개발지 수익률은 하늘과 땅 차이 · 과거 수익률은 미래를 보장하지 않음 · 투자 권유 아님", clamp01((lt - 0.5) / 0.3))
    elif k == 5:
        paste(fr, text_img("당신의 선택은?", 130, glow=(255, 190, 80)), W / 2, 500, pop(lt, 0), 1)
        for i, (num, x, col) in enumerate((("1", JX, LDC), ("2", WX, EXC))):
            t0 = 0.4 + i * 0.25
            if lt > t0:
                star_burst(fr, x, 680, 100, col, 1, n=10, rot=lt * 1.5 * (1 if i else -1))
                paste(fr, text_img(num, 130, fill=WHITE, stroke=7, stroke_fill=INK), x, 675, pop(lt, t0) * (1 + 0.07 * math.sin(lt * 9 + i * 3)), 1)
                paste(fr, emoji("🥇" if i == 0 else "🗺️", 96), x + 120, 620, pop(lt, t0 + 0.15), 1, rot=12 * math.sin(lt * 6 + i))
        if lt > 0.9:
            badge(fr, "번호 + 이유 댓글로!", W / 2, 820, 58, (160, 20, 30), WHITE, 1)

''')
rep('add(sfx, whistle, T_CR - 0.55, 0.4)', 'add(sfx, whistle, T_TX - 0.55, 0.4)')
rep('add(sfx, crowd, T_A1 + 0.1, 0.3)', 'add(sfx, crowd, T_L2[1] + 0.1, 0.3)')
rep('add(sfx, crowd, T_A3 + 0.1, 0.3)', 'add(sfx, crowd, T_TX + 0.1, 0.3)')
s = s.replace('mix16.wav', 'mix20.wav').replace('reel16.mp4', 'reel20.mp4').replace('p16_{s}', 'p20_{s}')
for bad in ('T_A1', 'T_A3', 'T_CR', 'T_V3', '"auc"', '"val"'):
    assert bad not in s, (bad, [l for l in s.split('\n') if bad in l][:3])
open('render20.py', 'w').write(s)
