s = open('render43.py').read()
def replace_block(start, end, new):
    global s
    a = s.index(start); b = s.index(end, a)
    s = s[:a] + new + s[b:]
def rep(a, b):
    global s
    assert a in s, a[:80]; s = s.replace(a, b)

rep('f"{D}/g33/n{i}.wav"', 'f"{D}/g34/n{i}.wav"')
rep('# 대출 상환 (blue)', '# S&P500 (blue)'); rep('# 미국 지수 (red)', '# 나스닥100 (red)')
rep('# 상환 blue', '# S&P blue'); rep('# 미국 지수 red', '# 나스닥 red')
replace_block('    if kind == "buy":    # 미국 지수', '    if face == "hurt":', '''    if kind == "buy":    # 나스닥100: 왕관(판정승) + 급등 차트
        d.polygon(R(cx - 40, 62, cx - 40, 18, cx - 20, 40, cx, 10, cx + 20, 40, cx + 40, 18, cx + 40, 62), fill=(255, 215, 60), outline=INK)
        d.line(R(cx - 130, 510, cx - 70, 470, cx - 30, 500, cx + 40, 445, cx + 120, 420), fill=(60, 220, 120), width=7 * s, joint="curve")
        d.polygon(R(cx + 120, 405, cx + 145, 415, cx + 122, 438), fill=(60, 220, 120))
        plate, ey = "나스닥100", 285
    else:                # S&P500: 분산 막대 (500개 기업)
        for i, hgt in enumerate((40, 58, 48, 66, 54)):
            x = cx - 60 + i * 26
            d.rectangle(R(x, 525 - hgt, x + 18, 525), fill=(120, 190, 255), outline=INK, width=2 * s)
        plate, ey = "S&P500", 285
''')
replace_block('T_L1 = [S[1][0]', 'def hp_at', '''T_L1 = [S[1][0] + dur(1) * f for f in (0.45, 0.85)]          # R1 S&P combo (2022 덜 빠짐)
T_H2 = [S[2][0] + dur(2) * f for f in (0.45, 0.85)]          # R2 나스닥 combo (+497%, 6억)
T_L3 = [S[3][0] + dur(3) * 0.7]                              # R3 S&P: 빅테크 쏠림
T_F4 = (S[4][0] + dur(4) * 0.55, S[4][0] + dur(4) * 0.85)    # R4: S&P 한 방(닷컴) / 나스닥 반격(장기)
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
    l, e = 100.0, 100.0   # l = S&P500, e = 나스닥100
    for x in T_L1: e -= 6 * ease_out((t - x) / 0.3)
    for x in T_H2: l -= 16 * ease_out((t - x) / 0.3)
    for x in T_L3: e -= 5 * ease_out((t - x) / 0.3)
    e -= 8 * ease_out((t - T_F4[0]) / 0.3)
    l -= 8 * ease_out((t - T_F4[1]) / 0.3)
    return l, e

''')
replace_block('CAPS = [', 'def caption', '''CAPS = [
    "10년 전 1억, S&P500 몰빵 vs 나스닥100 몰빵?",
    "R1 S&P500: 2022년 -18.1% (나스닥100 -32.6%)",
    "R2 나스닥100: 10년 +497% · 1억 → 약 5.97억",
    "R3 원본 체크: 숫자는 맞음 · 나스닥100은 빅테크 쏠림",
    "R4 앞으로: 닷컴 붕괴 때 나스닥100 -80% 넘게 하락",
    "판정승 나스닥100(지난 10년) · 하락 무서우면 S&P500",
    "배우자·친구한테 보내서 물어보세요!",
]

''')
rep('paste(fr, text_img("여윳돈 1억, 어디에?", 84,', 'paste(fr, text_img("10년 전 1억 몰빵!", 84,')
rep('badge(fr, "같은 1억 · 10년 비교"', 'badge(fr, "같은 1억 · 배당 재투자 · 10년"')
rep('name, subs, col = (("대출 상환", ("1억 조기상환", "주담대 금리"), LDC) if side == 0 else ("미국 지수", ("S&P500에 1억", "장기 평균 가정"), EXC))',
    'name, subs, col = (("S&P500", ("미국 500개 기업", "1억 → 3.93억"), LDC) if side == 0 else ("나스닥100", ("기술주 100개", "1억 → 5.97억"), EXC))')
rep('("연 4%" if side == 0 else "연 8~10%")', '("연 14.7%" if side == 0 else "연 19.6%")')
rep('text_img("어디 살래?", 150,', 'text_img("어디 몰빵?", 150,')
replace_block('def overlay(fr, t, k):', '    elif k == 6:\n        paste(fr, text_img("당신의 선택은?"', '''def overlay(fr, t, k):
    lt = t - S[k][0]; dk = dur(k)
    if k == 1:
        round_badge(fr, lt, "ROUND 1 · S&P500 방어 펀치")
        card(fr, 566, "2022년 하락: S&P500 -18.1% vs 나스닥100 -32.6%", LDC, (10, 25, 60), clamp01((lt - 0.15) / 0.15), 40)
        card(fr, 651, "500개 기업 분산 → 덜 아프게 빠짐", LDC, (10, 25, 60), clamp01((lt - dk * 0.45) / 0.15), 44)
        for i, (x, tx) in enumerate(zip(T_L1, ["-18%만!", "분산 방어!"])):
            dmg(fr, t, x + 0.03, tx, WX - 40, 820 + i * 80, (170, 210, 255), 64, rise=0)
    elif k == 2:
        round_badge(fr, lt, "ROUND 2 · 나스닥100의 반격")
        card(fr, 566, "10년 누적: 나스닥100 +497% vs S&P500 +293%", EXC, (50, 12, 12), clamp01((lt - 0.15) / 0.15), 42)
        card(fr, 651, "1억 → 5.97억  vs  3.93억 (차이 약 2억)", EXC, (50, 12, 12), clamp01((lt - dk * 0.4) / 0.15), 44)
        for i, (x, tx) in enumerate(zip(T_H2, ["+497%!", "약 6억!"])):
            dmg(fr, t, x + 0.03, tx, JX + 60, 820 + i * 80, (255, 190, 180), 64, rise=0)
    elif k == 3:
        round_badge(fr, lt, "ROUND 3 · 원본 체크")
        card(fr, 566, "원본 숫자는 맞음 (연 14.7% · 19.6% 복리 일치)", (200, 170, 60), (40, 30, 8), clamp01((lt - 0.1) / 0.15), 40)
        card(fr, 651, "단, 나스닥100은 빅테크 몇 개에 쏠림", LDC, (10, 25, 60), clamp01((lt - dk * 0.35) / 0.15), 44)
        card(fr, 736, "세금·환율·수수료 빠진 숫자", (200, 170, 60), (40, 30, 8), clamp01((lt - dk * 0.6) / 0.15), 44)
        dmg(fr, t, T_L3[0] + 0.03, "쏠림 주의!", WX - 40, 880, (170, 210, 255), 68, rise=20)
    elif k == 4:
        a = clamp01(lt / 0.15)
        rrect(fr, (70, 418, 1010, 470), 16, (130, 70, 200) + (int(235 * a),))
        paste(fr, text_img("ROUND 4 · 앞으로는?   ⚠ 예측", 40, fill=WHITE, shadow=False), W / 2, 444, 1, a)
        card(fr, 536, "과거 10년 수익률 ≠ 앞으로 10년", FORE, (30, 15, 50), clamp01((lt - 0.1) / 0.15), 44)
        card(fr, 621, "닷컴 붕괴(2000~02) 나스닥100 -80% 넘게 하락", FORE, (30, 15, 50), clamp01((lt - dk * 0.35) / 0.15), 40)
        card(fr, 706, "변동성 큼 → 버틸 수 있어야 내 수익", (200, 170, 60), (40, 30, 8), clamp01((lt - dk * 0.6) / 0.15), 44)
        dmg(fr, t, T_F4[0] + 0.03, "-80%!", WX - 40, 900, (200, 170, 255), 64, rise=10)
        dmg(fr, t, T_F4[1] + 0.03, "그래도 10년 1등!", JX + 60, 900, (255, 190, 180), 54, rise=10)
        note(fr, "※ 예측은 예측일 뿐 · 자세한 계산·출처는 캡션", clamp01((lt - 0.3) / 0.3))
    elif k == 5:
        a = clamp01(lt / 0.2)
        paste(fr, text_img("판정승!", 210, fill=WHITE, stroke=12, stroke_fill=(170, 30, 40), glow=(255, 90, 90)), W / 2, 560, pop(lt, 0.0, 0.3), a, rot=-5)
        badge(fr, "승자: 나스닥100 (지난 10년 수익률)", W / 2, 745, 46, (160, 30, 40), WHITE, clamp01((lt - 0.3) / 0.2))
        badge(fr, "하락 못 버티면 → S&P500", W / 2, 840, 42, (30, 70, 160), WHITE, clamp01((lt - dk * 0.35) / 0.2))
''')
rep('emoji("🏦" if i == 0 else "📈", 96)', 'emoji("🛡️" if i == 0 else "🚀", 96)')
rep('"EP.33", W - 110', '"EP.34", W - 110')
rep('((0, av, "대출 상환", LDC), (1, sv, "미국 지수", EXC))', '((0, av, "S&P500", LDC), (1, sv, "나스닥100", EXC))')
s = s.replace('mix43.wav', 'mix44.wav').replace('reel43.mp4', 'reel44.mp4').replace('p43_{s}', 'p44_{s}')
for bad in ('대출', '상환', '미국 지수', 'g33', '매일'):
    assert bad not in s, (bad, [l for l in s.split('\n') if bad in l][:3])
open('render44.py', 'w').write(s)
