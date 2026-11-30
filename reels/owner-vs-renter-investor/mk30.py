s = open('render28.py').read()
r14 = open('render14.py').read()
a = r14.index('def sprite(kind, face, facing):'); b = r14.index('def fighter(', a)
spr = r14[a:b].replace('plate, ey = "매매", 285', 'plate, ey = "집주인", 285').replace('plate, ey = "전세", 285', 'plate, ey = "월세족", 285')
def replace_block(start, end, new):
    global s
    a = s.index(start); b = s.index(end, a)
    s = s[:a] + new + s[b:]
def rep(a, b):
    global s
    assert a in s, a[:80]; s = s.replace(a, b)

rep('f"{D}/g18/n{i}.wav"', 'f"{D}/g20/n{i}.wav"')
rep('4: ("ko3", "K.O.!")', '4: ("judge", "판정!")')
rep('LDC = (235, 70, 80)      # SK하이닉스 (red)', 'LDC = (240, 175, 60)     # 집주인 (gold)')
rep('EXC = (80, 150, 255)     # 용인 아파트 (blue)', 'EXC = (110, 190, 255)    # 월세족 (sky)')
replace_block('def sprite(kind, face, facing):', 'def fighter(', spr)
s = s.replace('"chip" if side == 0 else "apt"', '"buy" if side == 0 else "rent"')
replace_block('T_C = [S[1][0]', 'def hp_at', '''T_P1 = [S[1][0] + dur(1) * f for f in (0.4, 0.75)]           # R1 집주인 -> 월세족
T_C = [S[2][0] + dur(2) * f for f in (0.3, 0.55, 0.8)]       # R2 월세족 combo -> 집주인
T_F3 = (S[3][0] + dur(3) * 0.45, S[3][0] + dur(3) * 0.85)    # R3 집주인 2연타 -> 월세족
T_KO = 9999
T_FOLLOW = S[5][0] + dur(5) * 0.45
T_TAP = S[5][1] + 0.15
T_LV = S[3][1]
LAND_PUNCH = T_P1 + list(T_F3)
EXEC_PUNCH = T_C
ALL_HITS = LAND_PUNCH + EXEC_PUNCH

''')
replace_block('def hp_at(t):', 'def ko_fall', '''def hp_at(t):
    l, e = 100.0, 100.0   # l = 집주인, e = 월세족
    for tp in T_P1: e -= 12 * ease_out((t - tp) / 0.3)
    for tc in T_C: l -= 14 * ease_out((t - tc) / 0.25)
    for tf in T_F3: e -= 16 * ease_out((t - tf) / 0.3)
    return l, max(e, 0)

''')
rep('ts = EXEC_PUNCH + [T_LV] if who == "l" else LAND_PUNCH + [T_LV]', 'ts = EXEC_PUNCH if who == "l" else LAND_PUNCH')
replace_block('CAPS = [', 'def caption', '''CAPS = [
    "똑같이 10억, 10억 집 사는 집주인 vs 현금 굴리는 월세족",
    "R1 주거비: 10억 아파트 월세 약 175만 원 · 10년이면 2억↑",
    "R2 월세족의 반격: 지난 10년 미국 지수 약 40억 vs 서울 아파트 약 17억",
    "R3 앞으로: 집값 연 5%대면 월세족은 세후 연 7%↑ 벌어야 무승부",
    "판정승 집주인 · 매년 세후 7%↑ 굴릴 자신 있으면 월세족",
    "1 집주인 · 2 월세족, 번호+이유 댓글로!",
]

''')
rep('paste(fr, text_img("5억 들고 10년!", 92, glow=(255, 190, 80)), W / 2, 285, pop(lt, 0.0), clamp01(lt / 0.1))',
    'paste(fr, text_img("똑같이 10억, 10년 뒤?", 88, glow=(255, 190, 80)), W / 2, 285, pop(lt, 0.0), clamp01(lt / 0.1))')
rep('badge(fr, "반도체 주식 vs 반도체 수혜 아파트", W / 2, 385, 38,', 'badge(fr, "누가 더 부자?", W / 2, 385, 42,')
rep('name, subs, col = (("SK하이닉스", ("반도체 주식", "HBM · AI 메모리"), LDC) if side == 0 else ("용인 아파트", ("반도체 클러스터", "수혜 기대"), EXC))',
    'name, subs, col = (("집주인", ("10억 아파트 매수", "주거비 0원"), LDC) if side == 0 else ("월세족", ("10억 전액 투자", "월세 살기"), EXC))')
rep('paste(fr, text_img("5억", 160, fill=WHITE, stroke=6, stroke_fill=INK, glow=col), cx, 690, pop(lt, 0.3 + side * 0.2), 1)',
    'paste(fr, text_img("10억", 150, fill=WHITE, stroke=6, stroke_fill=INK, glow=col), cx, 690, pop(lt, 0.3 + side * 0.2), 1)')
rep('fighter(fr, jx + lsh, CY + bob * (1 - fall), "chip", lf, +1, lp, 1.0, rot=(7 if ll < 0.3 else 0))',
    'fighter(fr, jx + lsh, CY + bob, "buy", lf, +1, lp, 1.0, rot=(7 if ll < 0.3 else 0))')
rep('fighter(fr, wx + esh, CY - bob, "apt", ef, -1, ep, 1.0, rot=(-7 if le < 0.3 else 0))', 'fighter(fr, wx + esh, CY - bob, "rent", ef, -1, ep, 1.0, rot=(-7 if le < 0.3 else 0))')
rep('if k == 1 and t > T_C[2] + 0.5: lf = "happy"\n    if k == 2 and t > T_A2[1] + 0.5: ef = "happy"\n    if k == 3 and t > T_F3[1] + 0.5: lf = ef = "angry"',
    'if k == 1 and t > T_P1[1] + 0.5: lf = "happy"\n    if k == 2 and t > T_C[2] + 0.5: ef = "happy"\n    if k >= 4: lf = "happy"')
replace_block('def overlay(fr, t, k):', '    elif k == 5:\n        paste(fr, text_img("당신의 선택은?"', '''def overlay(fr, t, k):
    lt = t - S[k][0]; dk = dur(k)
    if k == 1:
        round_badge(fr, lt, "ROUND 1 · 주거비")
        card(fr, 566, "10억 아파트 월세 약 175만 원 (원본 300만은 과다)", EXC, (10, 30, 60), clamp01((lt - 0.2) / 0.15), 40)
        card(fr, 651, "매년 3% 인상 시 10년 월세 약 2.4억", EXC, (10, 30, 60), clamp01((lt - dk * 0.45) / 0.15), 44)
        for i, (tp, tx) in enumerate(zip(T_P1, ["월 175만!", "2.4억 증발!"])):
            dmg(fr, t, tp + 0.03, tx, WX - 40, 860, (255, 210, 120), 70, rise=20)
        note(fr, "※ 전세가율 약 50%(5억) × 전월세전환율 약 3.5%(민간 집계) 기준 추정", clamp01((lt - 0.3) / 0.3))
    elif k == 2:
        round_badge(fr, lt, "ROUND 2 · 월세족의 반격")
        card(fr, 566, "지난 10년 미국 S&P500(원화) → 10억이 약 40억 (월세 차감)", EXC, (10, 30, 60), clamp01((lt - 0.2) / 0.15), 38)
        card(fr, 651, "서울 아파트 10년 +70.7% → 10억이 약 17억", LDC, (50, 35, 8), clamp01((lt - dk * 0.45) / 0.15), 42)
        for i, (tc, tx) in enumerate(zip(T_C, ["40억!", "유동성!", "복리!"])):
            dmg(fr, t, tc + 0.03, tx, JX + 60, 820 + i * 60, (170, 210, 255), 62, rise=0)
        note(fr, "※ 지난 결과(사후 계산) · S&P500 배당 재투자·환율 포함 세전 · 서울 아파트 KB 2015.8→2025.8", clamp01((lt - 0.3) / 0.3))
    elif k == 3:
        a = clamp01(lt / 0.15)
        rrect(fr, (70, 418, 1010, 470), 16, (130, 70, 200) + (int(235 * a),))
        paste(fr, text_img("ROUND 3 · 앞으로는?   ⚠ 예측", 40, fill=WHITE, shadow=False), W / 2, 444, 1, a)
        card(fr, 536, "집주인: 집값 연 5.5% 가정 → 약 16.5억 (취득세·보유세 차감)", LDC, (50, 35, 8), clamp01((lt - 0.15) / 0.15), 38)
        card(fr, 621, "월세족 예금 3.5% → 약 11.3억", EXC, (10, 30, 60), clamp01((lt - dk * 0.3) / 0.15), 44)
        card(fr, 706, "월세족 연 7%(세후 약 5.9%) → 약 14.6억", EXC, (10, 30, 60), clamp01((lt - dk * 0.5) / 0.15), 42)
        card(fr, 791, "비기려면 세후 연 약 7.1% 이상, 10년 내내", (200, 80, 80), (50, 10, 10), clamp01((lt - dk * 0.7) / 0.15), 42)
        dmg(fr, t, T_F3[0] + 0.03, "예금은 11억!", WX - 40, 900, (255, 210, 120), 60, rise=10)
        note(fr, "※ 1주택 12억 이하 양도세 비과세 · 투자수익엔 세금(배당 15.4%·해외주식 22%) · 예측은 예측일 뿐", clamp01((lt - 0.3) / 0.3))
    elif k == 4:
        a = clamp01(lt / 0.2)
        paste(fr, text_img("판정승!", 210, fill=WHITE, stroke=12, stroke_fill=(200, 140, 20), glow=(255, 190, 60)), W / 2, 560, pop(lt, 0.0, 0.3), a, rot=-5)
        badge(fr, "승자: 집주인", W / 2, 745, 54, (160, 110, 10), WHITE, clamp01((lt - 0.3) / 0.2))
        badge(fr, "매년 세후 7%↑ 굴릴 자신 있으면 → 월세족", W / 2, 840, 38, (20, 50, 120), WHITE, clamp01((lt - dk * 0.4) / 0.2))
        note(fr, "※ 원본 계산 오류: 월세는 매달 나가서 투자 원금이 줄어요 → 원본 가정대로도 16.1억이 아닌 약 14.5억", clamp01((lt - 0.3) / 0.3))
''')
rep('paste(fr, emoji("💾" if i == 0 else "🏙️", 96)', 'paste(fr, emoji("🏠" if i == 0 else "💵", 96)')
rep('''    if k == 4:
        return "hands_up"''', '''    if k == 4:
        return "call" if t < S[4][0] + 0.6 else "idle"''')
rep('speech(fr, txt, 540, 1075, a, 64 if k == 1 else 96)', 'speech(fr, txt, 540, 1075, a, 64 if k == 1 else 80)')
rep('add(sfx, ching, S[1][0] + dur(1) * 0.4, 0.35)', 'add(sfx, ching, S[2][0] + dur(2) * 0.3, 0.35)')
rep('add(sfx, punch, T_KO, 0.6); add(sfx, crowd, T_KO + 0.1, 0.45); ', 'add(sfx, crowd, S[4][0] + 0.2, 0.45); ')
rep('"부동산 링  EP.16"', '"부동산 링  EP.18"')
rep('((0, av, "SK하이닉스", LDC), (1, sv, "용인 아파트", EXC))', '((0, av, "집주인", LDC), (1, sv, "월세족", EXC))')
s = s.replace('mix28.wav', 'mix30.wav').replace('reel28.mp4', 'reel30.mp4').replace('p28_{s}', 'p30_{s}')
for bad in ('하이닉스', '"chip"', '용인', 'T_A2'):
    assert bad not in s, (bad, [l for l in s.split('\n') if bad in l][:3])
open('render30.py', 'w').write(s)
