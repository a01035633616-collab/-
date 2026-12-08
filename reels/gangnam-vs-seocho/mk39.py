s = open('render38.py').read()
def replace_block(start, end, new):
    global s
    a = s.index(start); b = s.index(end, a)
    s = s[:a] + new + s[b:]
def rep(a, b):
    global s
    assert a in s, a[:80]; s = s.replace(a, b)

rep('f"{D}/g28/n{i}.wav"', 'f"{D}/g29/n{i}.wav"')
rep('LDC = (235, 80, 80)      # 송파구 (red)', 'LDC = (80, 150, 255)     # 강남구 (blue)')
rep('EXC = (80, 150, 255)     # 용산구 (blue)', 'EXC = (235, 80, 80)      # 서초구 (red)')
rep('body0, body1, roof0, roof1 = (205, 225, 255), (90, 140, 230), (60, 90, 170), (30, 50, 110)', 'body0, body1, roof0, roof1 = (255, 215, 205), (230, 110, 95), (200, 45, 50), (130, 20, 30)  # 서초 red')
rep('body0, body1, roof0, roof1 = (255, 215, 205), (230, 110, 95), (200, 45, 50), (130, 20, 30)\n', 'body0, body1, roof0, roof1 = (205, 225, 255), (90, 140, 230), (60, 90, 170), (30, 50, 110)  # 강남 blue\n')
replace_block('    if kind == "buy":    # gold crown', '    if face == "hurt":', '''    if kind == "buy":    # gold crown = 서초 (판정승)
        d.polygon(R(cx - 40, 62, cx - 40, 18, cx - 20, 40, cx, 10, cx + 20, 40, cx + 40, 18, cx + 40, 62), fill=(255, 215, 60), outline=INK)
        plate, ey = "서초구", 285
    else:                # 강남: 빌딩 창문 줄
        for yy in (488, 506):
            for xx in range(-130, 140, 40):
                d.rectangle(R(cx + xx, yy - 6, cx + xx + 22, yy + 6), fill=(255, 240, 160, 220))
        plate, ey = "강남구", 285
''')
rep('c0, c1, edge = (130, 30, 40), (40, 8, 12), LDC', 'c0, c1, edge = (25, 60, 130), (8, 18, 45), LDC')
rep('c0, c1, edge = (25, 60, 130), (8, 18, 45), EXC', 'c0, c1, edge = (130, 30, 40), (40, 8, 12), EXC')
replace_block('T_H1 = [S[1][0]', 'def hp_at', '''T_L1 = [S[1][0] + dur(1) * 0.3]                              # R1 강남 jab (평당가)
T_R1 = [S[1][0] + dur(1) * 0.75]                             # R1 서초 jab (평균 매매가)
T_H2 = [S[2][0] + dur(2) * f for f in (0.45, 0.8)]           # R2 서초 combo (방어력)
T_H3 = [S[3][0] + dur(3) * 0.65]                             # R3 서초 punch (대장 단지)
T_F4 = (S[4][0] + dur(4) * 0.3, S[4][0] + dur(4) * 0.6)      # R4: 하락, 둘 다 맞음
T_KO = 9999
T_FOLLOW = S[6][0] + 0.3
T_TAP = S[6][1] + 0.15
T_LV = S[4][1]
LAND_PUNCH = T_L1 + [T_F4[1]]
EXEC_PUNCH = T_R1 + T_H2 + T_H3 + [T_F4[0]]
ALL_HITS = LAND_PUNCH + EXEC_PUNCH
T_C = T_H2

''')
replace_block('def hp_at(t):', 'def ko_fall', '''def hp_at(t):
    l, e = 100.0, 100.0   # l = 강남, e = 서초
    for x in T_L1: e -= 7 * ease_out((t - x) / 0.3)
    for x in T_R1: l -= 6 * ease_out((t - x) / 0.3)
    for x in T_H2: l -= 8 * ease_out((t - x) / 0.3)
    for x in T_H3: l -= 8 * ease_out((t - x) / 0.3)
    l -= 7 * ease_out((t - T_F4[0]) / 0.3)
    e -= 6 * ease_out((t - T_F4[1]) / 0.3)
    return l, e

''')
replace_block('CAPS = [', 'def caption', '''CAPS = [
    "강남구 vs 서초구, 서울 최상급지 어디가 더 좋을까?",
    "R1 가격: 평당가는 강남 · 평균 매매가는 서초 (거의 동률)",
    "R2 방어력: 올해 강남 -3.24% vs 서초 -1.37%",
    "R3 대장 단지: 아크로리버파크 84㎡ 올해 63억 신고가",
    "R4 앞으로: 강남3구 하락 중 · 토허제 연장이 변수",
    "판정승 서초구 · 덜 떨어지고 대장주도 강해요",
    "배우자·친구한테 보내서 물어보세요!",
]

''')
rep('paste(fr, text_img("어디가 더 비쌀까?", 86,', 'paste(fr, text_img("어디가 더 좋을까?", 86,')
rep('badge(fr, "같은 84㎡(국민평형)로 비교"', 'badge(fr, "서울 최상급지 대결"')
rep('name, subs, col = (("송파구", ("잠실 · 석촌호수", "평당 8,828만"), LDC) if side == 0 else ("용산구", ("한남 · 이촌 · 남산", "평당 9,481만"), EXC))',
    'name, subs, col = (("강남구", ("압구정 · 대치 · 개포", "평당 9,574만"), LDC) if side == 0 else ("서초구", ("반포 · 잠원 · 방배", "평당 9,371만"), EXC))')
rep('("21.86억" if side == 0 else "23.47억")', '("27.18억" if side == 0 else "27.32억")')
rep('if k == 1 and t > T_H1[2] + 0.5: ef = "happy"\n    if k == 2 and t > T_H2[1] + 0.5: ef = "happy"\n    if k == 3 and t > T_W3[1] + 0.5: lf = "happy"\n    if k >= 5: ef = "happy"',
    'if k == 2 and t > T_H2[1] + 0.5: ef = "happy"\n    if k == 3 and t > T_H3[0] + 0.5: ef = "happy"\n    if k >= 5: ef = "happy"')
replace_block('def overlay(fr, t, k):', '    elif k == 6:\n        paste(fr, text_img("당신의 선택은?"', '''def overlay(fr, t, k):
    lt = t - S[k][0]; dk = dur(k)
    if k == 1:
        round_badge(fr, lt, "ROUND 1 · 가격 펀치")
        card(fr, 566, "평당 평균  강남 9,574만 vs 서초 9,371만", LDC, (10, 25, 60), clamp01((lt - 0.15) / 0.15), 44)
        card(fr, 651, "평균 매매가  서초 27.32억 vs 강남 27.18억", EXC, (50, 12, 12), clamp01((lt - dk * 0.5) / 0.15), 44)
        dmg(fr, t, T_L1[0] + 0.03, "평당 강남!", WX - 40, 860, (170, 210, 255), 64, rise=20)
        dmg(fr, t, T_R1[0] + 0.03, "평균가 서초!", JX + 60, 860, (255, 190, 180), 64, rise=20)
    elif k == 2:
        round_badge(fr, lt, "ROUND 2 · 가격 방어력")
        card(fr, 566, "올해 누적  강남 -3.24% vs 서초 -1.37%", EXC, (50, 12, 12), clamp01((lt - 0.15) / 0.15), 44)
        card(fr, 651, "둘 다 내렸지만 서초가 덜 빠졌어요", EXC, (50, 12, 12), clamp01((lt - dk * 0.45) / 0.15), 44)
        for i, (x, tx) in enumerate(zip(T_H2, ["-1.37%만!", "방어력!"])):
            dmg(fr, t, x + 0.03, tx, JX + 60, 860, (255, 190, 180), 68, rise=20)
    elif k == 3:
        round_badge(fr, lt, "ROUND 3 · 대장 단지")
        card(fr, 566, "압구정 현대 84㎡  최근 52.6억 (11월)", LDC, (10, 25, 60), clamp01((lt - 0.15) / 0.15), 44)
        card(fr, 651, "아크로리버파크 84㎡  올해 63억 신고가", EXC, (50, 12, 12), clamp01((lt - dk * 0.4) / 0.15), 44)
        dmg(fr, t, T_H3[0] + 0.03, "63억!", JX + 60, 860, (255, 190, 180), 80, rise=20)
    elif k == 4:
        a = clamp01(lt / 0.15)
        rrect(fr, (70, 418, 1010, 470), 16, (130, 70, 200) + (int(235 * a),))
        paste(fr, text_img("ROUND 4 · 앞으로는?   ⚠ 예측", 40, fill=WHITE, shadow=False), W / 2, 444, 1, a)
        card(fr, 536, "11월 말 주간  강남 -0.35% · 서초 -0.28%", FORE, (30, 15, 50), clamp01((lt - 0.1) / 0.15), 44)
        card(fr, 621, "서울도 95주 만에 하락 전환", FORE, (30, 15, 50), clamp01((lt - dk * 0.3) / 0.15), 44)
        card(fr, 706, "토허제 12월 31일 만료 → 연장 여부가 변수", (200, 170, 60), (40, 30, 8), clamp01((lt - dk * 0.55) / 0.15), 42)
        dmg(fr, t, T_F4[0] + 0.03, "-0.35%", JX + 60, 900, (200, 170, 255), 62, rise=10)
        dmg(fr, t, T_F4[1] + 0.03, "-0.28%", WX - 40, 900, (200, 170, 255), 62, rise=10)
        note(fr, "※ 예측은 예측일 뿐 · 자세한 출처는 캡션", clamp01((lt - 0.3) / 0.3))
    elif k == 5:
        a = clamp01(lt / 0.2)
        paste(fr, text_img("판정승!", 210, fill=WHITE, stroke=12, stroke_fill=(170, 30, 40), glow=(255, 90, 90)), W / 2, 560, pop(lt, 0.0, 0.3), a, rot=-5)
        badge(fr, "승자: 서초구", W / 2, 745, 56, (160, 30, 40), WHITE, clamp01((lt - 0.3) / 0.2))
        badge(fr, "덜 떨어지고 · 대장주도 강했다", W / 2, 840, 40, (60, 60, 70), WHITE, clamp01((lt - dk * 0.35) / 0.2))
''')
rep('emoji("🌊" if i == 0 else "🗼", 96)', 'emoji("🏙" if i == 0 else "👑", 96)')
rep('badge(fr, "번호 + 이유 댓글로!", W / 2, 820, 58, (160, 20, 30), WHITE, 1)',
    'badge(fr, "배우자·친구한테 보내서 물어보세요", W / 2, 820, 50, (160, 20, 30), WHITE, 1)')
rep('paste(fr, text_img("헷갈리는 돈 선택, 링 위에서 결판", 40, fill=(210, 210, 210), bold=False), cx, y0 + 390, 1, e)',
    'paste(fr, text_img("배우자·친구한테 보내서 물어보세요", 44, fill=WHITE), cx, y0 + 385, 1, e); paste(fr, text_img("매일 밤 10시 · 부동산 링", 42, fill=GOLD[1]), cx, y0 + 440, 1, e)')
# corner logo instead of centered EP badge
rep('badge(fr, "부동산 링  EP.24", W / 2, 180, 34, (160, 20, 30), WHITE, 1)',
    'badge(fr, "부동산 링 | 매일 밤 10시", 330, 180, 32, (160, 20, 30), WHITE, 1); paste(fr, emoji("🥊", 52), 82, 180, 1, 1); badge(fr, "EP.29", W - 110, 180, 32, (40, 40, 50), WHITE, 1)')
rep('((0, av, "송파구", LDC), (1, sv, "용산구", EXC))', '((0, av, "강남구", LDC), (1, sv, "서초구", EXC))')
s = s.replace('mix38.wav', 'mix39.wav').replace('reel38.mp4', 'reel39.mp4').replace('p38_{s}', 'p39_{s}')
for bad in ('송파', '용산', 'T_W3', 'T_H1'):
    assert bad not in s, (bad, [l for l in s.split('\n') if bad in l][:3])
open('render39.py', 'w').write(s)
