s = open('render42.py').read()
def replace_block(start, end, new):
    global s
    a = s.index(start); b = s.index(end, a)
    s = s[:a] + new + s[b:]
def rep(a, b):
    global s
    assert a in s, a[:80]; s = s.replace(a, b)

rep('f"{D}/g32/n{i}.wav"', 'f"{D}/g33/n{i}.wav"')
rep('# 청약통장 (blue)', '# 대출 상환 (blue)'); rep('# 청약 blue', '# 상환 blue')
replace_block('    if kind == "buy":    # 미국 지수', '    if face == "hurt":', '''    if kind == "buy":    # 미국 지수: 왕관(판정승) + 상승 차트
        d.polygon(R(cx - 40, 62, cx - 40, 18, cx - 20, 40, cx, 10, cx + 20, 40, cx + 40, 18, cx + 40, 62), fill=(255, 215, 60), outline=INK)
        d.line(R(cx - 130, 505, cx - 60, 480, cx - 10, 495, cx + 60, 455, cx + 120, 440), fill=(60, 220, 120), width=7 * s, joint="curve")
        d.polygon(R(cx + 120, 425, cx + 145, 435, cx + 122, 458), fill=(60, 220, 120))
        plate, ey = "미국지수", 285
    else:                # 대출 상환: 동전 더미
        for i in range(3):
            d.ellipse(R(cx - 40, 500 - i * 14, cx + 40, 524 - i * 14), fill=(255, 215, 80), outline=INK, width=3 * s)
        plate, ey = "대출상환", 285
''')
replace_block('T_L1 = [S[1][0]', 'def hp_at', '''T_L1 = [S[1][0] + dur(1) * f for f in (0.45, 0.85)]          # R1 상환 combo (확정·비과세)
T_H2 = [S[2][0] + dur(2) * f for f in (0.45, 0.85)]          # R2 미국 지수 combo (수익)
T_L3 = [S[3][0] + dur(3) * 0.7]                              # R3 바로잡기 (차이 과장)
T_F4 = (S[4][0] + dur(4) * 0.55, S[4][0] + dur(4) * 0.85)    # R4: 상환이 지수에 한 방 (잃어버린 10년)
T_KO = 9999
T_FOLLOW = S[6][0] + 0.2
T_TAP = S[6][1] + 0.15
T_LV = S[4][1]
LAND_PUNCH = T_L1 + T_L3 + [T_F4[0]]
EXEC_PUNCH = T_H2 + [T_F4[1]]
ALL_HITS = LAND_PUNCH + EXEC_PUNCH
T_C = T_H2

''')
replace_block('def hp_at(t):', 'def ko_fall', '''def hp_at(t):
    l, e = 100.0, 100.0   # l = 대출 상환, e = 미국 지수
    for x in T_L1: e -= 6 * ease_out((t - x) / 0.3)
    for x in T_H2: l -= 13 * ease_out((t - x) / 0.3)
    for x in T_L3: e -= 5 * ease_out((t - x) / 0.3)
    e -= 7 * ease_out((t - T_F4[0]) / 0.3)
    l -= 8 * ease_out((t - T_F4[1]) / 0.3)
    return l, e

''')
replace_block('CAPS = [', 'def caption', '''CAPS = [
    "여윳돈 1억, 대출 상환 vs 미국 지수(S&P500)?",
    "R1 대출 상환: 금리 4% = 확정 수익 · 세금 0원",
    "R2 미국 지수: 연 8~10% 가정 · 10년 수익 약 1.16~1.59억",
    "R3 바로잡기: 10년 차이는 1.7~2.2억(X) → 약 0.7~1.1억",
    "R4 앞으로: 수익률은 가정일 뿐 · 2000년대 10년간 마이너스",
    "판정승 미국 지수 · 10년 못 버티거나 금리 높으면 상환",
    "배우자·친구한테 보내서 물어보세요!",
]

''')
rep('paste(fr, text_img("매달 50만 원, 어디에?", 82,', 'paste(fr, text_img("여윳돈 1억, 어디에?", 84,')
rep('badge(fr, "같은 돈 · 10년 적립 비교"', 'badge(fr, "같은 1억 · 10년 비교"')
rep('name, subs, col = (("청약통장", ("원금 보장 · 내 집 티켓", "2년 이상 금리"), LDC) if side == 0 else ("미국 지수", ("S&P500 ETF 적립", "지난 10년(달러)"), EXC))',
    'name, subs, col = (("대출 상환", ("1억 조기상환", "주담대 금리"), LDC) if side == 0 else ("미국 지수", ("S&P500에 1억", "장기 평균 가정"), EXC))')
rep('("연 3.1%" if side == 0 else "연 13%대")', '("연 4%" if side == 0 else "연 8~10%")')
rep('if k == 1 and t > T_L1[1] + 0.5: lf = "happy"\n    if k == 2 and t > T_H2[1] + 0.5: ef = "happy"\n    if k == 3 and t > T_L3[0] + 0.5: lf = "happy"\n    if k >= 5: lf = "happy"; ef = "happy"',
    'if k == 1 and t > T_L1[1] + 0.5: lf = "happy"\n    if k == 2 and t > T_H2[1] + 0.5: ef = "happy"\n    if k == 3 and t > T_L3[0] + 0.5: lf = "happy"\n    if k >= 5: ef = "happy"')
replace_block('def overlay(fr, t, k):', '    elif k == 6:\n        paste(fr, text_img("당신의 선택은?"', '''def overlay(fr, t, k):
    lt = t - S[k][0]; dk = dur(k)
    if k == 1:
        round_badge(fr, lt, "ROUND 1 · 대출 상환 펀치")
        card(fr, 566, "1억 갚으면 이자 연 400만 원 절약 (금리 4%)", LDC, (10, 25, 60), clamp01((lt - 0.15) / 0.15), 42)
        card(fr, 651, "확정 수익 · 세금 0원 · 손실 0원", LDC, (10, 25, 60), clamp01((lt - dk * 0.45) / 0.15), 44)
        for i, (x, tx) in enumerate(zip(T_L1, ["확정 4%!", "세금 0!"])):
            dmg(fr, t, x + 0.03, tx, WX - 40, 820 + i * 80, (170, 210, 255), 64, rise=0)
    elif k == 2:
        round_badge(fr, lt, "ROUND 2 · 미국 지수의 반격")
        card(fr, 566, "S&P500 연 8~10% 가정 (과거 장기 평균)", EXC, (50, 12, 12), clamp01((lt - 0.15) / 0.15), 44)
        card(fr, 651, "10년 뒤 수익 약 1.16억~1.59억", EXC, (50, 12, 12), clamp01((lt - dk * 0.4) / 0.15), 46)
        for i, (x, tx) in enumerate(zip(T_H2, ["1.16억!", "최대 1.59억!"])):
            dmg(fr, t, x + 0.03, tx, JX + 60, 820 + i * 80, (255, 190, 180), 64, rise=0)
    elif k == 3:
        round_badge(fr, lt, "ROUND 3 · 원본 바로잡기")
        card(fr, 566, "상환도 복리로 계산하면 10년 약 4,800만 (4,000만 X)", LDC, (10, 25, 60), clamp01((lt - 0.1) / 0.15), 40)
        card(fr, 651, "10년 차이  1.7~2.2억(X)  →  약 0.7~1.1억", (200, 170, 60), (40, 30, 8), clamp01((lt - dk * 0.35) / 0.15), 44)
        dmg(fr, t, T_L3[0] + 0.03, "과장 컷!", WX - 40, 860, (170, 210, 255), 72, rise=20)
    elif k == 4:
        a = clamp01(lt / 0.15)
        rrect(fr, (70, 418, 1010, 470), 16, (130, 70, 200) + (int(235 * a),))
        paste(fr, text_img("ROUND 4 · 앞으로는?   ⚠ 예측", 40, fill=WHITE, shadow=False), W / 2, 444, 1, a)
        card(fr, 536, "연 8~10%는 가정 · 미래 수익률 보장 X", FORE, (30, 15, 50), clamp01((lt - 0.1) / 0.15), 44)
        card(fr, 621, "2000년대 10년간 S&P500 마이너스 (잃어버린 10년)", FORE, (30, 15, 50), clamp01((lt - dk * 0.35) / 0.15), 40)
        card(fr, 706, "매도 차익엔 세금 · 환율도 변수", (200, 170, 60), (40, 30, 8), clamp01((lt - dk * 0.6) / 0.15), 44)
        dmg(fr, t, T_F4[0] + 0.03, "10년 마이너스!", WX - 40, 900, (200, 170, 255), 58, rise=10)
        dmg(fr, t, T_F4[1] + 0.03, "그래도 장기 우상향!", JX + 60, 900, (255, 190, 180), 54, rise=10)
        note(fr, "※ 예측은 예측일 뿐 · 자세한 계산·출처는 캡션", clamp01((lt - 0.3) / 0.3))
    elif k == 5:
        a = clamp01(lt / 0.2)
        paste(fr, text_img("판정승!", 210, fill=WHITE, stroke=12, stroke_fill=(170, 30, 40), glow=(255, 90, 90)), W / 2, 560, pop(lt, 0.0, 0.3), a, rot=-5)
        badge(fr, "승자: 미국 지수 (10년 이상 버틸 때)", W / 2, 745, 46, (160, 30, 40), WHITE, clamp01((lt - 0.3) / 0.2))
        badge(fr, "금리 높거나 불안하면 → 대출 상환", W / 2, 840, 40, (30, 70, 160), WHITE, clamp01((lt - dk * 0.35) / 0.2))
''')
rep('emoji("🏠" if i == 0 else "📈", 96)', 'emoji("🏦" if i == 0 else "📈", 96)')
rep('"EP.32", W - 110', '"EP.33", W - 110')
rep('((0, av, "청약통장", LDC), (1, sv, "미국 지수", EXC))', '((0, av, "대출 상환", LDC), (1, sv, "미국 지수", EXC))')
s = s.replace('mix42.wav', 'mix43.wav').replace('reel42.mp4', 'reel43.mp4').replace('p42_{s}', 'p43_{s}')
for bad in ('청약', 'g32'):
    assert bad not in s, (bad, [l for l in s.split('\n') if bad in l][:3])
open('render43.py', 'w').write(s)
