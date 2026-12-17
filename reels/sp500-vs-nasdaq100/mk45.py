s = open('render44.py').read()
def replace_block(start, end, new):
    global s
    a = s.index(start); b = s.index(end, a)
    s = s[:a] + new + s[b:]
def rep(a, b):
    global s
    assert a in s, a[:80]; s = s.replace(a, b)

rep('f"{D}/g34/n{i}.wav"', 'f"{D}/g35/n{i}.wav"')
CROWN = '        d.polygon(R(cx - 40, 62, cx - 40, 18, cx - 20, 40, cx, 10, cx + 20, 40, cx + 40, 18, cx + 40, 62), fill=(255, 215, 60), outline=INK)\n'
rep('# 나스닥100: 왕관(판정승) + 급등 차트\n' + CROWN, '# 나스닥100: 급등 차트\n')
rep('# S&P500: 분산 막대 (500개 기업)\n', '# S&P500: 왕관(앞으로 10년 판정승) + 분산 막대\n' + CROWN)
replace_block('T_L1 = [S[1][0]', 'T_KO', '''T_H2 = [S[1][0] + dur(1) * f for f in (0.45, 0.85)]          # R1 나스닥 combo (지난 10년 압승)
T_L1 = [S[2][0] + dur(2) * f for f in (0.45, 0.85)]          # R2 S&P combo (빅테크 포함 · 하락 덜함)
T_L3 = [S[3][0] + dur(3) * 0.75]                             # R3 예측: 기대수익 낮아짐 → 격차 축소
T_F4 = (S[4][0] + dur(4) * 0.75, S[4][0] + dur(4) * 0.35)    # R4: 나스닥 AI 질주(먼저) / S&P 거품 경고
''')
replace_block('def hp_at(t):', 'def ko_fall', '''def hp_at(t):
    l, e = 100.0, 100.0   # l = S&P500, e = 나스닥100
    for x in T_H2: l -= 14 * ease_out((t - x) / 0.3)
    for x in T_L1: e -= 9 * ease_out((t - x) / 0.3)
    for x in T_L3: e -= 10 * ease_out((t - x) / 0.3)
    e -= 10 * ease_out((t - T_F4[0]) / 0.3)
    l -= 3 * ease_out((t - T_F4[1]) / 0.3)
    return l, e

''')
replace_block('CAPS = [', 'def caption', '''CAPS = [
    "앞으로 10년, 1억 몰빵: S&P500 vs 나스닥100?",
    "R1 지난 10년: 나스닥100 1억→5.97억 · S&P500 3.93억",
    "R2 S&P500: 빅테크 다 포함 · 2022년 -18% (나스닥100 -33%)",
    "R3 예측: 기관 전망 미국 대형주 연 5~6%대 → 격차 축소",
    "R4 예측: AI 질주면 나스닥 · 거품 꺼지면 -80%도 가능",
    "앞으로 10년 몰빵은 S&P500 판정승 · 버틸 자신 있으면 나스닥100",
    "배우자·친구한테 보내서 물어보세요!",
]

''')
rep('text_img("10년 전 1억 몰빵!", 84,', 'text_img("앞으로 10년, 1억 몰빵!", 80,')
rep('badge(fr, "같은 1억 · 배당 재투자 · 10년"', 'badge(fr, "지난 10년 기록 → 앞으로 10년 승자는?"')
rep('("미국 500개 기업", "1억 → 3.93억")', '("지난 10년 연평균", "미국 500개 기업")')
rep('("기술주 100개", "1억 → 5.97억")', '("지난 10년 연평균", "기술주 100개")')
rep('if k == 1 and t > T_L1[1] + 0.5: lf = "happy"\n    if k == 2 and t > T_H2[1] + 0.5: ef = "happy"\n    if k == 3 and t > T_L3[0] + 0.5: lf = "happy"\n    if k >= 5: ef = "happy"',
    'if k == 1 and t > T_H2[1] + 0.5: ef = "happy"\n    if k == 2 and t > T_L1[1] + 0.5: lf = "happy"\n    if k == 3 and t > T_L3[0] + 0.5: lf = "happy"\n    if k >= 5: lf = "happy"')
replace_block('def overlay(fr, t, k):', '    elif k == 6:\n        paste(fr, text_img("당신의 선택은?"', '''def overlay(fr, t, k):
    lt = t - S[k][0]; dk = dur(k)
    def purple(title):
        a = clamp01(lt / 0.15)
        rrect(fr, (70, 418, 1010, 470), 16, (130, 70, 200) + (int(235 * a),))
        paste(fr, text_img(title, 40, fill=WHITE, shadow=False), W / 2, 444, 1, a)
    if k == 1:
        round_badge(fr, lt, "ROUND 1 · 지난 10년 기록")
        card(fr, 566, "10년 누적: 나스닥100 +497% vs S&P500 +293%", EXC, (50, 12, 12), clamp01((lt - 0.15) / 0.15), 42)
        card(fr, 651, "1억 → 5.97억  vs  3.93억 (차이 약 2억)", EXC, (50, 12, 12), clamp01((lt - dk * 0.4) / 0.15), 44)
        for i, (x, tx) in enumerate(zip(T_H2, ["+497%!", "약 6억!"])):
            dmg(fr, t, x + 0.03, tx, JX + 60, 820 + i * 80, (255, 190, 180), 64, rise=0)
    elif k == 2:
        round_badge(fr, lt, "ROUND 2 · S&P500의 반격")
        card(fr, 566, "엔비디아·애플·MS 등 빅테크, S&P500에도 다 포함", LDC, (10, 25, 60), clamp01((lt - 0.15) / 0.15), 40)
        card(fr, 651, "2022년 하락: S&P500 -18% vs 나스닥100 -33%", LDC, (10, 25, 60), clamp01((lt - dk * 0.45) / 0.15), 42)
        for i, (x, tx) in enumerate(zip(T_L1, ["빅테크 포함!", "-18%만!"])):
            dmg(fr, t, x + 0.03, tx, WX - 40, 820 + i * 80, (170, 210, 255), 64, rise=0)
    elif k == 3:
        purple("ROUND 3 · 앞으로 10년은?   ⚠ 예측")
        card(fr, 536, "기관 전망: 미국 대형주 연 5~6%대", FORE, (30, 15, 50), clamp01((lt - 0.1) / 0.15), 46)
        card(fr, 621, "지난 10년(연 15~20%)보다 훨씬 낮은 기대", FORE, (30, 15, 50), clamp01((lt - dk * 0.35) / 0.15), 42)
        card(fr, 706, "기대수익 낮을수록 하락 덜한 쪽이 유리", (200, 170, 60), (40, 30, 8), clamp01((lt - dk * 0.6) / 0.15), 42)
        dmg(fr, t, T_L3[0] + 0.03, "격차 축소!", WX - 40, 900, (170, 210, 255), 66, rise=20)
        note(fr, "※ 예측은 예측일 뿐 · 출처는 캡션", clamp01((lt - 0.3) / 0.3))
    elif k == 4:
        purple("ROUND 4 · 시나리오   ⚠ 예측")
        card(fr, 536, "AI·빅테크 또 질주 → 나스닥100 승", EXC, (50, 12, 12), clamp01((lt - 0.1) / 0.15), 44)
        card(fr, 621, "거품 꺼지면 → 닷컴 때 나스닥100 -80%↓", LDC, (10, 25, 60), clamp01((lt - dk * 0.45) / 0.15), 44)
        dmg(fr, t, T_F4[1] + 0.03, "AI 질주!", JX + 60, 900, (255, 190, 180), 58, rise=10)
        dmg(fr, t, T_F4[0] + 0.03, "-80% 경고!", WX - 40, 900, (200, 170, 255), 58, rise=10)
        note(fr, "※ 예측은 예측일 뿐 · 누구도 확신 못 해요", clamp01((lt - 0.3) / 0.3))
    elif k == 5:
        a = clamp01(lt / 0.2)
        paste(fr, text_img("판정승!", 210, fill=WHITE, stroke=12, stroke_fill=(30, 60, 150), glow=(90, 150, 255)), W / 2, 560, pop(lt, 0.0, 0.3), a, rot=-5)
        badge(fr, "승자: S&P500 (앞으로 10년 몰빵)", W / 2, 745, 46, (30, 70, 160), WHITE, clamp01((lt - 0.3) / 0.2))
        badge(fr, "하락 버틸 자신 있으면 → 나스닥100", W / 2, 840, 40, (160, 30, 40), WHITE, clamp01((lt - dk * 0.35) / 0.2))
''')
rep('"EP.34", W - 110', '"EP.34", W - 110')
s = s.replace('mix44.wav', 'mix45.wav').replace('reel44.mp4', 'reel45.mp4').replace('p44_{s}', 'p45_{s}')
for bad in ('g34', '매일', '10년 1등', '쏠림 주의'):
    assert bad not in s, (bad, [l for l in s.split('\n') if bad in l][:3])
open('render45.py', 'w').write(s)
