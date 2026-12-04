s = open('render36.py').read()
def replace_block(start, end, new):
    global s
    a = s.index(start); b = s.index(end, a)
    s = s[:a] + new + s[b:]
def rep(a, b):
    global s
    assert a in s, a[:80]; s = s.replace(a, b)

rep('f"{D}/g26/n{i}.wav"', 'f"{D}/g27/n{i}.wav"')
rep('LDC = (235, 80, 80)      # 원룸 월세 (red)', 'LDC = (235, 80, 80)      # 성동구 (red)')
rep('EXC = (80, 150, 255)     # 내 집 (blue)', 'EXC = (80, 150, 255)     # 마포구 (blue)')
# sprite colours: left = red (성동), right = blue (마포); crown on 성동 (가격 1위), river waves on 마포
replace_block('    if kind == "buy":\n        body0', '    # chimney', '''    if kind == "buy":
        body0, body1, roof0, roof1 = (205, 225, 255), (90, 140, 230), (60, 90, 170), (30, 50, 110)
    else:
        body0, body1, roof0, roof1 = (255, 215, 205), (230, 110, 95), (200, 45, 50), (130, 20, 30)
''')
replace_block('    if kind == "buy":   # gold crown', '    if face == "hurt":', '''    if kind == "rent":   # gold crown = 가격 1위 성동
        d.polygon(R(cx - 40, 62, cx - 40, 18, cx - 20, 40, cx, 10, cx + 20, 40, cx + 40, 18, cx + 40, 62), fill=(255, 215, 60), outline=INK)
        plate, ey = "성동구", 285
    else:                # 한강 물결 = 마포
        for yy in (488, 506):
            d.line(R(cx - 140, yy, cx - 100, yy - 10, cx - 60, yy, cx - 20, yy - 10, cx + 20, yy, cx + 60, yy - 10, cx + 100, yy, cx + 140, yy - 10), fill=(255, 255, 255, 200), width=5 * s, joint="curve")
        plate, ey = "마포구", 285
''')
replace_block('T_W1 = [S[1][0]', 'def hp_at', '''T_W1 = [S[1][0] + dur(1) * f for f in (0.3, 0.6, 0.85)]     # R1 성동 combo (가격)
T_H2 = [S[2][0] + dur(2) * f for f in (0.4, 0.8)]            # R2 마포 punches (상승률·넓이)
T_W3 = [S[3][0] + dur(3) * f for f in (0.5,)]                # R3 성동 counter (작년 18.7%)
T_F4 = (S[4][0] + dur(4) * 0.4, S[4][0] + dur(4) * 0.8)      # R4: 하락 전환, 둘 다 맞음
T_KO = 9999
T_FOLLOW = S[6][0] + dur(6) * 0.5
T_TAP = S[6][1] + 0.15
T_LV = S[4][1]
LAND_PUNCH = T_W1 + T_W3 + [T_F4[1]]
EXEC_PUNCH = T_H2 + [T_F4[0]]
ALL_HITS = LAND_PUNCH + EXEC_PUNCH
T_C = T_W1

''')
replace_block('def hp_at(t):', 'def ko_fall', '''def hp_at(t):
    l, e = 100.0, 100.0   # l = 성동, e = 마포
    for x in T_W1: e -= 9 * ease_out((t - x) / 0.3)
    for x in T_H2: l -= 11 * ease_out((t - x) / 0.3)
    for x in T_W3: e -= 9 * ease_out((t - x) / 0.3)
    l -= 9 * ease_out((t - T_F4[0]) / 0.3)
    e -= 8 * ease_out((t - T_F4[1]) / 0.3)
    return l, e

''')
replace_block('CAPS = [', 'def caption', '''CAPS = [
    "성동구 vs 마포구, 어디가 더 비쌀까? 서울 핫플 대결",
    "R1 가격: 84㎡ 평균 실거래 성동 19.05억 vs 마포 16.44억, 약 2.6억 차이",
    "R2 상승률: 최근 1년 마포 10.87% vs 성동 9.54% · 같은 돈이면 마포가 더 넓어요",
    "R3 작년(2025) 한 해: 성동 18.72% vs 마포 14.00%",
    "R4 앞으로: 11월 말 성동·마포 하락 전환, 서울도 숨 고르기",
    "판정승 성동(가격) · 지금 내 돈으로 산다면 가성비 마포",
    "1 성동구 · 2 마포구, 번호+이유 댓글로!",
]

''')
rep('paste(fr, text_img("하루 2시간의 자유 vs 내 집", 80,', 'paste(fr, text_img("어디가 더 비쌀까?", 86,')
rep('badge(fr, "같은 월 예산 · 내 돈 2억으로 비교", W / 2, 385, 38,', 'badge(fr, "같은 84㎡(국민평형)로 비교", W / 2, 385, 40,')
rep('name, subs, col = (("원룸 월세", ("직장 앞 · 출퇴근 10분", "월세 약 70만"), LDC) if side == 0 else ("내 집", ("편도 1시간 · 5억 집", "대출 3억 · 월 143만"), EXC))',
    'name, subs, col = (("성동구", ("성수 · 서울숲", "평당 7,642만"), LDC) if side == 0 else ("마포구", ("공덕 · 마포 한강", "평당 6,323만"), EXC))')
rep('paste(fr, text_img(("10분" if side == 0 else "1시간"), 140,', 'paste(fr, text_img(("19.05억" if side == 0 else "16.44억"), 112,')
rep('paste(fr, text_img("뭘 고를까?", 150,', 'paste(fr, text_img("어디 살래?", 150,')
rep('if k == 1 and t > T_W1[1] + 0.5: lf = "happy"\n    if k == 3 and t > T_H3[2] + 0.5: ef = "happy"\n    if k >= 5: ef = "happy"',
    'if k == 1 and t > T_W1[2] + 0.5: lf = "happy"\n    if k == 2 and t > T_H2[1] + 0.5: ef = "happy"\n    if k == 3 and t > T_W3[0] + 0.5: lf = "happy"\n    if k >= 5: lf = "happy"')
replace_block('def overlay(fr, t, k):', '    elif k == 6:\n        paste(fr, text_img("당신의 선택은?"', '''def overlay(fr, t, k):
    lt = t - S[k][0]; dk = dur(k)
    if k == 1:
        round_badge(fr, lt, "ROUND 1 · 가격 펀치")
        card(fr, 566, "84㎡ 평균 실거래  성동 19.05억 vs 마포 16.44억", LDC, (50, 12, 12), clamp01((lt - 0.2) / 0.15), 44)
        card(fr, 651, "평당 시세  성동 7,642만 vs 마포 6,323만", LDC, (50, 12, 12), clamp01((lt - dk * 0.55) / 0.15), 44)
        for i, (x, tx) in enumerate(zip(T_W1, ["19억!", "+2.6억!", "평당 +1,300만!"])):
            dmg(fr, t, x + 0.03, tx, WX - 40, 790 + i * 75, (255, 190, 180), 60, rise=0)
        note(fr, "※ 이미지 원자료: 국토부 실거래 신고 집계·Aptmap 시세(2026.11) · 신고 표본에 따라 달라져요", clamp01((lt - 0.3) / 0.3))
    elif k == 2:
        round_badge(fr, lt, "ROUND 2 · 마포의 반격")
        card(fr, 566, "최근 1년 상승률  마포 10.87% vs 성동 9.54%", EXC, (10, 25, 60), clamp01((lt - 0.2) / 0.15), 44)
        card(fr, 651, "16.44억이면  마포 약 26평 vs 성동 약 21.5평", EXC, (10, 25, 60), clamp01((lt - dk * 0.45) / 0.15), 44)
        for i, (x, tx) in enumerate(zip(T_H2, ["10.87%!", "더 넓게!"])):
            dmg(fr, t, x + 0.03, tx, JX + 60, 860, (170, 210, 255), 70, rise=20)
        note(fr, "※ 평수 = 마포 84㎡ 평균가 ÷ 각 구 평당 시세 (단순 계산)", clamp01((lt - 0.3) / 0.3))
    elif k == 3:
        round_badge(fr, lt, "ROUND 3 · 작년 한 해는?")
        card(fr, 566, "2025년 상승률  성동 18.72% vs 마포 14.00%", LDC, (50, 12, 12), clamp01((lt - 0.2) / 0.15), 44)
        card(fr, 651, "길게 보면 성동도 뒤지지 않아요", LDC, (50, 12, 12), clamp01((lt - dk * 0.45) / 0.15), 44)
        dmg(fr, t, T_W3[0] + 0.03, "18.72%!", WX - 40, 860, (255, 190, 180), 72, rise=20)
        note(fr, "※ 한국부동산원 주간 아파트 가격 동향, 2025년 연간 누적", clamp01((lt - 0.3) / 0.3))
    elif k == 4:
        a = clamp01(lt / 0.15)
        rrect(fr, (70, 418, 1010, 470), 16, (130, 70, 200) + (int(235 * a),))
        paste(fr, text_img("ROUND 4 · 앞으로는?   ⚠ 예측", 40, fill=WHITE, shadow=False), W / 2, 444, 1, a)
        card(fr, 536, "11월 말 주간  성동 -0.05% · 마포 -0.01% 하락 전환", FORE, (30, 15, 50), clamp01((lt - 0.15) / 0.15), 40)
        card(fr, 621, "서울 올해 누적 +8.91%, 최근 주 -0.01% 숨 고르기", FORE, (30, 15, 50), clamp01((lt - dk * 0.3) / 0.15), 40)
        card(fr, 706, "마용성 일부 단지, 고점보다 수억 원 내린 거래도", FORE, (30, 15, 50), clamp01((lt - dk * 0.55) / 0.15), 40)
        card(fr, 791, "변수: 금리 · 대출 규제 · 입주 물량", (200, 170, 60), (40, 30, 8), clamp01((lt - dk * 0.75) / 0.15), 42)
        dmg(fr, t, T_F4[0] + 0.03, "하락 전환!", JX + 60, 900, (200, 170, 255), 62, rise=10)
        dmg(fr, t, T_F4[1] + 0.03, "하락 전환!", WX - 40, 900, (200, 170, 255), 62, rise=10)
        note(fr, "※ 한국부동산원 주간 동향(2026년 11월) · 예측은 예측일 뿐", clamp01((lt - 0.3) / 0.3))
    elif k == 5:
        a = clamp01(lt / 0.2)
        paste(fr, text_img("판정승!", 210, fill=WHITE, stroke=12, stroke_fill=(170, 30, 40), glow=(255, 90, 90)), W / 2, 560, pop(lt, 0.0, 0.3), a, rot=-5)
        badge(fr, "더 비싼 곳: 성동구", W / 2, 745, 54, (160, 30, 40), WHITE, clamp01((lt - 0.3) / 0.2))
        badge(fr, "지금 내 돈으로 산다면 → 가성비 마포구", W / 2, 840, 40, (30, 70, 160), WHITE, clamp01((lt - dk * 0.4) / 0.2))
        note(fr, "※ 단지·연식·역세권에 따라 결과는 달라요 · 투자 권유 아님", clamp01((lt - 0.3) / 0.3))
''')
rep('paste(fr, emoji("⏰" if i == 0 else "🏡", 96)', 'paste(fr, emoji("🌳" if i == 0 else "🌉", 96)')
rep('"부동산 링  EP.22"', '"부동산 링  EP.23"')
rep('((0, av, "원룸 월세", LDC), (1, sv, "1시간 내 집", EXC))', '((0, av, "성동구", LDC), (1, sv, "마포구", EXC))')
s = s.replace('mix36.wav', 'mix37.wav').replace('reel36.mp4', 'reel37.mp4').replace('p36_{s}', 'p37_{s}')
for bad in ('원룸', '내 집', 'T_H3', '1시간'):
    assert bad not in s, (bad, [l for l in s.split('\n') if bad in l][:3])
open('render37.py', 'w').write(s)
