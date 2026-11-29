s = open('render28.py').read()
def replace_block(start, end, new):
    global s
    a = s.index(start); b = s.index(end, a)
    s = s[:a] + new + s[b:]
def rep(a, b):
    global s
    assert a in s, a[:80]; s = s.replace(a, b)

rep('f"{D}/g18/n{i}.wav"', 'f"{D}/g19/n{i}.wav"')
rep('LDC = (235, 70, 80)      # SK하이닉스 (red)', 'LDC = (235, 70, 80)      # 강남 1채 (red)')
rep('EXC = (80, 150, 255)     # 용인 아파트 (blue)', 'EXC = (80, 150, 255)     # 지방 5채 (blue)')
# replace chip with five-towers sprite
replace_block('    else:               # memory chip', '    face_col = ', '''    else:               # 지방 5채: five small towers
        for i, (bx, bh) in enumerate(((-150, 120), (-75, 150), (0, 175), (75, 150), (150, 120))):
            top = 200 - bh
            bm = Image.new("L", (Wc, Hc), 0)
            ImageDraw.Draw(bm).rounded_rectangle(R(cx + bx - 34, top, cx + bx + 34, 260), 8 * s, fill=255)
            im.alpha_composite(shaded_fill(bm, (250, 252, 255), (200, 210, 225)))
            d = ImageDraw.Draw(im)
            for wy in range(top + 14, 250, 22):
                d.rectangle(R(cx + bx - 20, wy, cx + bx - 6, wy + 10), fill=(120, 170, 230))
                d.rectangle(R(cx + bx + 6, wy, cx + bx + 20, wy + 10), fill=(120, 170, 230))
            d.rounded_rectangle(R(cx + bx - 34, top, cx + bx + 34, 260), 8 * s, outline=INK, width=5 * s)
        bm = Image.new("L", (Wc, Hc), 0)
        ImageDraw.Draw(bm).rounded_rectangle(R(cx - 175, 250, cx + 175, 525), 26 * s, fill=255)
        im.alpha_composite(shaded_fill(bm, (235, 245, 255), (165, 195, 230)))
        d = ImageDraw.Draw(im)
        d.rounded_rectangle(R(cx - 175, 250, cx + 175, 525), 26 * s, outline=INK, width=8 * s)
        plate, ey = "지방 5채", 330
''')
rep('face_col = WHITE if kind == "chip" else INK', 'face_col = INK')
rep('plate, ey = "용인 아파트", 270', 'plate, ey = "강남 1채", 270')
replace_block('    if kind == "chip":  # label after flip', '    d.rounded_rectangle(R(cx - 112, 412, cx + 112, 466)', '''    if kind == "apt":
        d.rounded_rectangle(R(cx + 45, 160, cx + 170, 205), 8 * s, fill=(200, 40, 50), outline=INK, width=3 * s)
        d.text(((cx + 107) * s, 182 * s), "GANGNAM", font=font(20 * s), fill=WHITE, anchor="mm")
''')
# kinds: left = apt (강남), right = five (지방)
s = s.replace('"chip" if side == 0 else "apt"', '"apt" if side == 0 else "five"')
rep('fighter(fr, jx + lsh, CY + bob * (1 - fall), "chip", lf, +1, lp, 1.0, rot=(7 if ll < 0.3 else 0))',
    'fighter(fr, jx + lsh, CY + bob * (1 - fall), "apt", lf, +1, lp, 1.0, rot=(7 if ll < 0.3 else 0))')
rep('paste(fr, sprite("apt", "hurt", -1)', 'paste(fr, sprite("five", "hurt", -1)')
rep('fighter(fr, wx + esh, CY - bob, "apt", ef, -1, ep, 1.0, rot=(-7 if le < 0.3 else 0))', 'fighter(fr, wx + esh, CY - bob, "five", ef, -1, ep, 1.0, rot=(-7 if le < 0.3 else 0))')
# events
replace_block('T_C = [S[1][0]', 'def hp_at', '''T_A2 = [S[1][0] + dur(1) * f for f in (0.4, 0.75)]           # R1 지방 punches -> 강남 (현실 체크)
T_C = [S[2][0] + dur(2) * f for f in (0.3, 0.55, 0.8)]       # R2 강남 combo -> 지방
T_F3 = (S[3][0] + dur(3) * 0.25, S[3][0] + dur(3) * 0.6)      # R3 지방 jab (강남 주춤) / 강남 punch (세금)
T_TAXD = S[3][0] + dur(3) * 0.85                              # 세금 blocks -> 지방
T_KO = S[3][1] + 0.15
T_FOLLOW = S[5][0] + dur(5) * 0.45
T_TAP = S[5][1] + 0.15
T_LV = T_KO
LAND_PUNCH = T_C + [T_F3[1], T_KO]
EXEC_PUNCH = T_A2 + [T_F3[0]]
ALL_HITS = LAND_PUNCH + EXEC_PUNCH + [T_TAXD]

''')
replace_block('def hp_at(t):', 'def last_hit', '''def hp_at(t):
    l, e = 100.0, 100.0   # l = 강남, e = 지방
    for ta in T_A2: l -= 12 * ease_out((t - ta) / 0.3)
    for tc in T_C: e -= 16 * ease_out((t - tc) / 0.25)
    l -= 8 * ease_out((t - T_F3[0]) / 0.3)
    e -= 12 * ease_out((t - T_F3[1]) / 0.3)
    e -= 12 * ease_out((t - T_TAXD) / 0.3)
    e -= 30 * ease_out((t - T_KO) / 0.3)
    return l, max(e, 0)

def ko_fall(t):
    return clamp01((t - T_KO - 0.1) / 0.5)

''')
rep('ts = EXEC_PUNCH + [T_LV] if who == "l" else LAND_PUNCH + [T_LV]', 'ts = EXEC_PUNCH if who == "l" else LAND_PUNCH + [T_TAXD]')
replace_block('CAPS = [', 'def caption', '''CAPS = [
    "같은 10억, 강남 아파트 1채 vs 지방 아파트 5채",
    "R1 현실 체크: 강남구 평균 약 33.6억 → 10억으론 강남 1채도 어려움",
    "R2 10년 성적: 강남구 +103% vs 5대 광역시 +11% · 대구 -2.6%",
    "R3 앞으로: 강남 올해 주춤 · 5채는 취득세 최대 12%·양도세 중과·미분양",
    "K.O.! 강남 1채 승 · 다섯 채는 세금 폭탄 · 핵심은 똘똘한 한 채",
    "1 강남 1채 · 2 지방 5채, 번호+이유 댓글로!",
]

''')
# intro texts
rep('paste(fr, text_img("5억 들고 10년!", 92, glow=(255, 190, 80)), W / 2, 285, pop(lt, 0.0), clamp01(lt / 0.1))',
    'paste(fr, text_img("같은 10억이라면?", 92, glow=(255, 190, 80)), W / 2, 285, pop(lt, 0.0), clamp01(lt / 0.1))')
rep('badge(fr, "반도체 주식 vs 반도체 수혜 아파트", W / 2, 385, 38,', 'badge(fr, "똘똘한 한 채 vs 여러 채", W / 2, 385, 40,')
rep('name, subs, col = (("SK하이닉스", ("반도체 주식", "HBM · AI 메모리"), LDC) if side == 0 else ("용인 아파트", ("반도체 클러스터", "수혜 기대"), EXC))',
    'name, subs, col = (("강남 1채", ("서울 핵심 입지", "똘똘한 한 채"), LDC) if side == 0 else ("지방 5채", ("2억 × 5채", "월세 분산"), EXC))')
rep('paste(fr, text_img("5억", 160, fill=WHITE, stroke=6, stroke_fill=INK, glow=col), cx, 690, pop(lt, 0.3 + side * 0.2), 1)',
    'paste(fr, text_img("10억", 150, fill=WHITE, stroke=6, stroke_fill=INK, glow=col), cx, 690, pop(lt, 0.3 + side * 0.2), 1)')
s = s.replace('fighter(fr, cx, 1180, "chip" if side == 0 else "apt"', 'fighter(fr, cx, 1180, "apt" if side == 0 else "five"')
rep('if k == 1 and t > T_C[2] + 0.5: lf = "happy"\n    if k == 2 and t > T_A2[1] + 0.5: ef = "happy"\n    if k == 3 and t > T_F3[1] + 0.5: lf = ef = "angry"',
    'if k == 1 and t > T_A2[1] + 0.5: ef = "happy"\n    if k == 2 and t > T_C[2] + 0.5: lf = "happy"')
# overlays
replace_block('def overlay(fr, t, k):', '_av = {}', '''def overlay(fr, t, k):
    lt = t - S[k][0]; dk = dur(k)
    if k == 1:
        round_badge(fr, lt, "ROUND 1 · 현실 체크")
        card(fr, 566, "강남구 아파트 평균 약 33.6억 (KB)", LDC, (50, 10, 14), clamp01((lt - 0.2) / 0.15), 46)
        card(fr, 651, "강남 11개구 평균도 약 20.2억 → 10억으론 어려워요", LDC, (50, 10, 14), clamp01((lt - dk * 0.45) / 0.15), 40)
        for i, (ta, tx) in enumerate(zip(T_A2, ["33억!", "10억으론 못 사!"])):
            dmg(fr, t, ta + 0.03, tx, JX + 60, 860, (170, 210, 255), 70, rise=20)
        note(fr, "※ 원본의 '강남 아파트 10억'은 현실과 달라요 · KB 2025.9(강남구)·2026.10(강남 11개구)", clamp01((lt - 0.3) / 0.3))
    elif k == 2:
        round_badge(fr, lt, "ROUND 2 · 10년 성적표")
        card(fr, 566, "강남구 10년 +103% (약 10.8억 → 33.6억)", LDC, (50, 10, 14), clamp01((lt - 0.2) / 0.15), 44)
        card(fr, 651, "5대 광역시 +11.3% · 대구 -2.6% · 전국 +27%", EXC, (10, 25, 60), clamp01((lt - dk * 0.4) / 0.15), 42)
        for i, (tc, tx) in enumerate(zip(T_C, ["2배!", "격차 9배!", "대구 마이너스!"])):
            dmg(fr, t, tc + 0.03, tx, WX - 40, 820 + i * 60, (255, 180, 170), 60, rise=0)
        note(fr, "※ KB 2015년 8월 → 2025년 8월 아파트 매매가격 변동률", clamp01((lt - 0.3) / 0.3))
    elif k == 3:
        a = clamp01(lt / 0.15)
        rrect(fr, (70, 418, 1010, 470), 16, (130, 70, 200) + (int(235 * a),))
        paste(fr, text_img("ROUND 3 · 앞으로는?   ⚠ 예측", 40, fill=WHITE, shadow=False), W / 2, 444, 1, a)
        card(fr, 536, "강남구: 올해 서울 25개구 중 하락 (약 -2%)", LDC, (50, 10, 14), clamp01((lt - 0.15) / 0.15), 42)
        card(fr, 621, "5채: 취득세 최대 12% (다주택 중과)", EXC, (10, 25, 60), clamp01((lt - dk * 0.35) / 0.15), 44)
        card(fr, 706, "팔 때 양도세 +30%p 중과 (2026.5.10부터 부활)", EXC, (10, 25, 60), clamp01((lt - dk * 0.55) / 0.15), 42)
        card(fr, 791, "지방: 준공 후 미분양 2.8만 호 대부분 지방", EXC, (10, 25, 60), clamp01((lt - dk * 0.75) / 0.15), 42)
        dmg(fr, t, T_F3[0] + 0.03, "강남 주춤!", JX + 60, 900, (170, 210, 255), 62, rise=10)
        note(fr, "※ 취득세 중과는 조정지역·주택 수에 따라 8~12% · 종부세도 다주택 합산 · 예측은 예측일 뿐", clamp01((lt - 0.3) / 0.3))
    elif k == 4:
        a = clamp01(lt / 0.2)
        ko_s = pop(lt, 0.0, 0.3) * (1 + 0.05 * math.sin(lt * 14))
        paste(fr, text_img("K.O.!", 260, fill=WHITE, stroke=12, stroke_fill=RED, glow=(255, 40, 40)), W / 2, 560, ko_s, a, rot=-6)
        badge(fr, "승자: 강남 1채", W / 2, 745, 52, (160, 20, 30), WHITE, clamp01((lt - 0.3) / 0.2))
        badge(fr, "다섯 채는 세금 폭탄 · 핵심은 똘똘한 한 채", W / 2, 840, 38, (40, 40, 50), (255, 220, 120), clamp01((lt - dk * 0.45) / 0.2))
        note(fr, "※ 단, 10억이면 강남 대신 '서울 핵심지 1채'가 현실적 · 투자 권유 아님", clamp01((lt - 0.3) / 0.3))
''' + s[s.index('    elif k == 5:\n        paste(fr, text_img("당신의 선택은?"'):s.index('_av = {}')])
rep('paste(fr, emoji("💾" if i == 0 else "🏙️", 96)', 'paste(fr, emoji("🏙️" if i == 0 else "🏘️", 96)')
# whistle hits / audio: add tax blocks
rep('''    for te in LAND_PUNCH: impact(fr, t, te, WX - 150, CY - 20)
    for te in EXEC_PUNCH: impact(fr, t, te, JX + 150, CY - 20)''', '''    for te in LAND_PUNCH: impact(fr, t, te, WX - 150, CY - 20)
    for te in EXEC_PUNCH: impact(fr, t, te, JX + 150, CY - 20)
    impact(fr, t, T_TAXD, wx, CY - 160, (255, 90, 60))
    drop_blocks(fr, t, T_TAXD, wx, CY - 170, "세금", (200, 40, 50))''')
rep('add(sfx, ching, S[1][0] + dur(1) * 0.4, 0.35)', 'add(sfx, ching, S[2][0] + dur(2) * 0.3, 0.35); add(sfx, whistle, T_TAXD - 0.55, 0.4)')
rep('"부동산 링  EP.16"', '"부동산 링  EP.17"')
rep('((0, av, "SK하이닉스", LDC), (1, sv, "용인 아파트", EXC))', '((0, av, "강남 1채", LDC), (1, sv, "지방 5채", EXC))')
s = s.replace('mix28.wav', 'mix29.wav').replace('reel28.mp4', 'reel29.mp4').replace('p28_{s}', 'p29_{s}')
for bad in ('하이닉스', '"chip"', '용인'):
    assert bad not in s, (bad, [l for l in s.split('\n') if bad in l][:3])
open('render29.py', 'w').write(s)
