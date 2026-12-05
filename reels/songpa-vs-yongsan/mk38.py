s = open('render37.py').read()
def replace_block(start, end, new):
    global s
    a = s.index(start); b = s.index(end, a)
    s = s[:a] + new + s[b:]
def rep(a, b):
    global s
    assert a in s, a[:80]; s = s.replace(a, b)

rep('f"{D}/g27/n{i}.wav"', 'f"{D}/g28/n{i}.wav"')
rep('# 성동구 (red)', '# 송파구 (red)'); rep('# 마포구 (blue)', '# 용산구 (blue)')
replace_block('    if kind == "rent":   # gold crown', '    if face == "hurt":', '''    if kind == "buy":    # gold crown = 가격 1위 용산
        d.polygon(R(cx - 40, 62, cx - 40, 18, cx - 20, 40, cx, 10, cx + 20, 40, cx + 40, 18, cx + 40, 62), fill=(255, 215, 60), outline=INK)
        plate, ey = "용산구", 285
    else:                # 석촌호수 물결 = 송파
        for yy in (488, 506):
            d.line(R(cx - 140, yy, cx - 100, yy - 10, cx - 60, yy, cx - 20, yy - 10, cx + 20, yy, cx + 60, yy - 10, cx + 100, yy, cx + 140, yy - 10), fill=(255, 255, 255, 200), width=5 * s, joint="curve")
        plate, ey = "송파구", 285
''')
replace_block('T_W1 = [S[1][0]', 'def hp_at', '''T_H1 = [S[1][0] + dur(1) * f for f in (0.35, 0.65, 0.88)]    # R1 용산 combo (가격)
T_H2 = [S[2][0] + dur(2) * f for f in (0.35, 0.75)]           # R2 용산 punches (상승률)
T_W3 = [S[3][0] + dur(3) * f for f in (0.4, 0.75)]            # R3 송파 counter (작년 서울 1위)
T_F4 = (S[4][0] + dur(4) * 0.3, S[4][0] + dur(4) * 0.55)      # R4: 하락 전환, 둘 다 맞음
T_KO = 9999
T_FOLLOW = S[6][0] + dur(6) * 0.5
T_TAP = S[6][1] + 0.15
T_LV = S[4][1]
LAND_PUNCH = T_W3 + [T_F4[1]]
EXEC_PUNCH = T_H1 + T_H2 + [T_F4[0]]
ALL_HITS = LAND_PUNCH + EXEC_PUNCH
T_C = T_H1

''')
replace_block('def hp_at(t):', 'def ko_fall', '''def hp_at(t):
    l, e = 100.0, 100.0   # l = 송파, e = 용산
    for x in T_H1: l -= 9 * ease_out((t - x) / 0.3)
    for x in T_H2: l -= 9 * ease_out((t - x) / 0.3)
    for x in T_W3: e -= 10 * ease_out((t - x) / 0.3)
    l -= 8 * ease_out((t - T_F4[0]) / 0.3)
    e -= 6 * ease_out((t - T_F4[1]) / 0.3)
    return l, e

''')
replace_block('CAPS = [', 'def caption', '''CAPS = [
    "송파구 vs 용산구, 어디가 더 비쌀까? 서울 대장 대결",
    "R1 가격: 84㎡ 평균 실거래 용산 23.47억 vs 송파 21.86억, 약 1.6억 차이",
    "R2 상승률: 최근 1년 용산 11.35% vs 송파 8.72%, 비싼데 더 올랐다",
    "R3 송파의 반격: 작년(2025) 송파 20.92% 서울 1위 vs 용산 13.21%",
    "R4 앞으로: 11월 말 송파 -0.57% · 서울 95주 만에 하락 전환 · 둘 다 토허제",
    "판정승 용산 · 1.6억 아끼고 싶다면 송파",
    "1 송파구 · 2 용산구, 번호+이유 댓글로!",
]

''')
rep('badge(fr, "같은 84㎡(국민평형)로 비교"', 'badge(fr, "같은 84㎡(국민평형)로 비교"')
rep('name, subs, col = (("성동구", ("성수 · 서울숲", "평당 7,642만"), LDC) if side == 0 else ("마포구", ("공덕 · 마포 한강", "평당 6,323만"), EXC))',
    'name, subs, col = (("송파구", ("잠실 · 석촌호수", "평당 8,828만"), LDC) if side == 0 else ("용산구", ("한남 · 이촌 · 남산", "평당 9,481만"), EXC))')
rep('("19.05억" if side == 0 else "16.44억")', '("21.86억" if side == 0 else "23.47억")')
rep('if k == 1 and t > T_W1[2] + 0.5: lf = "happy"\n    if k == 2 and t > T_H2[1] + 0.5: ef = "happy"\n    if k == 3 and t > T_W3[0] + 0.5: lf = "happy"\n    if k >= 5: lf = "happy"',
    'if k == 1 and t > T_H1[2] + 0.5: ef = "happy"\n    if k == 2 and t > T_H2[1] + 0.5: ef = "happy"\n    if k == 3 and t > T_W3[1] + 0.5: lf = "happy"\n    if k >= 5: ef = "happy"')
replace_block('def overlay(fr, t, k):', '    elif k == 6:\n        paste(fr, text_img("당신의 선택은?"', '''def overlay(fr, t, k):
    lt = t - S[k][0]; dk = dur(k)
    if k == 1:
        round_badge(fr, lt, "ROUND 1 · 가격 펀치")
        card(fr, 566, "84㎡ 평균 실거래  용산 23.47억 vs 송파 21.86억", EXC, (10, 25, 60), clamp01((lt - 0.2) / 0.15), 44)
        card(fr, 651, "평당 시세  용산 9,481만 vs 송파 8,828만", EXC, (10, 25, 60), clamp01((lt - dk * 0.55) / 0.15), 44)
        for i, (x, tx) in enumerate(zip(T_H1, ["23.47억!", "+1.6억!", "평당 +653만!"])):
            dmg(fr, t, x + 0.03, tx, JX + 60, 790 + i * 75, (170, 210, 255), 60, rise=0)
        note(fr, "※ 이미지 원자료(국토부 실거래 신고가, 전용 82~86㎡ 단순 평균) · 일반 평균 시세보다 높게 나올 수 있어요", clamp01((lt - 0.3) / 0.3))
    elif k == 2:
        round_badge(fr, lt, "ROUND 2 · 상승률도 용산")
        card(fr, 566, "최근 1년 상승률  용산 11.35% vs 송파 8.72%", EXC, (10, 25, 60), clamp01((lt - 0.2) / 0.15), 44)
        card(fr, 651, "비싼데 더 많이 올랐다", EXC, (10, 25, 60), clamp01((lt - dk * 0.45) / 0.15), 46)
        for i, (x, tx) in enumerate(zip(T_H2, ["11.35%!", "더 올랐다!"])):
            dmg(fr, t, x + 0.03, tx, JX + 60, 860, (170, 210, 255), 70, rise=20)
        note(fr, "※ 이미지 원자료 기준 가격지수 상승률", clamp01((lt - 0.3) / 0.3))
    elif k == 3:
        round_badge(fr, lt, "ROUND 3 · 송파의 반격")
        card(fr, 566, "2025년 한 해  송파 +20.92%(서울 1위) vs 용산 +13.21%", LDC, (50, 12, 12), clamp01((lt - 0.2) / 0.15), 42)
        card(fr, 651, "잠실 대단지의 힘은 여전", LDC, (50, 12, 12), clamp01((lt - dk * 0.45) / 0.15), 46)
        for i, (x, tx) in enumerate(zip(T_W3, ["20.92%!", "서울 1위!"])):
            dmg(fr, t, x + 0.03, tx, WX - 40, 860, (255, 190, 180), 70, rise=20)
        note(fr, "※ 한국부동산원 주간 아파트 가격 동향, 2025년 연간 누적", clamp01((lt - 0.3) / 0.3))
    elif k == 4:
        a = clamp01(lt / 0.15)
        rrect(fr, (70, 418, 1010, 470), 16, (130, 70, 200) + (int(235 * a),))
        paste(fr, text_img("ROUND 4 · 앞으로는?   ⚠ 예측", 40, fill=WHITE, shadow=False), W / 2, 444, 1, a)
        card(fr, 536, "11월 5주 송파 -0.57% · 강남 -0.35% · 서초 -0.28%", FORE, (30, 15, 50), clamp01((lt - 0.15) / 0.15), 42)
        card(fr, 621, "서울 -0.01%, 95주 만에 하락 전환 · 한강벨트도 약세", FORE, (30, 15, 50), clamp01((lt - dk * 0.25) / 0.15), 42)
        card(fr, 706, "둘 다 토허구역(~2026.12.31) → 실거주용만 매수", (200, 170, 60), (40, 30, 8), clamp01((lt - dk * 0.55) / 0.15), 42)
        card(fr, 791, "변수: 금리 · 대출 규제 · 입주 물량", FORE, (30, 15, 50), clamp01((lt - dk * 0.75) / 0.15), 42)
        dmg(fr, t, T_F4[0] + 0.03, "-0.57%!", JX + 60, 900, (200, 170, 255), 62, rise=10)
        dmg(fr, t, T_F4[1] + 0.03, "약세!", WX - 40, 900, (200, 170, 255), 62, rise=10)
        note(fr, "※ 한국부동산원 주간 동향(11월 30일 기준) · 토허제 연장 여부는 서울시 발표 확인 · 예측은 예측일 뿐", clamp01((lt - 0.3) / 0.3))
    elif k == 5:
        a = clamp01(lt / 0.2)
        paste(fr, text_img("판정승!", 210, fill=WHITE, stroke=12, stroke_fill=(40, 90, 200), glow=(90, 160, 255)), W / 2, 560, pop(lt, 0.0, 0.3), a, rot=-5)
        badge(fr, "승자: 용산구 (가격 · 상승률)", W / 2, 745, 50, (30, 70, 160), WHITE, clamp01((lt - 0.3) / 0.2))
        badge(fr, "1.6억 아끼고 싶다면 → 송파구", W / 2, 840, 40, (160, 30, 40), WHITE, clamp01((lt - dk * 0.4) / 0.2))
        note(fr, "※ 단지·연식·역세권에 따라 결과는 달라요 · 투자 권유 아님", clamp01((lt - 0.3) / 0.3))
''')
rep('emoji("🌳" if i == 0 else "🌉", 96)', 'emoji("🌊" if i == 0 else "🗼", 96)')
rep('"부동산 링  EP.23"', '"부동산 링  EP.24"')
rep('((0, av, "성동구", LDC), (1, sv, "마포구", EXC))', '((0, av, "송파구", LDC), (1, sv, "용산구", EXC))')
s = s.replace('mix37.wav', 'mix38.wav').replace('reel37.mp4', 'reel38.mp4').replace('p37_{s}', 'p38_{s}')
for bad in ('성동', '마포', 'T_W1'):
    assert bad not in s, (bad, [l for l in s.split('\n') if bad in l][:3])
open('render38.py', 'w').write(s)
