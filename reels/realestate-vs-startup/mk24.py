s = open('render21.py').read()
r15 = open('render15.py').read().split('\n')
shop = '\n'.join(r15[71:88])     # body lines of `if kind == "shop":` (72-88)
assert 'plate, ey = "상가 월세", 300' in shop and 'awning' in shop, shop[-200:]
shop = '\n'.join(l for l in shop.split('\n') if '"상가 임대"' not in l).replace('plate, ey = "상가 월세", 300', 'plate, ey = "개인사업 창업", 300')

def replace_block(start, end, new):
    global s
    a = s.index(start); b = s.index(end, a)
    s = s[:a] + new + s[b:]
def rep(a, b):
    global s
    assert a in s, a[:80]; s = s.replace(a, b)

rep('f"{D}/g12/n{i}.wav"', 'f"{D}/g15/n{i}.wav"')
rep('LDC = (255, 160, 40)     # 비트코인 (orange)', 'LDC = (235, 80, 70)      # 부동산 투자 (red)')
rep('EXC = (90, 160, 255)     # 서울 아파트 (blue)', 'EXC = (80, 150, 255)     # 개인사업 창업 (blue)')
# replace coin branch with shop branch
replace_block('    else:               # bitcoin: big gold coin', '    face_col = INK', '    else:               # storefront (창업)\n' + shop + '\n')
rep('plate, ey = "서울 아파트", 270', 'plate, ey = "부동산 투자", 270')
rep('''    if kind == "apt":
        for ex in (-100, 100):''', '''    if True:
        for ex in (-100, 100):''')
replace_block('    if kind == "btc":   # bitcoin "B" mark', '    d.rounded_rectangle(R(cx - 112, 412, cx + 112, 466)', '''    if kind == "shop":  # sign text after flip so it reads correctly
        d.text((cx * s, 121 * s), "새로 오픈", font=font(38 * s), fill=(255, 215, 120), anchor="mm")
''')
# kinds: left = apt (부동산), right = shop (창업)
s = s.replace('"btc" if side == 0 else "apt"', '"apt" if side == 0 else "shop"')
rep('fighter(fr, jx + lsh, CY + bob, "btc", lf, +1, lp, 1.0, rot=(7 if ll < 0.3 else 0))', 'fighter(fr, jx + lsh, CY + bob, "apt", lf, +1, lp, 1.0, rot=(7 if ll < 0.3 else 0))')
rep('fighter(fr, wx + esh, CY - bob, "apt", ef, -1, ep, 1.0, rot=(-7 if le < 0.3 else 0))', 'fighter(fr, wx + esh, CY - bob, "shop", ef, -1, ep, 1.0, rot=(-7 if le < 0.3 else 0))')
rep('"부동산 링  EP.12"', '"부동산 링  EP.15"')
rep('((0, av, "비트코인", LDC), (1, sv, "서울 아파트", EXC))', '((0, av, "부동산 투자", LDC), (1, sv, "개인사업 창업", EXC))')
replace_block('T_C = [S[1][0]', 'def last_hit', '''T_C = [S[1][0] + dur(1) * f for f in (0.62, 0.76, 0.9)]    # 창업 combo -> 부동산
T_A2 = [S[2][0] + dur(2) * f for f in (0.38, 0.8)]           # 부동산 반격 -> 창업
T_LV = S[3][0] + dur(3) * 0.62                               # 숨은 계산 blocks -> 둘 다
T_FOLLOW = S[5][0] + dur(5) * 0.5
T_TAP = S[5][1] + 0.15
LAND_PUNCH = T_A2                # 부동산 punches (left)
EXEC_PUNCH = T_C                 # 창업 punches (right)
ALL_HITS = LAND_PUNCH + EXEC_PUNCH + [T_LV]

def hp_at(t):
    l, e = 100.0, 100.0   # l = 부동산, e = 창업
    for tc in T_C: l -= 14 * ease_out((t - tc) / 0.25)
    e -= 22 * ease_out((t - T_A2[0]) / 0.3)
    e -= 20 * ease_out((t - T_A2[1]) / 0.3)
    l -= 10 * ease_out((t - T_LV) / 0.35)
    e -= 10 * ease_out((t - T_LV) / 0.35)
    return l, e

''')
rep('if k == 1 and t > T_C[2] + 0.5: lf = "happy"', 'if k == 1 and t > T_C[2] + 0.5: ef = "happy"')
rep('if k == 2 and t > T_A2[1] + 0.5: ef = "happy"', 'if k == 2 and t > T_A2[1] + 0.5: lf = "happy"')
replace_block('CAPS = [', 'def caption', '''CAPS = [
    "현금 3억, 건물주가 될까? 사장님이 될까?",
    "R1 월 수입: 수익형 부동산 월 약 50~75만 vs 소상공인 평균 영업이익 월 약 400만",
    "R2 부동산의 반격: 창업 5년 생존율 36.5% · 음식점 27.8% · 폐업 100만 명",
    "R3 숨은 계산: 사장님 월 400 = 내 인건비 포함 → 시급 약 1.5만 · 부동산도 공실",
    "시간 팔기 싫고 자산 지키려면 부동산 · 경험·실력·실패 감당되면 창업",
    "1 부동산 투자 · 2 개인사업 창업, 번호+이유 댓글로!",
]

''')
rep('paste(fr, text_img("현금 5억, 10년 뒤?", 88, glow=(255, 190, 80)), W / 2, 285, pop(lt, 0.0), clamp01(lt / 0.1))',
    'paste(fr, text_img("현금 3억, 어디에 걸까?", 84, glow=(255, 190, 80)), W / 2, 285, pop(lt, 0.0), clamp01(lt / 0.1))')
rep('badge(fr, "지난 10년 실제 기록으로 비교", W / 2, 385, 38,', 'badge(fr, "건물주 vs 사장님", W / 2, 385, 40,')
rep('c0, c1, edge = (130, 70, 10), (40, 20, 4), LDC', 'c0, c1, edge = (130, 40, 35), (40, 10, 10), LDC')
rep('paste(fr, text_img("비트코인", 80, fill=WHITE, stroke=5, stroke_fill=INK), cx, 530, 1, 1)', 'paste(fr, text_img("부동산 투자", 78, fill=WHITE, stroke=5, stroke_fill=INK), cx, 530, 1, 1)')
rep('paste(fr, text_img("5억", 160, fill=(255, 220, 150), stroke=6, stroke_fill=INK, glow=LDC), cx, 690, pop(lt, 0.3), 1)', 'paste(fr, text_img("3억", 160, fill=(255, 210, 200), stroke=6, stroke_fill=INK, glow=LDC), cx, 690, pop(lt, 0.3), 1)')
rep('subs = ("전액 비트코인", "24시간 거래")', 'subs = ("수익형 부동산", "월세 + 시세차익")')
rep('paste(fr, text_img("서울 아파트", 76, fill=WHITE, stroke=5, stroke_fill=INK), cx, 530, 1, 1)', 'paste(fr, text_img("개인사업 창업", 72, fill=WHITE, stroke=5, stroke_fill=INK), cx, 530, 1, 1)')
rep('paste(fr, text_img("5억", 160, fill=(200, 225, 255), stroke=6, stroke_fill=INK, glow=EXC), cx, 690, pop(lt, 0.5), 1)', 'paste(fr, text_img("3억", 160, fill=(200, 225, 255), stroke=6, stroke_fill=INK, glow=EXC), cx, 690, pop(lt, 0.5), 1)')
rep('subs = ("5억 현금 매수", "실물 · 실거주")', 'subs = ("가게 오픈", "내가 직접 운영")')
rep('paste(fr, text_img("누가 더 벌까?", 140,', 'paste(fr, text_img("누가 더 남길까?", 130,')
rep('"※ 과거 수익률은 미래를 보장하지 않아요 · 2016년 말 → 2026년 11월 실제 기록 기준"', '"※ 원본의 \'부동산 연 4~7% · 창업 연 10~30%\'를 실제 통계로 다시 따져봤어요"')
replace_block('def overlay(fr, t, k):', '_av = {}', '''def overlay(fr, t, k):
    lt = t - S[k][0]; dk = dur(k)
    if k == 1:
        round_badge(fr, lt, "ROUND 1 · 월 수입")
        card(fr, 566, "수익형 부동산 임대수익률 연 약 2~3% → 월 약 50~75만", LDC, (50, 12, 10), clamp01((lt - 0.2) / 0.15), 40)
        card(fr, 651, "상가 임차 소상공인 평균 영업이익 연 4,800만 (월 약 400만)", EXC, (10, 25, 60), clamp01((lt - dk * 0.45) / 0.15), 38)
        for i, (tc, tx) in enumerate(zip(T_C, ["월 400만!", "5배 차이!", "사장님 파워!"])):
            dmg(fr, t, tc + 0.03, tx, JX + 60, 780 + i * 80, (170, 210, 255), 64, rise=0)
        note(fr, "※ 원본의 '부동산 연 4~7%'는 현실보다 높아요 (서울 상권 1.8~2.7%, 소규모 상가 약 2.1%) · 세전\\n※ 영업이익: 중기부·소진공 상가건물임대차 실태조사(2024년 기준) · 소상공인 10명 중 4명은 월 200만 미만", clamp01((lt - 0.3) / 0.3))
    elif k == 2:
        round_badge(fr, lt, "ROUND 2 · 부동산의 반격")
        card(fr, 566, "창업 기업 5년 생존율 36.5% (1년 생존율 63.9%)", EXC, (10, 25, 60), clamp01((lt - 0.2) / 0.15), 42)
        card(fr, 651, "숙박·음식점업 5년 생존율 27.8% · 소멸률 1위", EXC, (10, 25, 60), clamp01((lt - dk * 0.35) / 0.15), 42)
        card(fr, 736, "2024년 폐업 신고 100만 8천 명 (사상 첫 100만)", (200, 80, 80), (50, 10, 10), clamp01((lt - dk * 0.62) / 0.15), 42)
        for i, (ta, tx) in enumerate(zip(T_A2, ["생존율 36.5%!", "폐업 100만!"])):
            dmg(fr, t, ta + 0.03, tx, WX - 40, 880, (255, 180, 170), 70, rise=20)
        note(fr, "※ 국가데이터처 2025년 기업생멸행정통계(2026년 10월) · 국세청 국세통계(2024년 폐업, 절반이 '사업 부진')", clamp01((lt - 0.3) / 0.3))
    elif k == 3:
        round_badge(fr, lt, "ROUND 3 · 숨은 계산")
        card(fr, 566, "사장님 월 400만 = 내 인건비 포함", EXC, (10, 25, 60), clamp01((lt - 0.2) / 0.15), 44)
        card(fr, 651, "하루 10시간 · 월 26일 → 시급 약 1.5만 원", EXC, (10, 25, 60), clamp01((lt - dk * 0.3) / 0.15), 44)
        card(fr, 736, "부동산도 공실 · 시세 하락 · 관리 부담", LDC, (50, 12, 10), clamp01((lt - dk * 0.62) / 0.15), 44)
        note(fr, "※ 2026년 최저시급 10,320원 · 창업비 중 인테리어·권리금은 폐업 시 회수가 어려워요\\n※ 부동산은 원금이 자산으로 남지만, 가격이 떨어지면 손실도 가능", clamp01((lt - 0.3) / 0.3))
    elif k == 4:
        e = ease_out(lt / 0.3)
        rrect(fr, (50, 400 + (1 - e) * 60, 1030, 990), 36, (10, 10, 14, int(238 * e)), GOLD[1] + (int(255 * e),), 5)
        badge(fr, "심판 판정: 박빙!", W / 2, 465, 44, (160, 20, 30), WHITE, e)
        rows = [("시간 팔기 싫고 자산 지키기", "부동산 투자", LDC, 0.3), ("경험 · 실력 · 실패 감당 가능", "개인사업 창업", EXC, dk * 0.42),
                ("월 수입만 보면", "창업 우세", EXC, dk * 0.62), ("생존 · 원금 보존은", "부동산 우세", LDC, dk * 0.8)]
        for i, (a_, b_, col, t0) in enumerate(rows):
            if lt < t0: continue
            y = 560 + i * 100
            rrect(fr, (80, y - 42, 1000, y + 42), 22, col + (60,), col + (255,), 3)
            im1 = text_img(a_, 38, fill=WHITE)
            fr.alpha_composite(im1, (100, int(y - im1.height / 2)))
            im2 = text_img(b_, 44 if len(b_) < 8 else 38, fill=WHITE, stroke=4, stroke_fill=INK)
            paste(fr, im2, 990 - im2.width / 2, y, pop(lt, t0), 1)
        note(fr, "※ 평균 영업이익은 살아남은 가게 기준이에요 · 업종·입지·경험에 따라 결과는 천차만별 · 투자 권유 아님", clamp01((lt - 0.5) / 0.3))
    elif k == 5:
        paste(fr, text_img("당신의 선택은?", 130, glow=(255, 190, 80)), W / 2, 500, pop(lt, 0), 1)
        for i, (num, x, col) in enumerate((("1", JX, LDC), ("2", WX, EXC))):
            t0 = 0.4 + i * 0.25
            if lt > t0:
                star_burst(fr, x, 680, 100, col, 1, n=10, rot=lt * 1.5 * (1 if i else -1))
                paste(fr, text_img(num, 130, fill=WHITE, stroke=7, stroke_fill=INK), x, 675, pop(lt, t0) * (1 + 0.07 * math.sin(lt * 9 + i * 3)), 1)
                paste(fr, emoji("🏢" if i == 0 else "🏪", 96), x + 120, 620, pop(lt, t0 + 0.15), 1, rot=12 * math.sin(lt * 6 + i))
        if lt > 0.9:
            badge(fr, "번호 + 이유 댓글로!", W / 2, 820, 58, (160, 20, 30), WHITE, 1)

''')
rep('drop_blocks(fr, t, T_LV, jx, CY - 240, "폭락", (40, 90, 220))', 'drop_blocks(fr, t, T_LV, jx, CY - 290, "공실", (200, 40, 50))')
rep('drop_blocks(fr, t, T_LV, wx, CY - 290, "5억 부족", (200, 40, 50))', 'drop_blocks(fr, t, T_LV, wx, CY - 240, "시급 1.5만", (40, 90, 220))')
rep('impact(fr, t, T_LV, jx, CY - 230, (255, 90, 60))', 'impact(fr, t, T_LV, jx, CY - 280, (255, 90, 60))')
rep('impact(fr, t, T_LV, wx, CY - 280, (255, 90, 60))', 'impact(fr, t, T_LV, wx, CY - 230, (255, 90, 60))')
s = s.replace('mix21.wav', 'mix24.wav').replace('reel21.mp4', 'reel24.mp4').replace('p21_{s}', 'p24_{s}')
assert '"btc"' not in s and '비트코인' not in s, [l for l in s.split('\n') if '비트코인' in l or '"btc"' in l][:5]
open('render24.py', 'w').write(s)
