s = open('render41.py').read()
def replace_block(start, end, new):
    global s
    a = s.index(start); b = s.index(end, a)
    s = s[:a] + new + s[b:]
def rep(a, b):
    global s
    assert a in s, a[:80]; s = s.replace(a, b)

rep('f"{D}/g31/n{i}.wav"', 'f"{D}/g32/n{i}.wav"')
for a, b in (('# 동작구 (blue)', '# 청약통장 (blue)'), ('# 영등포구 (red)', '# 미국 지수 (red)'), ('# 영등포 red', '# 미국 지수 red'), ('# 동작 blue', '# 청약 blue')):
    rep(a, b)
replace_block('    if kind == "buy":    # gold crown', '    if face == "hurt":', '''    if kind == "buy":    # 미국 지수: 상승 차트 화살표
        d.line(R(cx - 130, 505, cx - 60, 480, cx - 10, 495, cx + 60, 455, cx + 120, 440), fill=(60, 220, 120), width=7 * s, joint="curve")
        d.polygon(R(cx + 120, 425, cx + 145, 435, cx + 122, 458), fill=(60, 220, 120))
        plate, ey = "미국지수", 285
    else:                # 청약통장: 통장 모양
        d.rounded_rectangle(R(cx - 60, 478, cx + 60, 516), 6 * s, fill=(255, 240, 160), outline=INK, width=3 * s)
        d.line(R(cx - 45, 497, cx + 45, 497), fill=INK, width=3 * s)
        plate, ey = "청약통장", 285
''')
replace_block('T_L1 = [S[1][0]', 'def hp_at', '''T_L1 = [S[1][0] + dur(1) * f for f in (0.4, 0.8)]           # R1 청약 combo (원금 보장)
T_H2 = [S[2][0] + dur(2) * f for f in (0.45, 0.85)]          # R2 미국 지수 combo (수익률)
T_L3 = [S[3][0] + dur(3) * 0.55]                             # R3 청약 counter (하락 위험)
T_F4 = (S[4][0] + dur(4) * 0.35, S[4][0] + dur(4) * 0.7)     # R4: 둘 다 약점
T_KO = 9999
T_FOLLOW = S[6][0] + 0.2
T_TAP = S[6][1] + 0.15
T_LV = S[4][1]
LAND_PUNCH = T_L1 + T_L3 + [T_F4[1]]
EXEC_PUNCH = T_H2 + [T_F4[0]]
ALL_HITS = LAND_PUNCH + EXEC_PUNCH
T_C = T_H2

''')
replace_block('def hp_at(t):', 'def ko_fall', '''def hp_at(t):
    l, e = 100.0, 100.0   # l = 청약, e = 미국 지수
    for x in T_L1: e -= 7 * ease_out((t - x) / 0.3)
    for x in T_H2: l -= 10 * ease_out((t - x) / 0.3)
    for x in T_L3: e -= 9 * ease_out((t - x) / 0.3)
    l -= 6 * ease_out((t - T_F4[0]) / 0.3)
    e -= 6 * ease_out((t - T_F4[1]) / 0.3)
    return l, e

''')
replace_block('CAPS = [', 'def caption', '''CAPS = [
    "월급에서 매달 50만 원, 청약통장 vs 미국 지수?",
    "R1 청약통장: 연 3.1% · 10년이면 약 7,020만 원 · 원금 보장",
    "R2 미국 지수: 연 7% 가정해도 10년 약 8,650만 원",
    "R3 반격: 2022년 한 해 약 -19% · 환율도 변수",
    "R4 앞으로: 7%는 가정일 뿐 · 공공분양 청약은 월 25만 원까지만 인정",
    "콤보 판정: 청약 25만 + 미국 지수 25만",
    "배우자·친구한테 보내서 물어보세요!",
]

''')
rep('paste(fr, text_img("어디가 더 좋을까?", 86,', 'paste(fr, text_img("매달 50만 원, 어디에?", 82,')
rep('badge(fr, "한강벨트 핵심 2곳 · 평당 매매가"', 'badge(fr, "같은 돈 · 10년 적립 비교"')
rep('name, subs, col = (("동작구", ("흑석 · 사당 · 노량진", "1년 +16.6%"), LDC) if side == 0 else ("영등포구", ("여의도 · 문래 · 신길", "1년 +18.2%"), EXC))',
    'name, subs, col = (("청약통장", ("원금 보장 · 내 집 티켓", "2년 이상 금리"), LDC) if side == 0 else ("미국 지수", ("S&P500 ETF 적립", "지난 10년(달러)"), EXC))')
rep('("4,901만" if side == 0 else "4,487만")', '("연 3.1%" if side == 0 else "연 13%대")')
rep('if k == 1 and t > T_L1[0] + 0.5: lf = "happy"\n    if k == 2 and t > T_H2[1] + 0.5: ef = "happy"\n    if k == 3 and t > T_H3[0] + 0.5: ef = "happy"\n    if k >= 5: ef = "happy"',
    'if k == 1 and t > T_L1[1] + 0.5: lf = "happy"\n    if k == 2 and t > T_H2[1] + 0.5: ef = "happy"\n    if k == 3 and t > T_L3[0] + 0.5: lf = "happy"\n    if k >= 5: lf = "happy"; ef = "happy"')
replace_block('def overlay(fr, t, k):', '    elif k == 6:\n        paste(fr, text_img("당신의 선택은?"', '''def overlay(fr, t, k):
    lt = t - S[k][0]; dk = dur(k)
    if k == 1:
        round_badge(fr, lt, "ROUND 1 · 청약통장 펀치")
        card(fr, 566, "월 50만 × 10년 = 원금 6,000만", LDC, (10, 25, 60), clamp01((lt - 0.15) / 0.15), 44)
        card(fr, 651, "연 3.1% → 약 7,020만 · 원금 보장", LDC, (10, 25, 60), clamp01((lt - dk * 0.45) / 0.15), 44)
        for i, (x, tx) in enumerate(zip(T_L1, ["7,020만!", "원금 보장!"])):
            dmg(fr, t, x + 0.03, tx, WX - 40, 820 + i * 80, (170, 210, 255), 64, rise=0)
    elif k == 2:
        round_badge(fr, lt, "ROUND 2 · 미국 지수의 반격")
        card(fr, 566, "지난 10년 S&P500 연 13%대 (달러 기준)", EXC, (50, 12, 12), clamp01((lt - 0.15) / 0.15), 44)
        card(fr, 651, "연 7%만 가정해도 → 약 8,650만", EXC, (50, 12, 12), clamp01((lt - dk * 0.4) / 0.15), 44)
        for i, (x, tx) in enumerate(zip(T_H2, ["8,650만!", "+1,630만!"])):
            dmg(fr, t, x + 0.03, tx, JX + 60, 820 + i * 80, (255, 190, 180), 64, rise=0)
    elif k == 3:
        round_badge(fr, lt, "ROUND 3 · 청약의 카운터")
        card(fr, 566, "2022년 S&P500 한 해 약 -19%", LDC, (10, 25, 60), clamp01((lt - 0.1) / 0.15), 44)
        card(fr, 651, "원화로 사면 환율까지 변수", LDC, (10, 25, 60), clamp01((lt - dk * 0.4) / 0.15), 44)
        dmg(fr, t, T_L3[0] + 0.03, "-19%!", WX - 40, 860, (170, 210, 255), 76, rise=20)
    elif k == 4:
        a = clamp01(lt / 0.15)
        rrect(fr, (70, 418, 1010, 470), 16, (130, 70, 200) + (int(235 * a),))
        paste(fr, text_img("ROUND 4 · 앞으로는?   ⚠ 예측", 40, fill=WHITE, shadow=False), W / 2, 444, 1, a)
        card(fr, 536, "연 7%는 가정 · 미래 수익률은 보장 X", FORE, (30, 15, 50), clamp01((lt - 0.1) / 0.15), 44)
        card(fr, 621, "공공분양 청약: 월 25만 원까지만 인정", (200, 170, 60), (40, 30, 8), clamp01((lt - dk * 0.4) / 0.15), 44)
        card(fr, 706, "→ 25만 넘게 넣어도 청약엔 효과 적어요", (200, 170, 60), (40, 30, 8), clamp01((lt - dk * 0.65) / 0.15), 42)
        dmg(fr, t, T_F4[0] + 0.03, "25만 한도!", JX + 60, 900, (200, 170, 255), 60, rise=10)
        dmg(fr, t, T_F4[1] + 0.03, "가정일 뿐!", WX - 40, 900, (200, 170, 255), 60, rise=10)
        note(fr, "※ 예측은 예측일 뿐 · 자세한 계산·출처는 캡션", clamp01((lt - 0.3) / 0.3))
    elif k == 5:
        a = clamp01(lt / 0.2)
        paste(fr, text_img("콤보 판정!", 180, fill=WHITE, stroke=12, stroke_fill=(120, 60, 190), glow=(190, 140, 255)), W / 2, 560, pop(lt, 0.0, 0.3), a, rot=-5)
        badge(fr, "청약 25만 + 미국 지수 25만", W / 2, 745, 50, (90, 50, 160), WHITE, clamp01((lt - 0.3) / 0.2))
        badge(fr, "내 집 티켓도 지키고, 수익도 챙기고", W / 2, 840, 40, (60, 60, 70), WHITE, clamp01((lt - dk * 0.35) / 0.2))
''')
rep('emoji("🌊" if i == 0 else "👑", 96)', 'emoji("🏠" if i == 0 else "📈", 96)')
rep('"EP.31", W - 110', '"EP.32", W - 110')
rep('((0, av, "동작구", LDC), (1, sv, "영등포구", EXC))', '((0, av, "청약통장", LDC), (1, sv, "미국 지수", EXC))')
s = s.replace('mix41.wav', 'mix42.wav').replace('reel41.mp4', 'reel42.mp4').replace('p41_{s}', 'p42_{s}')
for bad in ('동작', '영등포', 'T_H3'):
    assert bad not in s, (bad, [l for l in s.split('\n') if bad in l][:3])
open('render42.py', 'w').write(s)
