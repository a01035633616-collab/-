s = open('render40.py').read()
def replace_block(start, end, new):
    global s
    a = s.index(start); b = s.index(end, a)
    s = s[:a] + new + s[b:]
def rep(a, b):
    global s
    assert a in s, a[:80]; s = s.replace(a, b)

rep('f"{D}/g30/n{i}.wav"', 'f"{D}/g31/n{i}.wav"')
for a, b in (('# 광진구 (blue)', '# 동작구 (blue)'), ('# 강동구 (red)', '# 영등포구 (red)'), ('# 강동 red', '# 영등포 red'), ('# 광진 blue', '# 동작 blue')):
    rep(a, b)
replace_block('    if kind == "rent":   # gold crown', '    if face == "hurt":', '''    if kind == "buy":    # gold crown = 영등포 (판정승)
        d.polygon(R(cx - 40, 62, cx - 40, 18, cx - 20, 40, cx, 10, cx + 20, 40, cx + 40, 18, cx + 40, 62), fill=(255, 215, 60), outline=INK)
        plate, ey = "영등포구", 285
    else:                # 동작: 한강 물결
        for yy in (488, 506):
            d.line(R(cx - 140, yy, cx - 100, yy - 10, cx - 60, yy, cx - 20, yy - 10, cx + 20, yy, cx + 60, yy - 10, cx + 100, yy, cx + 140, yy - 10), fill=(255, 255, 255, 200), width=5 * s, joint="curve")
        plate, ey = "동작구", 285
''')
rep('d.text((cx * s, 448 * s), plate, font=font(42 * s)', 'd.text((cx * s, 448 * s), plate, font=font((36 if len(plate) > 3 else 42) * s)')
replace_block('T_L1 = [S[1][0]', 'def hp_at', '''T_L1 = [S[1][0] + dur(1) * 0.6]                             # R1 동작 punch (가격)
T_H2 = [S[2][0] + dur(2) * f for f in (0.45, 0.8)]           # R2 영등포 combo (상승률·거래)
T_H3 = [S[3][0] + dur(3) * 0.6]                              # R3 영등포 punch (보합 방어)
T_F4 = (S[4][0] + dur(4) * 0.3, S[4][0] + dur(4) * 0.6)      # R4: 서울 하락, 둘 다 맞음
T_KO = 9999
T_FOLLOW = S[6][0] + 0.2
T_TAP = S[6][1] + 0.15
T_LV = S[4][1]
LAND_PUNCH = T_L1 + [T_F4[1]]
EXEC_PUNCH = T_H2 + T_H3 + [T_F4[0]]
ALL_HITS = LAND_PUNCH + EXEC_PUNCH
T_C = T_H2

''')
replace_block('def hp_at(t):', 'def ko_fall', '''def hp_at(t):
    l, e = 100.0, 100.0   # l = 동작, e = 영등포
    for x in T_L1: e -= 9 * ease_out((t - x) / 0.3)
    for x in T_H2: l -= 8 * ease_out((t - x) / 0.3)
    for x in T_H3: l -= 8 * ease_out((t - x) / 0.3)
    l -= 6 * ease_out((t - T_F4[0]) / 0.3)
    e -= 5 * ease_out((t - T_F4[1]) / 0.3)
    return l, e

''')
replace_block('CAPS = [', 'def caption', '''CAPS = [
    "동작구 vs 영등포구, 한강벨트 핵심 어디가 더 좋을까?",
    "R1 가격: 평당 매매가 동작 4,901만 vs 영등포 4,487만",
    "R2 반격: 1년 상승률 영등포 18.2% vs 동작 16.6% · 거래 283건 vs 179건",
    "R3 최근: 동작 3주째 하락(-0.04%) · 영등포 보합(0.00%)",
    "R4 앞으로: 서울 95주 만에 하락 전환 · 금리·대출 규제가 변수",
    "판정승 영등포구 · 오르고, 거래되고, 버텼다",
    "배우자·친구한테 보내서 물어보세요!",
]

''')
rep('paste(fr, text_img("어디가 더 비쌀까?", 86,', 'paste(fr, text_img("어디가 더 좋을까?", 86,')
rep('badge(fr, "한강벨트 대결 · 매매가 중앙값"', 'badge(fr, "한강벨트 핵심 2곳 · 평당 매매가"')
rep('name, subs, col = (("광진구", ("자양 · 광장 · 구의", "평당 6,379만"), LDC) if side == 0 else ("강동구", ("고덕 · 둔촌 · 천호", "평당 5,976만"), EXC))',
    'name, subs, col = (("동작구", ("흑석 · 사당 · 노량진", "1년 +16.6%"), LDC) if side == 0 else ("영등포구", ("여의도 · 문래 · 신길", "1년 +18.2%"), EXC))')
rep('("14.8억" if side == 0 else "13.35억")', '("4,901만" if side == 0 else "4,487만")')
rep('if k == 1 and t > T_L1[1] + 0.5: lf = "happy"\n    if k == 2 and t > T_H2[1] + 0.5: ef = "happy"\n    if k == 3 and t > T_L3[0] + 0.5: lf = "happy"\n    if k >= 5: lf = "happy"',
    'if k == 1 and t > T_L1[0] + 0.5: lf = "happy"\n    if k == 2 and t > T_H2[1] + 0.5: ef = "happy"\n    if k == 3 and t > T_H3[0] + 0.5: ef = "happy"\n    if k >= 5: ef = "happy"')
replace_block('def overlay(fr, t, k):', '    elif k == 6:\n        paste(fr, text_img("당신의 선택은?"', '''def overlay(fr, t, k):
    lt = t - S[k][0]; dk = dur(k)
    if k == 1:
        round_badge(fr, lt, "ROUND 1 · 가격 펀치")
        card(fr, 566, "평당 매매가 중앙값  동작 4,901만 vs 영등포 4,487만", LDC, (10, 25, 60), clamp01((lt - 0.15) / 0.15), 42)
        card(fr, 651, "평당 전세가  동작 2,204만 vs 영등포 2,195만", LDC, (10, 25, 60), clamp01((lt - dk * 0.5) / 0.15), 42)
        dmg(fr, t, T_L1[0] + 0.03, "평당 +414만!", WX - 40, 860, (170, 210, 255), 64, rise=20)
    elif k == 2:
        round_badge(fr, lt, "ROUND 2 · 영등포의 반격")
        card(fr, 566, "1년 상승률  영등포 18.2% vs 동작 16.6%", EXC, (50, 12, 12), clamp01((lt - 0.15) / 0.15), 44)
        card(fr, 651, "최근 3개월 거래  영등포 283건 vs 동작 179건", EXC, (50, 12, 12), clamp01((lt - dk * 0.45) / 0.15), 44)
        for i, (x, tx) in enumerate(zip(T_H2, ["18.2%!", "거래 +104건!"])):
            dmg(fr, t, x + 0.03, tx, JX + 60, 860, (255, 190, 180), 64, rise=20)
    elif k == 3:
        round_badge(fr, lt, "ROUND 3 · 최근 흐름")
        card(fr, 566, "동작  11월 3주부터 3주째 하락 → 5주 -0.04%", LDC, (10, 25, 60), clamp01((lt - 0.15) / 0.15), 42)
        card(fr, 651, "영등포  4주 -0.01% → 5주 보합(0.00%)", EXC, (50, 12, 12), clamp01((lt - dk * 0.4) / 0.15), 44)
        dmg(fr, t, T_H3[0] + 0.03, "버텼다!", JX + 60, 860, (255, 190, 180), 70, rise=20)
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
        paste(fr, text_img("판정승!", 210, fill=WHITE, stroke=12, stroke_fill=(170, 30, 40), glow=(255, 90, 90)), W / 2, 560, pop(lt, 0.0, 0.3), a, rot=-5)
        badge(fr, "승자: 영등포구", W / 2, 745, 56, (160, 30, 40), WHITE, clamp01((lt - 0.3) / 0.2))
        badge(fr, "오르고 · 거래되고 · 버텼다", W / 2, 840, 40, (60, 60, 70), WHITE, clamp01((lt - dk * 0.35) / 0.2))
''')
rep('emoji("👑" if i == 0 else "🏙", 96)', 'emoji("🌊" if i == 0 else "👑", 96)')
rep('"EP.30", W - 110', '"EP.31", W - 110')
rep('((0, av, "광진구", LDC), (1, sv, "강동구", EXC))', '((0, av, "동작구", LDC), (1, sv, "영등포구", EXC))')
s = s.replace('mix40.wav', 'mix41.wav').replace('reel40.mp4', 'reel41.mp4').replace('p40_{s}', 'p41_{s}')
for bad in ('광진', '강동', 'T_L3'):
    assert bad not in s, (bad, [l for l in s.split('\n') if bad in l][:3])
open('render41.py', 'w').write(s)
