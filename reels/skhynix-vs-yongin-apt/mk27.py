s = open('render26.py').read()
def replace_block(start, end, new):
    global s
    a = s.index(start); b = s.index(end, a)
    s = s[:a] + new + s[b:]
def rep(a, b):
    global s
    assert a in s, a[:80]; s = s.replace(a, b)

rep('f"{D}/g16/n{i}.wav"', 'f"{D}/g17/n{i}.wav"')
rep('NL = 5', 'NL = 6')
rep('REF_FILES = {1: ("fight", "레디, 파이트!"), 3: ("ko2", "원! 투! 쓰리! K.O.!")}', 'REF_FILES = {1: ("fight", "레디, 파이트!"), 4: ("ko2", "원! 투! 쓰리! K.O.!")}')
replace_block('T_C = [S[1][0]', 'def hp_at', '''T_C = [S[1][0] + dur(1) * f for f in (0.35, 0.55, 0.75)]    # 하이닉스 combo -> 용인
T_A2 = [S[2][0] + dur(2) * f for f in (0.3, 0.75)]            # 용인 반격 -> 하이닉스
T_F3 = (S[3][0] + dur(3) * 0.3, S[3][0] + dur(3) * 0.72)      # 전망: 하이닉스 punch, 용인 punch
T_KO = S[3][1] + 0.15                                         # final blow
T_FOLLOW = S[5][0] + dur(5) * 0.45
T_TAP = S[5][1] + 0.15
T_LV = T_KO
LAND_PUNCH = T_C + [T_F3[0], T_KO]
EXEC_PUNCH = T_A2 + [T_F3[1]]
ALL_HITS = LAND_PUNCH + EXEC_PUNCH

''')
rep('''    for tc in T_C: e -= 22 * ease_out((t - tc) / 0.25)
    l -= 14 * ease_out((t - T_A2[0]) / 0.3)
    l -= 16 * ease_out((t - T_A2[1]) / 0.3)
    e -= 34 * ease_out((t - T_KO) / 0.3)''', '''    for tc in T_C: e -= 20 * ease_out((t - tc) / 0.25)
    l -= 14 * ease_out((t - T_A2[0]) / 0.3)
    l -= 16 * ease_out((t - T_A2[1]) / 0.3)
    e -= 12 * ease_out((t - T_F3[0]) / 0.3)
    l -= 12 * ease_out((t - T_F3[1]) / 0.3)
    e -= 30 * ease_out((t - T_KO) / 0.3)''')
replace_block('CAPS = [', 'def caption', '''CAPS = [
    "5억 들고 10년, SK하이닉스 vs 용인 반도체 아파트",
    "R1 10년 성적: 하이닉스 4만원대 → 111만 원, 약 25배",
    "R2 용인의 반격: 올해 수지·기흥 +18% · 하이닉스 고점 대비 반토막",
    "R3 앞으로(예측): 목표가 180~240만 · 실적 정점 우려 vs 2027·2029 팹 가동",
    "K.O.! 지난 10년은 하이닉스 · 앞으로 반등은 하이닉스, 실거주·장기 수혜는 용인",
    "1 SK하이닉스 · 2 용인 아파트, 번호+이유 댓글로!",
]

''')
rep('    if k == 1 and t > T_C[2] + 0.5: lf = "happy"\n    if k == 2 and t > T_A2[1] + 0.5: ef = "happy"',
    '    if k == 1 and t > T_C[2] + 0.5: lf = "happy"\n    if k == 2 and t > T_A2[1] + 0.5: ef = "happy"\n    if k == 3 and t > T_F3[1] + 0.5: lf = ef = "angry"')
# overlay: insert forecast round as k==3, shift KO to 4 and ending to 5
rep('''    elif k == 3:
        a = clamp01(lt / 0.2)''', '''    elif k == 3:
        a = clamp01(lt / 0.15)
        rrect(fr, (70, 418, 1010, 470), 16, (130, 70, 200) + (int(235 * a),))
        paste(fr, text_img("ROUND 3 · 앞으로는?   ⚠ 예측", 40, fill=WHITE, shadow=False), W / 2, 444, 1, a)
        card(fr, 536, "하이닉스: 증권사 목표가 180만~240만 원 (현재 111만)", LDC, (50, 10, 14), clamp01((lt - 0.2) / 0.15), 40)
        card(fr, 621, "단, 2027년 2분기 실적 정점(피크아웃) 우려 · 목표가 하향 중", LDC, (50, 10, 14), clamp01((lt - dk * 0.25) / 0.15), 38)
        card(fr, 706, "용인: SK하이닉스 1기 팹 2027년 5월 · 삼성 1기 팹 2029년 목표", EXC, (10, 25, 60), clamp01((lt - dk * 0.5) / 0.15), 38)
        card(fr, 791, "처인구는 아직 미반영 · 전력·용수 공급이 변수", EXC, (10, 25, 60), clamp01((lt - dk * 0.7) / 0.15), 40)
        dmg(fr, t, T_F3[0] + 0.03, "목표가 +60%↑", WX - 40, 900, (255, 180, 170), 62, rise=10)
        dmg(fr, t, T_F3[1] + 0.03, "2027 팹 가동!", JX + 60, 900, (170, 210, 255), 62, rise=10)
        note(fr, "※ 키움 180만·DB 230만·LS 240만 원 (2026년 하반기) · 예측은 예측일 뿐", clamp01((lt - 0.3) / 0.3))
    elif k == 4:
        a = clamp01(lt / 0.2)''')
rep('''        badge(fr, "승자: SK하이닉스 (지난 10년)", W / 2, 760, 50, (160, 20, 30), WHITE, clamp01((lt - 0.5) / 0.2))
        badge(fr, "단, 반토막을 견딜 수 있을 때만!", W / 2, 860, 42, (40, 40, 50), (255, 220, 120), clamp01((lt - dk * 0.5) / 0.2))''',
'''        badge(fr, "지난 10년 승자: SK하이닉스", W / 2, 745, 48, (160, 20, 30), WHITE, clamp01((lt - 0.4) / 0.2))
        badge(fr, "앞으로 반등 노리면 → 하이닉스", W / 2, 835, 40, (110, 25, 35), WHITE, clamp01((lt - dk * 0.35) / 0.2))
        badge(fr, "실거주 · 장기 수혜면 → 용인", W / 2, 915, 40, (20, 50, 120), WHITE, clamp01((lt - dk * 0.55) / 0.2))''')
rep('''    elif k == 4:
        paste(fr, text_img("당신의 선택은?"''', '''    elif k == 5:
        paste(fr, text_img("당신의 선택은?"''')
# referee
rep('''    if k == 2 and S[k][0] - 0.1 <= t < S[k][0] + 0.55:
        return "whistle"
    if k == 3:
        return "hands_up"
    if k == 4:
        return "cheer"''', '''    if k in (2, 3) and S[k][0] - 0.1 <= t < S[k][0] + 0.55:
        return "whistle"
    if k == 4:
        return "hands_up"
    if k == 5:
        return "cheer"''')
rep('if k == 2 and S[k][0] - 0.05 <= t < S[k][0] + 0.55:', 'if k in (2, 3) and S[k][0] - 0.05 <= t < S[k][0] + 0.55:')
rep('add(sfx, crowd, S[3][1], 0.4)', 'add(sfx, crowd, S[4][1], 0.4)')
rep('add(sfx, bell, S[3][0] - 0.1, 0.5); add(sfx, bell, S[3][0] + 0.25, 0.45); add(sfx, bell, S[3][0] + 0.6, 0.4)',
    'add(sfx, bell, S[4][0] - 0.1, 0.5); add(sfx, bell, S[4][0] + 0.25, 0.45); add(sfx, bell, S[4][0] + 0.6, 0.4)')
rep('    add(sfx, whistle_ref, S[2][0] - 0.05, 0.25)', '    add(sfx, whistle_ref, S[2][0] - 0.05, 0.25); add(sfx, whistle_ref, S[3][0] - 0.05, 0.25)')
s = s.replace('mix26.wav', 'mix27.wav').replace('reel26.mp4', 'reel27.mp4').replace('p26_{s}', 'p27_{s}')
open('render27.py', 'w').write(s)
