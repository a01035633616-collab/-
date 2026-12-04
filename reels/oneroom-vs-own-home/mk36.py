s = open('render34.py').read()
def replace_block(start, end, new):
    global s
    a = s.index(start); b = s.index(end, a)
    s = s[:a] + new + s[b:]
def rep(a, b):
    global s
    assert a in s, a[:80]; s = s.replace(a, b)

rep('f"{D}/g24/n{i}.wav"', 'f"{D}/g26/n{i}.wav"')
rep('LDC = (110, 190, 255)    # 강남 전세 (sky)', 'LDC = (235, 80, 80)      # 원룸 월세 (red)')
rep('EXC = (240, 175, 60)     # 경기 자가 (gold)', 'EXC = (80, 150, 255)     # 내 집 (blue)')
rep('plate, ey = "경기 자가", 285', 'plate, ey = "1시간 내 집", 285')
rep('plate, ey = "강남 전세", 285', 'plate, ey = "원룸 월세", 285')
replace_block('T_E1 = [S[1][0]', 'def hp_at', '''T_W1 = [S[1][0] + dur(1) * f for f in (0.35, 0.7)]           # R1 원룸 punches (시간)
T_H2 = [S[2][0] + dur(2) * f for f in (0.4, 0.8)]            # R2 내 집 punches (월세 증발)
T_H3 = [S[3][0] + dur(3) * f for f in (0.45, 0.7, 0.9)]      # R3 내 집 combo (10년 계산)
T_F4 = (S[4][0] + dur(4) * 0.4, S[4][0] + dur(4) * 0.85)     # R4: 내 집 jab, 원룸 punch (시간 5천만)
T_KO = 9999
T_FOLLOW = S[6][0] + dur(6) * 0.5
T_TAP = S[6][1] + 0.15
T_LV = S[4][1]
LAND_PUNCH = T_W1 + [T_F4[1]]
EXEC_PUNCH = T_H2 + T_H3 + [T_F4[0]]
ALL_HITS = LAND_PUNCH + EXEC_PUNCH
T_C = T_H3

''')
replace_block('def hp_at(t):', 'def ko_fall', '''def hp_at(t):
    l, e = 100.0, 100.0   # l = 원룸, e = 내 집
    for x in T_W1: e -= 13 * ease_out((t - x) / 0.3)
    for x in T_H2: l -= 10 * ease_out((t - x) / 0.3)
    for x in T_H3: l -= 11 * ease_out((t - x) / 0.25)
    l -= 8 * ease_out((t - T_F4[0]) / 0.3)
    e -= 10 * ease_out((t - T_F4[1]) / 0.3)
    return max(l, 0), e

''')
replace_block('CAPS = [', 'def caption', '''CAPS = [
    "하루 2시간의 자유 vs 내 집 마련, 직장 앞 원룸 월세 vs 1시간 거리 내 집",
    "R1 원룸: 출퇴근 10분 · 저녁이 있는 삶 · 하루 2시간 = 10년 5,000시간",
    "R2 내 집: 서울 원룸 평균 월세 70만 원은 소멸 · 대출 상환엔 원금이 쌓여요",
    "R3 같은 돈 10년: 원룸+예금 약 3.6억 vs 내 집 약 4.5억",
    "R4 앞으로: 집값 연 2%↑면 내 집 승 · 정체되면 원룸 승 · 시간 가치 약 5천만",
    "판정승 내 집 · 저녁 2시간이 더 소중하면 원룸도 정답",
    "1 원룸 월세 · 2 1시간 거리 내 집, 번호+이유 댓글로!",
]

''')
rep('paste(fr, text_img("같은 5억으로 어디에 살까?", 82, glow=(255, 190, 80)), W / 2, 285, pop(lt, 0.0), clamp01(lt / 0.1))',
    'paste(fr, text_img("하루 2시간의 자유 vs 내 집", 80, glow=(255, 190, 80)), W / 2, 285, pop(lt, 0.0), clamp01(lt / 0.1))')
rep('badge(fr, "내 돈 5억, 대출 없이 비교", W / 2, 385, 40,', 'badge(fr, "같은 월 예산 · 내 돈 2억으로 비교", W / 2, 385, 38,')
rep('name, subs, col = (("강남 전세", ("보증금 5억", "입지 · 학군 최고"), LDC) if side == 0 else ("경기도 자가", ("5억 아파트 매수", "내 집 · 갱신 걱정 0"), EXC))',
    'name, subs, col = (("원룸 월세", ("직장 앞 · 출퇴근 10분", "월세 약 70만"), LDC) if side == 0 else ("내 집", ("편도 1시간 · 5억 집", "대출 3억 · 월 143만"), EXC))')
rep('paste(fr, text_img("5억", 160, fill=WHITE, stroke=6, stroke_fill=INK, glow=col), cx, 690, pop(lt, 0.3 + side * 0.2), 1)',
    'paste(fr, text_img(("10분" if side == 0 else "1시간"), 140, fill=WHITE, stroke=6, stroke_fill=INK, glow=col), cx, 690, pop(lt, 0.3 + side * 0.2), 1)')
rep('paste(fr, text_img("어디 살래?", 150,', 'paste(fr, text_img("뭘 고를까?", 150,')
rep('if k == 2 and t > T_G2[1] + 0.5: lf = "happy"\n    if k == 3 and t > T_E3[2] + 0.5: ef = "happy"\n    if k >= 5: ef = "happy"',
    'if k == 1 and t > T_W1[1] + 0.5: lf = "happy"\n    if k == 3 and t > T_H3[2] + 0.5: ef = "happy"\n    if k >= 5: ef = "happy"')
replace_block('def overlay(fr, t, k):', '    elif k == 6:\n        paste(fr, text_img("당신의 선택은?"', '''def overlay(fr, t, k):
    lt = t - S[k][0]; dk = dur(k)
    if k == 1:
        round_badge(fr, lt, "ROUND 1 · 원룸의 선제공격")
        card(fr, 566, "출퇴근 10분 · 퇴근 후 저녁이 있는 삶", LDC, (50, 12, 12), clamp01((lt - 0.2) / 0.15), 46)
        card(fr, 651, "하루 2시간 × 250일 × 10년 = 약 5,000시간", LDC, (50, 12, 12), clamp01((lt - dk * 0.45) / 0.15), 44)
        for i, (x, tx) in enumerate(zip(T_W1, ["출퇴근 10분!", "5,000시간!"])):
            dmg(fr, t, x + 0.03, tx, WX - 40, 860, (255, 190, 180), 66, rise=20)
        note(fr, "※ 1시간 거리 = 경기권에서 서울 도심 출퇴근 가정 · 이사·이직도 자유", clamp01((lt - 0.3) / 0.3))
    elif k == 2:
        round_badge(fr, lt, "ROUND 2 · 내 집의 반격")
        card(fr, 566, "서울 원룸 평균 월세 약 70만 원 (보증금 1천만)", LDC, (50, 12, 12), clamp01((lt - 0.2) / 0.15), 42)
        card(fr, 651, "월세는 소멸 · 대출 상환액엔 원금이 들어 있어 자산으로", EXC, (10, 25, 60), clamp01((lt - dk * 0.4) / 0.15), 38)
        for i, (x, tx) in enumerate(zip(T_H2, ["월세 증발!", "원금 쌓기!"])):
            dmg(fr, t, x + 0.03, tx, JX + 60, 860, (170, 210, 255), 70, rise=20)
        note(fr, "※ 다방 2026년 10월 서울 원룸 · 대출 3억·4%·30년 원리금 월 약 143만(이 중 원금 약 43만)", clamp01((lt - 0.3) / 0.3))
    elif k == 3:
        round_badge(fr, lt, "ROUND 3 · 같은 돈으로 10년 계산")
        card(fr, 566, "원룸: 월세 내고 남는 돈 예금 → 약 3.6억", LDC, (50, 12, 12), clamp01((lt - 0.2) / 0.15), 44)
        card(fr, 651, "내 집: 경기 10년 상승률(연 3.3%) → 순자산 약 4.5억", EXC, (10, 25, 60), clamp01((lt - dk * 0.4) / 0.15), 40)
        for i, (x, tx) in enumerate(zip(T_H3, ["4.5억!", "+9천만!", "내 집!"])):
            dmg(fr, t, x + 0.03, tx, JX + 60, 780 + i * 80, (170, 210, 255), 62, rise=0)
        note(fr, "※ 둘 다 내 돈 2억·월 143만 예산 · 원룸은 차액을 예금 3.57%(세후) · 월세 연 3% 인상 · 경기 KB 2015.8→2025.8", clamp01((lt - 0.3) / 0.3))
    elif k == 4:
        a = clamp01(lt / 0.15)
        rrect(fr, (70, 418, 1010, 470), 16, (130, 70, 200) + (int(235 * a),))
        paste(fr, text_img("ROUND 4 · 앞으로는?   ⚠ 예측", 40, fill=WHITE, shadow=False), W / 2, 444, 1, a)
        card(fr, 536, "집값 연 2%↑ 오르면 → 내 집 승", EXC, (10, 25, 60), clamp01((lt - 0.15) / 0.15), 44)
        card(fr, 621, "집값이 정체(0%)되면 → 원룸 승 (약 3.6억 vs 2.6억)", LDC, (50, 12, 12), clamp01((lt - dk * 0.3) / 0.15), 40)
        card(fr, 706, "출퇴근 5,000시간 × 최저시급 = 약 5,200만 원", LDC, (50, 12, 12), clamp01((lt - dk * 0.55) / 0.15), 42)
        card(fr, 791, "지금 주담대 4.88%면 손익분기는 연 약 2.3%", (200, 170, 60), (40, 30, 8), clamp01((lt - dk * 0.75) / 0.15), 42)
        dmg(fr, t, T_F4[0] + 0.03, "2%면 승!", WX - 40, 900, (170, 210, 255), 62, rise=10)
        dmg(fr, t, T_F4[1] + 0.03, "시간 = 5천만!", JX + 60, 900, (255, 190, 180), 62, rise=10)
        note(fr, "※ 2026년 최저시급 10,320원 · 예측은 예측일 뿐", clamp01((lt - 0.3) / 0.3))
    elif k == 5:
        a = clamp01(lt / 0.2)
        paste(fr, text_img("판정승!", 210, fill=WHITE, stroke=12, stroke_fill=(40, 90, 200), glow=(90, 160, 255)), W / 2, 560, pop(lt, 0.0, 0.3), a, rot=-5)
        badge(fr, "승자: 1시간 거리 내 집", W / 2, 745, 52, (30, 70, 160), WHITE, clamp01((lt - 0.3) / 0.2))
        badge(fr, "저녁 2시간이 더 소중하면 → 원룸도 정답", W / 2, 840, 38, (150, 30, 30), WHITE, clamp01((lt - dk * 0.4) / 0.2))
        note(fr, "※ 단순 시뮬레이션 · 지역·노선·금리에 따라 결과는 달라요 · 투자 권유 아님", clamp01((lt - 0.3) / 0.3))
''')
rep('paste(fr, emoji("🔑" if i == 0 else "🏡", 96)', 'paste(fr, emoji("⏰" if i == 0 else "🏡", 96)')
rep('"부동산 링  EP.20"', '"부동산 링  EP.22"')
rep('((0, av, "강남 전세", LDC), (1, sv, "경기도 자가", EXC))', '((0, av, "원룸 월세", LDC), (1, sv, "1시간 내 집", EXC))')
s = s.replace('mix34.wav', 'mix36.wav').replace('reel34.mp4', 'reel36.mp4').replace('p34_{s}', 'p36_{s}')
for bad in ('강남 전세', '경기 자가', 'T_E1', 'T_G2'):
    assert bad not in s, (bad, [l for l in s.split('\n') if bad in l][:3])
open('render36.py', 'w').write(s)
