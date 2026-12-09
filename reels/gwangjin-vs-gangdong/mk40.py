s = open('render39.py').read()
def replace_block(start, end, new):
    global s
    a = s.index(start); b = s.index(end, a)
    s = s[:a] + new + s[b:]
def rep(a, b):
    global s
    assert a in s, a[:80]; s = s.replace(a, b)

rep('f"{D}/g29/n{i}.wav"', 'f"{D}/g30/n{i}.wav"')
rep('# 강남구 (blue)', '# 광진구 (blue)'); rep('# 서초구 (red)', '# 강동구 (red)'); rep('# 서초 red', '# 강동 red'); rep('# 강남 blue', '# 광진 blue')
replace_block('    if kind == "buy":    # gold crown', '    if face == "hurt":', '''    if kind == "rent":   # gold crown = 광진 (판정승)
        d.polygon(R(cx - 40, 62, cx - 40, 18, cx - 20, 40, cx, 10, cx + 20, 40, cx + 40, 18, cx + 40, 62), fill=(255, 215, 60), outline=INK)
        plate, ey = "광진구", 285
    else:                # 강동: 대단지 창문 줄
        for yy in (488, 506):
            for xx in range(-130, 140, 40):
                d.rectangle(R(cx + xx, yy - 6, cx + xx + 22, yy + 6), fill=(255, 240, 160, 220))
        plate, ey = "강동구", 285
''')
replace_block('T_L1 = [S[1][0]', 'def hp_at', '''T_L1 = [S[1][0] + dur(1) * f for f in (0.4, 0.8)]           # R1 광진 combo (가격)
T_H2 = [S[2][0] + dur(2) * f for f in (0.45, 0.8)]           # R2 강동 combo (상승률)
T_L3 = [S[3][0] + dur(3) * 0.6]                              # R3 광진 counter (강동 먼저 꺾임)
T_F4 = (S[4][0] + dur(4) * 0.3, S[4][0] + dur(4) * 0.6)      # R4: 서울 하락, 둘 다 맞음
T_KO = 9999
T_FOLLOW = S[6][0] + 0.2
T_TAP = S[6][1] + 0.15
T_LV = S[4][1]
LAND_PUNCH = T_L1 + T_L3 + [T_F4[1]]
EXEC_PUNCH = T_H2 + [T_F4[0]]
ALL_HITS = LAND_PUNCH + EXEC_PUNCH
T_C = T_L1

''')
replace_block('def hp_at(t):', 'def ko_fall', '''def hp_at(t):
    l, e = 100.0, 100.0   # l = 광진, e = 강동
    for x in T_L1: e -= 8 * ease_out((t - x) / 0.3)
    for x in T_H2: l -= 8 * ease_out((t - x) / 0.3)
    for x in T_L3: e -= 8 * ease_out((t - x) / 0.3)
    l -= 6 * ease_out((t - T_F4[0]) / 0.3)
    e -= 6 * ease_out((t - T_F4[1]) / 0.3)
    return l, e

''')
replace_block('CAPS = [', 'def caption', '''CAPS = [
    "광진구 vs 강동구, 한강벨트 어디가 더 비쌀까?",
    "R1 가격: 국평 실거래 중앙값 광진 17억 vs 강동 14.1억",
    "R2 상승률: 1년 평당가 상승률 강동 12.2% vs 광진 8.5%",
    "R3 최근: 강동 11월 2주 먼저 하락 전환 · 광진은 4주에 꺾여",
    "R4 앞으로: 서울 95주 만에 하락 전환 · 금리·대출 규제가 변수",
    "판정승 광진구 · 더 비싸고 덜 꺾였다",
    "배우자·친구한테 보내서 물어보세요!",
]

''')
rep('paste(fr, text_img("어디가 더 좋을까?", 86,', 'paste(fr, text_img("어디가 더 비쌀까?", 86,')
rep('badge(fr, "서울 최상급지 대결"', 'badge(fr, "한강벨트 대결 · 매매가 중앙값"')
rep('name, subs, col = (("강남구", ("압구정 · 대치 · 개포", "평당 9,574만"), LDC) if side == 0 else ("서초구", ("반포 · 잠원 · 방배", "평당 9,371만"), EXC))',
    'name, subs, col = (("광진구", ("자양 · 광장 · 구의", "평당 6,379만"), LDC) if side == 0 else ("강동구", ("고덕 · 둔촌 · 천호", "평당 5,976만"), EXC))')
rep('("27.18억" if side == 0 else "27.32억")', '("14.8억" if side == 0 else "13.35억")')
rep('if k == 2 and t > T_H2[1] + 0.5: ef = "happy"\n    if k == 3 and t > T_H3[0] + 0.5: ef = "happy"\n    if k >= 5: ef = "happy"',
    'if k == 1 and t > T_L1[1] + 0.5: lf = "happy"\n    if k == 2 and t > T_H2[1] + 0.5: ef = "happy"\n    if k == 3 and t > T_L3[0] + 0.5: lf = "happy"\n    if k >= 5: lf = "happy"')
replace_block('def overlay(fr, t, k):', '    elif k == 6:\n        paste(fr, text_img("당신의 선택은?"', '''def overlay(fr, t, k):
    lt = t - S[k][0]; dk = dur(k)
    if k == 1:
        round_badge(fr, lt, "ROUND 1 · 가격 펀치")
        card(fr, 566, "전용 60~85㎡ 실거래 중앙값  광진 17억 vs 강동 14.1억", LDC, (10, 25, 60), clamp01((lt - 0.15) / 0.15), 40)
        card(fr, 651, "평당가  광진 6,379만 vs 강동 5,976만", LDC, (10, 25, 60), clamp01((lt - dk * 0.5) / 0.15), 44)
        for i, (x, tx) in enumerate(zip(T_L1, ["17억!", "평당 +400만!"])):
            dmg(fr, t, x + 0.03, tx, WX - 40, 820 + i * 80, (170, 210, 255), 64, rise=0)
    elif k == 2:
        round_badge(fr, lt, "ROUND 2 · 강동의 반격")
        card(fr, 566, "1년 평당가 상승률  강동 12.2% vs 광진 8.5%", EXC, (50, 12, 12), clamp01((lt - 0.15) / 0.15), 44)
        card(fr, 651, "가격은 낮아도 오름폭은 강동", EXC, (50, 12, 12), clamp01((lt - dk * 0.45) / 0.15), 44)
        for i, (x, tx) in enumerate(zip(T_H2, ["12.2%!", "상승세!"])):
            dmg(fr, t, x + 0.03, tx, JX + 60, 860, (255, 190, 180), 68, rise=20)
    elif k == 3:
        round_badge(fr, lt, "ROUND 3 · 최근 흐름")
        card(fr, 566, "강동  11월 2주 하락 전환 (33주 만) → 4주 -0.03%", EXC, (50, 12, 12), clamp01((lt - 0.15) / 0.15), 40)
        card(fr, 651, "광진  11월 4주에야 -0.01%로 꺾임", LDC, (10, 25, 60), clamp01((lt - dk * 0.4) / 0.15), 44)
        dmg(fr, t, T_L3[0] + 0.03, "강동 먼저 꺾임!", WX - 40, 860, (170, 210, 255), 62, rise=20)
    elif k == 4:
        a = clamp01(lt / 0.15)
        rrect(fr, (70, 418, 1010, 470), 16, (130, 70, 200) + (int(235 * a),))
        paste(fr, text_img("ROUND 4 · 앞으로는?   ⚠ 예측", 40, fill=WHITE, shadow=False), W / 2, 444, 1, a)
        card(fr, 536, "서울 아파트값 95주 만에 하락 전환 (-0.01%)", FORE, (30, 15, 50), clamp01((lt - 0.1) / 0.15), 42)
        card(fr, 621, "강남3구 → 한강벨트로 약세 확산", FORE, (30, 15, 50), clamp01((lt - dk * 0.3) / 0.15), 44)
        card(fr, 706, "변수: 금리 · 대출 규제 · 입주 물량", (200, 170, 60), (40, 30, 8), clamp01((lt - dk * 0.55) / 0.15), 44)
        dmg(fr, t, T_F4[0] + 0.03, "하락!", JX + 60, 900, (200, 170, 255), 62, rise=10)
        dmg(fr, t, T_F4[1] + 0.03, "하락!", WX - 40, 900, (200, 170, 255), 62, rise=10)
        note(fr, "※ 예측은 예측일 뿐 · 자세한 출처는 캡션", clamp01((lt - 0.3) / 0.3))
    elif k == 5:
        a = clamp01(lt / 0.2)
        paste(fr, text_img("판정승!", 210, fill=WHITE, stroke=12, stroke_fill=(40, 90, 200), glow=(90, 160, 255)), W / 2, 560, pop(lt, 0.0, 0.3), a, rot=-5)
        badge(fr, "승자: 광진구", W / 2, 745, 56, (30, 70, 160), WHITE, clamp01((lt - 0.3) / 0.2))
        badge(fr, "더 비싸고 · 덜 꺾였다", W / 2, 840, 40, (60, 60, 70), WHITE, clamp01((lt - dk * 0.35) / 0.2))
''')
rep('emoji("🏙" if i == 0 else "👑", 96)', 'emoji("👑" if i == 0 else "🏙", 96)')
rep('; paste(fr, text_img("매일 밤 10시 · 부동산 링", 42, fill=GOLD[1]), cx, y0 + 440, 1, e)', '')
rep('cx, y0 + 385, 1, e)', 'cx, y0 + 395, 1, e)')
rep('"EP.29", W - 110', '"EP.30", W - 110')
rep('((0, av, "강남구", LDC), (1, sv, "서초구", EXC))', '((0, av, "광진구", LDC), (1, sv, "강동구", EXC))')
s = s.replace('mix39.wav', 'mix40.wav').replace('reel39.mp4', 'reel40.mp4').replace('p39_{s}', 'p40_{s}')
for bad in ('강남구', '서초', 'T_H3', 'T_R1', '매일 밤 10시 ·'):
    assert bad not in s, (bad, [l for l in s.split('\n') if bad in l][:3])
open('render40.py', 'w').write(s)
