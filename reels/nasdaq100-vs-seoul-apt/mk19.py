s = open('render16.py').read()
r10 = open('render10.py').read().split('\n')
apt_branch = '\n'.join(r10[68:83])     # body of `if kind == "apt":` (lines 69-83)
assert 'plate, ey = "서울 아파트", 270' in apt_branch, apt_branch[-200:]

def replace_block(start, end, new):
    global s
    a = s.index(start); b = s.index(end, a)
    s = s[:a] + new + s[b:]
def rep(a, b):
    global s
    assert a in s, a[:80]; s = s.replace(a, b)

rep('f"{D}/g7/n{i}.wav"', 'f"{D}/g10/n{i}.wav"')
rep('LDC = (225, 170, 70)     # 경매 (gold/wood)', 'LDC = (80, 200, 255)     # 나스닥100 (cyan)')
rep('EXC = (90, 170, 255)     # 저평가 가치주 (blue)', 'EXC = (235, 180, 80)     # 서울 아파트 (gold)')
# sprite: left = nasdaq monitor ("nas"), right = seoul apartment tower ("apt")
a = s.index('    if kind == "auc":   # house + gavel on the roof'); b = s.index('    face_col = WHITE if kind == "val" else INK')
s = s[:a] + '''    if kind == "apt":
''' + apt_branch + '''
    else:               # nasdaq: monitor (chart drawn after flip)
        d.rounded_rectangle(R(cx - 30, 470, cx + 30, 510), 6 * s, fill=(70, 70, 85), outline=INK, width=5 * s)
        d.rounded_rectangle(R(cx - 170, 95, cx + 170, 478), 30 * s, fill=(45, 50, 65), outline=INK, width=8 * s)
        sm = Image.new("L", (Wc, Hc), 0)
        ImageDraw.Draw(sm).rounded_rectangle(R(cx - 148, 117, cx + 148, 456), 18 * s, fill=255)
        im.alpha_composite(shaded_fill(sm, (20, 50, 90), (8, 20, 45)))
        d = ImageDraw.Draw(im)
        plate, ey = "나스닥100", 300
''' + s[b:]
rep('    face_col = WHITE if kind == "val" else INK', '    face_col = WHITE if kind == "nas" else INK')
rep('''    if kind == "auc":
        for ex in (-100, 100):''', '''    if kind == "apt":
        for ex in (-100, 100):''')
a = s.index('    if kind == "auc":   # red 경매 stamp'); b = s.index('    d.rounded_rectangle(R(cx - 118, 412 if kind == "auc"')
s = s[:a] + '''    if kind == "nas":   # rising chart + AI chip (after flip so it always rises left -> right)
        xs = [cx - 125, cx - 85, cx - 45, cx - 5, cx + 35, cx + 75, cx + 115]
        hs = [220, 200, 210, 180, 165, 140, 125]
        for i in range(len(xs) - 1):
            up = hs[i + 1] < hs[i]
            col = (60, 220, 130) if up else (240, 80, 80)
            d.rectangle(R(xs[i] + 8, min(hs[i], hs[i + 1]), xs[i] + 22, max(hs[i], hs[i + 1]) + 6), fill=col)
        d.line(R(*sum(([x + 15, h] for x, h in zip(xs, hs)), [])), fill=(90, 220, 255), width=4 * s)
        d.rounded_rectangle(R(cx + 100, 80, cx + 180, 140), 10 * s, fill=(60, 60, 75), outline=INK, width=4 * s)
        for k in range(4):
            d.line(R(cx + 112 + k * 18, 70, cx + 112 + k * 18, 80), fill=INK, width=3 * s)
            d.line(R(cx + 112 + k * 18, 140, cx + 112 + k * 18, 150), fill=INK, width=3 * s)
        d.text(((cx + 140) * s, 110 * s), "AI", font=font(30 * s), fill=(90, 220, 255), anchor="mm")
''' + s[b:]
rep('d.rounded_rectangle(R(cx - 118, 412 if kind == "auc" else 400, cx + 118, 466 if kind == "auc" else 452)',
    'd.rounded_rectangle(R(cx - 112, 412 if kind == "apt" else 400, cx + 112, 466 if kind == "apt" else 452)')
rep('d.text((cx * s, (439 if kind == "auc" else 426) * s), plate, font=font(36 * s), fill=INK, anchor="mm")',
    'd.text((cx * s, (439 if kind == "apt" else 426) * s), plate, font=font(40 * s), fill=INK, anchor="mm")')

replace_block('T_C = [S[1][0]', 'def last_hit', '''T_C = [S[1][0] + dur(1) * f for f in (0.4, 0.62, 0.86)]    # 나스닥 combo -> 아파트
T_A2 = [S[2][0] + dur(2) * f for f in (0.4, 0.72)]           # 아파트 반격 -> 나스닥
T_LV = S[3][0] + dur(3) * 0.55                               # 레버리지 함정 blocks -> 둘 다
T_FOLLOW = S[5][0] + dur(5) * 0.5
T_TAP = S[5][1] + 0.15
LAND_PUNCH = T_C                 # 나스닥 punches (left)
EXEC_PUNCH = T_A2                # 아파트 punches (right)
ALL_HITS = LAND_PUNCH + EXEC_PUNCH + [T_LV]

def hp_at(t):
    l, e = 100.0, 100.0   # l = 나스닥, e = 아파트
    for tc in T_C: e -= 14 * ease_out((t - tc) / 0.25)
    l -= 20 * ease_out((t - T_A2[0]) / 0.3)
    l -= 16 * ease_out((t - T_A2[1]) / 0.3)
    e -= 10 * ease_out((t - T_LV) / 0.35)
    l -= 16 * ease_out((t - T_LV) / 0.35)
    return l, e

''')
rep('ts = EXEC_PUNCH if who == "l" else LAND_PUNCH + [T_CR]', 'ts = EXEC_PUNCH + [T_LV] if who == "l" else LAND_PUNCH + [T_LV]')
rep('"부동산 링  EP.7"', '"부동산 링  EP.10"')
rep('((0, av, "부동산 경매", LDC), (1, sv, "저평가 가치주", EXC))', '((0, av, "나스닥100", LDC), (1, sv, "서울 아파트", EXC))')
replace_block('CAPS = [', 'def caption', '''CAPS = [
    "현금 5억, 나스닥100 vs 서울 아파트",
    "R1 지난 10년 실제: 나스닥100 약 35억(세전) vs 아파트 순자산 약 13~21억",
    "R2 아파트의 반격: 나스닥 2022년 -33% · 양도세 22% · 실거주 월세 절약",
    "R3 레버리지 함정: 대출 5억 이자 연 2천만 원대 · LTV 40% · 환율 리스크",
    "지난 10년은 나스닥 우세 · 앞으로 10년은 아무도 모른다",
    "1 나스닥100 · 2 서울 아파트, 번호+이유 댓글로!",
]

''')
replace_block('def intro(fr, t):', 'def fighters(fr, t, k):', '''def intro(fr, t):
    lt = t - S[0][0]
    e = ease_out(lt / 0.35)
    paste(fr, text_img("현금 5억, 10년 뒤?", 88, glow=(255, 190, 80)), W / 2, 285, pop(lt, 0.0), clamp01(lt / 0.1))
    if lt > 0.4:
        badge(fr, "지난 10년 실제 기록으로 비교", W / 2, 385, 38, (160, 20, 30), WHITE, clamp01((lt - 0.4) / 0.15))
    for side in (0, 1):
        off = (1 - e) * (-W if side == 0 else W)
        if side == 0:
            poly = [(0 + off, 430), (W / 2 + 90 + off, 430), (W / 2 - 90 + off, 1390), (0 + off, 1390)]
            c0, c1, edge = (15, 70, 120), (5, 20, 40), LDC
        else:
            poly = [(W / 2 + 90 + off, 430), (W + off, 430), (W + off, 1390), (W / 2 - 90 + off, 1390)]
            c0, c1, edge = (120, 85, 30), (40, 26, 8), EXC
        m = Image.new("L", (W, H), 0); ImageDraw.Draw(m).polygon(poly, fill=235)
        g = vgrad(W, H, c0, c1).convert("RGBA"); g.putalpha(m); fr.alpha_composite(g)
        lay = Image.new("RGBA", (W, H), (0, 0, 0, 0))
        ImageDraw.Draw(lay).line(poly + [poly[0]], fill=edge + (255,), width=6); fr.alpha_composite(lay)
        cx = (285 if side == 0 else 795) + off
        if side == 0:
            paste(fr, text_img("나스닥100", 80, fill=WHITE, stroke=5, stroke_fill=INK), cx, 530, 1, 1)
            paste(fr, text_img("5억", 160, fill=(180, 235, 255), stroke=6, stroke_fill=INK, glow=LDC), cx, 690, pop(lt, 0.3), 1)
            subs = ("전액 ETF 투자", "미국 기술주 100개")
        else:
            paste(fr, text_img("서울 아파트", 76, fill=WHITE, stroke=5, stroke_fill=INK), cx, 530, 1, 1)
            paste(fr, text_img("5억", 160, glow=(255, 190, 80)), cx, 690, pop(lt, 0.5), 1)
            subs = ("+ 대출 5억", "10억 아파트 매수")
        paste(fr, text_img(subs[0], 44, fill=(235, 235, 235)), cx, 830, 1, clamp01((lt - 0.6) / 0.2))
        paste(fr, text_img(subs[1], 44, fill=(235, 235, 235)), cx, 888, 1, clamp01((lt - 0.7) / 0.2))
        if lt > 0.8:
            fighter(fr, cx, 1180, "nas" if side == 0 else "apt", "angry", 1 if side == 0 else -1, 0, 0.45 * pop(lt, 0.8 + side * 0.1))
    tq = dur(0) * 0.5
    if 0.4 < lt < tq + 0.15:
        va = 1 - clamp01((lt - tq) / 0.15)
        star_burst(fr, W / 2, 1010, 110 * va, RED, 1, n=10, rot=lt * 2, outline=WHITE)
        paste(fr, text_img("VS", 110, fill=WHITE, stroke=6, stroke_fill=INK), W / 2, 1005, pop(lt, 0.4) * va, 1)
    if lt > tq:
        sh = math.sin(lt * 40) * 6 if lt - tq < 0.3 else 0
        paste(fr, text_img("누가 더 부자?", 140, fill=WHITE, stroke=10, stroke_fill=RED, glow=(255, 40, 40)), W / 2 + sh, 1030,
              pop(lt, tq) * (1 + 0.04 * math.sin(lt * 12)), 1, rot=-4)
    note(fr, "※ 과거 수익률은 미래를 보장하지 않아요 · 2016년 말 → 2026년 10~11월 실제 기록으로 시뮬레이션", clamp01((lt - 1) / 0.3))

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
    if k == 2 and t > T_A2[1] + 0.5: ef = "happy"
    if k == 5: lf = ef = "happy"
    lsh = (random.uniform(-14, 14) if ll < 0.25 else 0) - 40 * max(0, 1 - ll / 0.3)
    esh = (random.uniform(-14, 14) if le < 0.25 else 0) + 40 * max(0, 1 - le / 0.3)
    fighter(fr, jx + lsh, CY + bob, "nas", lf, +1, lp, 1.0, rot=(7 if ll < 0.3 else 0))
    fighter(fr, wx + esh, CY - bob, "apt", ef, -1, ep, 1.0, rot=(-7 if le < 0.3 else 0))
    for te in LAND_PUNCH: impact(fr, t, te, WX - 150, CY - 20)
    for te in EXEC_PUNCH: impact(fr, t, te, JX + 150, CY - 20)
    impact(fr, t, T_LV, jx, CY - 230, (255, 90, 60))
    impact(fr, t, T_LV, wx, CY - 280, (255, 90, 60))
    drop_blocks(fr, t, T_LV, jx, CY - 240, "환율", (40, 90, 220))
    drop_blocks(fr, t, T_LV, wx, CY - 290, "이자", (200, 40, 50))

''')
replace_block('def overlay(fr, t, k):', '_av = {}', '''def overlay(fr, t, k):
    lt = t - S[k][0]; dk = dur(k)
    if k == 1:
        round_badge(fr, lt, "ROUND 1 · 지난 10년 실제 성적")
        card(fr, 566, "나스닥100 연 약 20% + 환율 → 5억이 약 35억 (세전)", LDC, (8, 30, 55), clamp01((lt - 0.2) / 0.15), 42)
        card(fr, 651, "서울 아파트 10억(대출 5억) × 2~2.8배 → 순자산 약 13~21억", EXC, (50, 35, 8), clamp01((lt - dk * 0.4) / 0.15), 38)
        card(fr, 736, "순자산 = 시세 − 대출 − 이자 (대출은 더하면 안 돼요!)", (200, 80, 80), (50, 10, 10), clamp01((lt - dk * 0.7) / 0.15), 40)
        for i, (tc, tx) in enumerate(zip(T_C, ["연 20%!", "환율 보너스!", "약 7배!"])):
            dmg(fr, t, tc + 0.03, tx, WX - 40, 830 + i * 70, (150, 220, 255), 64, rise=0)
        note(fr, "※ 2016말→2026.10 · 나스닥100 10년 연 약 19~21%(QQQ 배당 재투자) · 환율 약 1,180→1,337원\\n※ 아파트: KB 평균가 ×2.8, 지수 기준 약 ×2 · 대출 이자 10년 평균 연 3.5% 가정 · 원본 이미지의 '시세+잔대출'은 계산 오류", clamp01((lt - 0.3) / 0.3))
    elif k == 2:
        round_badge(fr, lt, "ROUND 2 · 아파트의 반격")
        card(fr, 566, "나스닥100 2022년 약 -33% · 올해만 10%↑ 조정 3번", LDC, (8, 30, 55), clamp01((lt - 0.2) / 0.15), 42)
        card(fr, 651, "해외주식 양도세 22% → 35억이면 세후 약 28억", LDC, (8, 30, 55), clamp01((lt - dk * 0.35) / 0.15), 42)
        card(fr, 736, "아파트: 실거주면 월세 절약 + 1주택 장기보유 세금 혜택", EXC, (50, 35, 8), clamp01((lt - dk * 0.62) / 0.15), 38)
        for i, (ta, tx) in enumerate(zip(T_A2, ["-33% 폭락!", "세금 22%!"])):
            dmg(fr, t, ta + 0.03, tx, JX + 60, 880, (255, 210, 120), 72, rise=20)
        note(fr, "※ 1주택 비과세는 12억까지, 초과분은 장기보유특별공제(최대 80%) 적용\\n※ 나스닥 조정: 2026년 3월·10~11월 등 고점 대비 10% 넘게 하락", clamp01((lt - 0.3) / 0.3))
    elif k == 3:
        round_badge(fr, lt, "ROUND 3 · 레버리지 함정")
        card(fr, 566, "대출 5억 이자 연 약 2,000만~2,440만 (금리 4~4.88%)", EXC, (50, 35, 8), clamp01((lt - 0.2) / 0.15), 40)
        card(fr, 651, "서울 LTV 40% → 10억 집이면 대출 최대 4억 (생애최초 예외)", EXC, (50, 35, 8), clamp01((lt - dk * 0.35) / 0.15), 38)
        card(fr, 736, "나스닥: 원화가 강해지면 원화 수익 감소 (환율 리스크)", LDC, (8, 30, 55), clamp01((lt - dk * 0.62) / 0.15), 40)
        note(fr, "※ 주담대 금리 4.88%: 한국은행 2026년 9월 신규취급 · 규제지역 주담대 15억 이하 최대 6억(DSR 별도)", clamp01((lt - 0.3) / 0.3))
    elif k == 4:
        e = ease_out(lt / 0.3)
        rrect(fr, (50, 400 + (1 - e) * 60, 1030, 990), 36, (10, 10, 14, int(238 * e)), GOLD[1] + (int(255 * e),), 5)
        badge(fr, "심판 판정", W / 2, 465, 44, (160, 20, 30), WHITE, e)
        rows = [("✓ 지난 10년 (실제)", "나스닥 우세", LDC, 0.3), ("⚠ 앞으로 10년 (예측)", "아무도 모름", (130, 70, 200), dk * 0.3),
                ("변동성을 견딜 수 있으면", "나스닥100", LDC, dk * 0.6), ("살 집 · 안정이 먼저면", "서울 아파트", EXC, dk * 0.8)]
        for i, (a_, b_, col, t0) in enumerate(rows):
            if lt < t0: continue
            y = 560 + i * 100
            rrect(fr, (80, y - 42, 1000, y + 42), 22, col + (60,), col + (255,), 3)
            im1 = text_img(a_, 38, fill=WHITE)
            fr.alpha_composite(im1, (100, int(y - im1.height / 2)))
            im2 = text_img(b_, 44 if len(b_) < 8 else 38, fill=WHITE, stroke=4, stroke_fill=INK)
            paste(fr, im2, 990 - im2.width / 2, y, pop(lt, t0), 1)
        note(fr, "※ 나스닥은 소수 빅테크 비중이 커서 쏠림 위험도 있어요 · 과거 수익률은 미래를 보장하지 않음 · 투자 권유 아님", clamp01((lt - 0.5) / 0.3))
    elif k == 5:
        paste(fr, text_img("당신의 선택은?", 130, glow=(255, 190, 80)), W / 2, 500, pop(lt, 0), 1)
        for i, (num, x, col) in enumerate((("1", JX, LDC), ("2", WX, EXC))):
            t0 = 0.4 + i * 0.25
            if lt > t0:
                star_burst(fr, x, 680, 100, col, 1, n=10, rot=lt * 1.5 * (1 if i else -1))
                paste(fr, text_img(num, 130, fill=WHITE, stroke=7, stroke_fill=INK), x, 675, pop(lt, t0) * (1 + 0.07 * math.sin(lt * 9 + i * 3)), 1)
                paste(fr, emoji("📈" if i == 0 else "🏙️", 96), x + 120, 620, pop(lt, t0 + 0.15), 1, rot=12 * math.sin(lt * 6 + i))
        if lt > 0.9:
            badge(fr, "번호 + 이유 댓글로!", W / 2, 820, 58, (160, 20, 30), WHITE, 1)

''')
rep('add(sfx, whistle, T_CR - 0.55, 0.4)', 'add(sfx, whistle, T_LV - 0.55, 0.4)')
rep('add(sfx, crowd, T_A1 + 0.1, 0.3)', 'add(sfx, crowd, T_A2[1] + 0.1, 0.3)')
rep('add(sfx, crowd, T_A3 + 0.1, 0.3)', 'add(sfx, crowd, T_LV + 0.1, 0.3)')
s = s.replace('mix16.wav', 'mix19.wav').replace('reel16.mp4', 'reel19.mp4').replace('p16_{s}', 'p19_{s}')
for bad in ('T_A1', 'T_A3', 'T_CR', 'T_V3', '"auc"', '"val"'):
    assert bad not in s, (bad, [l for l in s.split('\n') if bad in l][:3])
open('render19.py', 'w').write(s)
