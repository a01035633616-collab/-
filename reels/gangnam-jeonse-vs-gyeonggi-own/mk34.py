s = open('render30.py').read()
def replace_block(start, end, new):
    global s
    a = s.index(start); b = s.index(end, a)
    s = s[:a] + new + s[b:]
def rep(a, b):
    global s
    assert a in s, a[:80]; s = s.replace(a, b)

rep('f"{D}/g20/n{i}.wav"', 'f"{D}/g24/n{i}.wav"')
rep('NL = 6', 'NL = 7')
rep('4: ("judge", "판정!")', '5: ("judge", "판정!")')
rep('LDC = (240, 175, 60)     # 집주인 (gold)', 'LDC = (110, 190, 255)    # 강남 전세 (sky)')
rep('EXC = (110, 190, 255)    # 월세족 (sky)', 'EXC = (240, 175, 60)     # 경기 자가 (gold)')
rep('plate, ey = "집주인", 285', 'plate, ey = "경기 자가", 285')
rep('plate, ey = "월세족", 285', 'plate, ey = "강남 전세", 285')
rep('d.rounded_rectangle(R(cx - 90, 422, cx + 90, 474)', 'd.rounded_rectangle(R(cx - 110, 422, cx + 110, 474)')
# kinds: left rent (강남 전세), right buy (경기 자가)
s = s.replace('"buy" if side == 0 else "rent"', '"rent" if side == 0 else "buy"')
rep('fighter(fr, jx + lsh, CY + bob, "buy", lf, +1, lp, 1.0, rot=(7 if ll < 0.3 else 0))', 'fighter(fr, jx + lsh, CY + bob, "rent", lf, +1, lp, 1.0, rot=(7 if ll < 0.3 else 0))')
rep('fighter(fr, wx + esh, CY - bob, "rent", ef, -1, ep, 1.0, rot=(-7 if le < 0.3 else 0))', 'fighter(fr, wx + esh, CY - bob, "buy", ef, -1, ep, 1.0, rot=(-7 if le < 0.3 else 0))')
replace_block('T_P1 = [S[1][0]', 'def hp_at', '''T_E1 = [S[1][0] + dur(1) * f for f in (0.45, 0.8)]           # R1 경기 -> 강남 (현실 체크)
T_G2 = [S[2][0] + dur(2) * f for f in (0.4, 0.75)]           # R2 강남 반격
T_E3 = [S[3][0] + dur(3) * f for f in (0.3, 0.55, 0.8)]      # R3 경기 combo (10년)
T_E4 = [S[4][0] + dur(4) * f for f in (0.45, 0.85)]          # R4 경기 (전망)
T_KO = 9999
T_FOLLOW = S[6][0] + dur(6) * 0.5
T_TAP = S[6][1] + 0.15
T_LV = S[4][1]
LAND_PUNCH = T_G2                # 강남 전세 punches (left)
EXEC_PUNCH = T_E1 + T_E3 + T_E4  # 경기 자가 punches (right)
ALL_HITS = LAND_PUNCH + EXEC_PUNCH
T_C = T_E3

''')
replace_block('def hp_at(t):', 'def ko_fall', '''def hp_at(t):
    l, e = 100.0, 100.0   # l = 강남 전세, e = 경기 자가
    for x in T_E1: l -= 8 * ease_out((t - x) / 0.3)
    for x in T_G2: e -= 16 * ease_out((t - x) / 0.3)
    for x in T_E3: l -= 11 * ease_out((t - x) / 0.25)
    for x in T_E4: l -= 9 * ease_out((t - x) / 0.3)
    return max(l, 0), e

''')
replace_block('CAPS = [', 'def caption', '''CAPS = [
    "같은 5억으로 어디에 살까? 강남 전세 vs 경기도 자가",
    "R1 현실 체크: 강남권 아파트 평균 전세 약 8.4억 → 5억은 소형·구축",
    "R2 강남 전세의 반격: 출퇴근 · 학군 · 인프라 · 시간도 돈",
    "R3 10년 성적: 경기 아파트 +38.6% → 5억이 약 6.9억 · 보증금은 5억 그대로",
    "R4 앞으로: 서울 전셋값 39개월 연속 상승 · 2027 입주 급감 → 보증금 인상 위험",
    "판정승 경기도 자가 · 직장·학교가 강남이면 강남 전세도 의미 있어요",
    "1 강남 전세 · 2 경기도 자가, 번호+이유 댓글로!",
]

''')
rep('paste(fr, text_img("똑같이 10억, 10년 뒤?", 88, glow=(255, 190, 80)), W / 2, 285, pop(lt, 0.0), clamp01(lt / 0.1))',
    'paste(fr, text_img("같은 5억으로 어디에 살까?", 82, glow=(255, 190, 80)), W / 2, 285, pop(lt, 0.0), clamp01(lt / 0.1))')
rep('badge(fr, "누가 더 부자?", W / 2, 385, 42,', 'badge(fr, "내 돈 5억, 대출 없이 비교", W / 2, 385, 40,')
rep('name, subs, col = (("집주인", ("10억 아파트 매수", "주거비 0원"), LDC) if side == 0 else ("월세족", ("10억 전액 투자", "월세 살기"), EXC))',
    'name, subs, col = (("강남 전세", ("보증금 5억", "입지 · 학군 최고"), LDC) if side == 0 else ("경기도 자가", ("5억 아파트 매수", "내 집 · 갱신 걱정 0"), EXC))')
rep('paste(fr, text_img("10억", 150, fill=WHITE, stroke=6, stroke_fill=INK, glow=col), cx, 690, pop(lt, 0.3 + side * 0.2), 1)',
    'paste(fr, text_img("5억", 160, fill=WHITE, stroke=6, stroke_fill=INK, glow=col), cx, 690, pop(lt, 0.3 + side * 0.2), 1)')
rep('paste(fr, text_img("승자는?", 160,', 'paste(fr, text_img("어디 살래?", 150,')
rep('if k == 1 and t > T_P1[1] + 0.5: lf = "happy"\n    if k == 2 and t > T_C[2] + 0.5: ef = "happy"\n    if k >= 4: lf = "happy"',
    'if k == 2 and t > T_G2[1] + 0.5: lf = "happy"\n    if k == 3 and t > T_E3[2] + 0.5: ef = "happy"\n    if k >= 5: ef = "happy"')
replace_block('def overlay(fr, t, k):', '    elif k == 5:\n        paste(fr, text_img("당신의 선택은?"', '''def overlay(fr, t, k):
    lt = t - S[k][0]; dk = dur(k)
    if k == 1:
        round_badge(fr, lt, "ROUND 1 · 현실 체크")
        card(fr, 566, "강남 11개구 아파트 평균 전세 약 8.4억 (KB 2026.10)", LDC, (10, 30, 60), clamp01((lt - 0.2) / 0.15), 40)
        card(fr, 651, "5억이면 강남은 소형 · 구축 위주", LDC, (10, 30, 60), clamp01((lt - dk * 0.45) / 0.15), 44)
        for i, (x, tx) in enumerate(zip(T_E1, ["8.4억!", "소형·구축!"])):
            dmg(fr, t, x + 0.03, tx, JX + 60, 860, (255, 210, 120), 70, rise=20)
        note(fr, "※ 강남구만 보면 평균 전세는 더 높아요 · 원본 '월 170만'은 과다 → 대출 3억·4%·30년이면 약 143만", clamp01((lt - 0.3) / 0.3))
    elif k == 2:
        round_badge(fr, lt, "ROUND 2 · 강남 전세의 반격")
        card(fr, 566, "출퇴근 · 학군 · 병원 · 인프라 최고", LDC, (10, 30, 60), clamp01((lt - 0.2) / 0.15), 46)
        card(fr, 651, "경기→강남 출퇴근 하루 왕복 1~2시간", LDC, (10, 30, 60), clamp01((lt - dk * 0.45) / 0.15), 44)
        for i, (x, tx) in enumerate(zip(T_G2, ["학군!", "시간은 돈!"])):
            dmg(fr, t, x + 0.03, tx, WX - 40, 860, (170, 210, 255), 70, rise=20)
        note(fr, "※ 출퇴근 시간은 지역·노선에 따라 크게 달라요", clamp01((lt - 0.3) / 0.3))
    elif k == 3:
        round_badge(fr, lt, "ROUND 3 · 10년 성적표")
        card(fr, 566, "경기 아파트 10년 +38.6% → 5억이 약 6.9억", EXC, (50, 35, 8), clamp01((lt - 0.2) / 0.15), 44)
        card(fr, 651, "전세 보증금은 10년 뒤에도 5억 그대로", LDC, (10, 30, 60), clamp01((lt - dk * 0.45) / 0.15), 44)
        for i, (x, tx) in enumerate(zip(T_E3, ["+38.6%!", "+1.9억!", "내 집!"])):
            dmg(fr, t, x + 0.03, tx, JX + 60, 780 + i * 80, (255, 210, 120), 62, rise=0)
        note(fr, "※ KB 2015년 8월 → 2025년 8월 · 올해(1~10월) 경기 아파트 +6.21% · 취득세 약 1.1% 별도", clamp01((lt - 0.3) / 0.3))
    elif k == 4:
        a = clamp01(lt / 0.15)
        rrect(fr, (70, 418, 1010, 470), 16, (130, 70, 200) + (int(235 * a),))
        paste(fr, text_img("ROUND 4 · 앞으로는?   ⚠ 예측", 40, fill=WHITE, shadow=False), W / 2, 444, 1, a)
        card(fr, 536, "서울 아파트 전셋값 39개월 연속 상승", LDC, (10, 30, 60), clamp01((lt - 0.15) / 0.15), 44)
        card(fr, 621, "2027년 서울 입주 물량 적정치의 1/3 → 전세 더 오를 수도", LDC, (10, 30, 60), clamp01((lt - dk * 0.3) / 0.15), 38)
        card(fr, 706, "재계약 인상 5% 상한 · 새 집 구하면 시세대로", LDC, (10, 30, 60), clamp01((lt - dk * 0.5) / 0.15), 42)
        card(fr, 791, "경기 자가: 집값 하락 위험 · 지역별 편차 큼", EXC, (50, 35, 8), clamp01((lt - dk * 0.7) / 0.15), 42)
        for i, (x, tx) in enumerate(zip(T_E4, ["보증금 인상!", "입주 급감!"])):
            dmg(fr, t, x + 0.03, tx, JX + 60, 900, (255, 210, 120), 60, rise=10)
        note(fr, "※ KB 2026년 10월 · 한국부동산원·R114 입주 전망 · 예측은 예측일 뿐", clamp01((lt - 0.3) / 0.3))
    elif k == 5:
        a = clamp01(lt / 0.2)
        paste(fr, text_img("판정승!", 210, fill=WHITE, stroke=12, stroke_fill=(200, 140, 20), glow=(255, 190, 60)), W / 2, 560, pop(lt, 0.0, 0.3), a, rot=-5)
        badge(fr, "승자: 경기도 자가", W / 2, 745, 54, (160, 110, 10), WHITE, clamp01((lt - 0.3) / 0.2))
        badge(fr, "직장 · 학교가 강남이면 → 강남 전세도 OK", W / 2, 840, 38, (20, 60, 120), WHITE, clamp01((lt - dk * 0.4) / 0.2))
        note(fr, "※ 같은 내 돈 5억, 대출 없이 비교 · 단지·노선에 따라 결과는 달라요 · 투자 권유 아님", clamp01((lt - 0.3) / 0.3))
''')
rep('''    elif k == 5:
        paste(fr, text_img("당신의 선택은?"''', '''    elif k == 6:
        paste(fr, text_img("당신의 선택은?"''')
rep('paste(fr, emoji("🏠" if i == 0 else "💵", 96)', 'paste(fr, emoji("🔑" if i == 0 else "🏡", 96)')
# referee
rep('''    if k in (2, 3) and S[k][0] - 0.1 <= t < S[k][0] + 0.55:
        return "whistle"
    if k == 4:
        return "call" if t < S[4][0] + 0.6 else "idle"
    if k == 5:
        return "cheer"''', '''    if k in (2, 3, 4) and S[k][0] - 0.1 <= t < S[k][0] + 0.55:
        return "whistle"
    if k == 5:
        return "hands_up"
    if k == 6:
        return "cheer"''')
rep('if k in (2, 3) and S[k][0] - 0.05 <= t < S[k][0] + 0.55:', 'if k in (2, 3, 4) and S[k][0] - 0.05 <= t < S[k][0] + 0.55:')
rep('add(sfx, crowd, S[4][0] + 0.2, 0.45); ', 'add(sfx, crowd, S[5][0] + 0.2, 0.45); ')
rep('add(sfx, crowd, S[4][1], 0.4)', 'add(sfx, crowd, S[5][1], 0.4)')
rep('add(sfx, bell, S[4][0] - 0.1, 0.5); add(sfx, bell, S[4][0] + 0.25, 0.45); add(sfx, bell, S[4][0] + 0.6, 0.4)',
    'add(sfx, bell, S[5][0] - 0.1, 0.5); add(sfx, bell, S[5][0] + 0.25, 0.45)')
rep('    add(sfx, whistle_ref, S[2][0] - 0.05, 0.25); add(sfx, whistle_ref, S[3][0] - 0.05, 0.25)',
    '    for k_ in (2, 3, 4): add(sfx, whistle_ref, S[k_][0] - 0.05, 0.25)')
rep('"부동산 링  EP.18"', '"부동산 링  EP.20"')
rep('((0, av, "집주인", LDC), (1, sv, "월세족", EXC))', '((0, av, "강남 전세", LDC), (1, sv, "경기도 자가", EXC))')
s = s.replace('mix30.wav', 'mix34.wav').replace('reel30.mp4', 'reel34.mp4').replace('p30_{s}', 'p34_{s}')
for bad in ('집주인', '월세족', 'T_P1'):
    assert bad not in s, (bad, [l for l in s.split('\n') if bad in l][:3])
open('render34.py', 'w').write(s)
