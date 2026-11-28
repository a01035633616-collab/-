s = open('render25.py').read()
def replace_block(start, end, new):
    global s
    a = s.index(start); b = s.index(end, a)
    s = s[:a] + new + s[b:]
def rep(a, b):
    global s
    assert a in s, a[:80]; s = s.replace(a, b)

rep('f"{D}/g15/n{i}.wav"', 'f"{D}/g16/n{i}.wav"')
rep('NL = 6', 'NL = 5')
rep('REF_FILES = {1: ("fight", "레디, 파이트!"), 4: ("judge", "판정!")}', 'REF_FILES = {1: ("fight", "레디, 파이트!"), 3: ("ko2", "원! 투! 쓰리! K.O.!")}')
rep('LDC = (235, 80, 70)      # 부동산 투자 (red)', 'LDC = (235, 70, 80)      # SK하이닉스 (red)')
rep('EXC = (80, 150, 255)     # 개인사업 창업 (blue)', 'EXC = (80, 150, 255)     # 용인 아파트 (blue)')
# chip sprite replaces shop
replace_block('    else:               # storefront (창업)', '    face_col = INK', '''    else:               # memory chip
        for k in range(6):
            y = 170 + k * 55
            d.rectangle(R(cx - 200, y, cx - 165, y + 18), fill=(230, 190, 80), outline=INK, width=3 * s)
            d.rectangle(R(cx + 165, y, cx + 200, y + 18), fill=(230, 190, 80), outline=INK, width=3 * s)
        for k in range(5):
            x = cx - 120 + k * 60
            d.rectangle(R(x - 9, 95, x + 9, 130), fill=(230, 190, 80), outline=INK, width=3 * s)
        bm = Image.new("L", (Wc, Hc), 0)
        ImageDraw.Draw(bm).rounded_rectangle(R(cx - 170, 125, cx + 170, 500), 26 * s, fill=255)
        im.alpha_composite(shaded_fill(bm, (70, 75, 95), (25, 28, 40)))
        d = ImageDraw.Draw(im)
        d.rounded_rectangle(R(cx - 170, 125, cx + 170, 500), 26 * s, outline=INK, width=8 * s)
        d.rounded_rectangle(R(cx - 150, 145, cx + 150, 480), 18 * s, outline=(90, 200, 255), width=3 * s)
        d.ellipse(R(cx - 140, 150, cx - 118, 172), fill=(120, 130, 150))
        plate, ey = "SK하이닉스", 300
''')
rep('plate, ey = "부동산 투자", 270', 'plate, ey = "용인 아파트", 270')
rep('''    if kind == "shop":  # sign text after flip so it reads correctly
        d.text((cx * s, 121 * s), "새로 오픈", font=font(38 * s), fill=(255, 215, 120), anchor="mm")''', '''    if kind == "chip":  # label after flip
        d.text((cx * s, 190 * s), "HBM", font=font(40 * s), fill=(120, 220, 255), anchor="mm")
    else:
        d.rounded_rectangle(R(cx + 30, 160, cx + 175, 205), 8 * s, fill=(40, 90, 200), outline=INK, width=3 * s)
        d.text(((cx + 102) * s, 182 * s), "반도체 클러스터", font=font(18 * s), fill=WHITE, anchor="mm")''')
s = s.replace('face_col = INK\n', 'face_col = WHITE if kind == "chip" else INK\n', 1)
# events
replace_block('T_C = [S[1][0]', 'def last_hit', '''T_C = [S[1][0] + dur(1) * f for f in (0.35, 0.55, 0.75)]    # 하이닉스 combo -> 용인
T_A2 = [S[2][0] + dur(2) * f for f in (0.3, 0.75)]            # 용인 반격 -> 하이닉스
T_KO = S[2][1] + 0.15                                         # final blow
T_FOLLOW = S[4][0] + dur(4) * 0.45
T_TAP = S[4][1] + 0.15
T_LV = T_KO
LAND_PUNCH = T_C + [T_KO]        # 하이닉스 punches (left)
EXEC_PUNCH = T_A2                # 용인 punches (right)
ALL_HITS = LAND_PUNCH + EXEC_PUNCH

def hp_at(t):
    l, e = 100.0, 100.0   # l = 하이닉스, e = 용인
    for tc in T_C: e -= 22 * ease_out((t - tc) / 0.25)
    l -= 14 * ease_out((t - T_A2[0]) / 0.3)
    l -= 16 * ease_out((t - T_A2[1]) / 0.3)
    e -= 34 * ease_out((t - T_KO) / 0.3)
    return l, max(e, 0)

def ko_fall(t):
    return clamp01((t - T_KO - 0.1) / 0.5)

''')
replace_block('CAPS = [', 'def caption', '''CAPS = [
    "5억 들고 10년, SK하이닉스 vs 용인 반도체 아파트",
    "R1 10년 성적: 하이닉스 4만원대 → 111만 원, 약 25배",
    "R2 용인의 반격: 올해 수지·기흥 +18% · 하이닉스 고점 대비 반토막",
    "K.O.! 지난 10년은 하이닉스 압승 · 단, 반토막을 견딜 때만",
    "1 SK하이닉스 · 2 용인 아파트, 번호+이유 댓글로!",
]

''')
# intro texts
replace_block('def intro(fr, t):', 'def fighters(fr, t, k):', '''def intro(fr, t):
    lt = t - S[0][0]
    e = ease_out(lt / 0.35)
    paste(fr, text_img("5억 들고 10년!", 92, glow=(255, 190, 80)), W / 2, 285, pop(lt, 0.0), clamp01(lt / 0.1))
    if lt > 0.4:
        badge(fr, "반도체 주식 vs 반도체 수혜 아파트", W / 2, 385, 38, (160, 20, 30), WHITE, clamp01((lt - 0.4) / 0.15))
    for side in (0, 1):
        off = (1 - e) * (-W if side == 0 else W)
        if side == 0:
            poly = [(0 + off, 430), (W / 2 + 90 + off, 430), (W / 2 - 90 + off, 1390), (0 + off, 1390)]
            c0, c1, edge = (130, 30, 40), (40, 8, 12), LDC
        else:
            poly = [(W / 2 + 90 + off, 430), (W + off, 430), (W + off, 1390), (W / 2 - 90 + off, 1390)]
            c0, c1, edge = (25, 60, 130), (8, 18, 45), EXC
        m = Image.new("L", (W, H), 0); ImageDraw.Draw(m).polygon(poly, fill=235)
        g = vgrad(W, H, c0, c1).convert("RGBA"); g.putalpha(m); fr.alpha_composite(g)
        lay = Image.new("RGBA", (W, H), (0, 0, 0, 0))
        ImageDraw.Draw(lay).line(poly + [poly[0]], fill=edge + (255,), width=6); fr.alpha_composite(lay)
        cx = (285 if side == 0 else 795) + off
        name, subs, col = (("SK하이닉스", ("반도체 주식", "HBM · AI 메모리"), LDC) if side == 0 else ("용인 아파트", ("반도체 클러스터", "수혜 기대"), EXC))
        paste(fr, text_img(name, 76, fill=WHITE, stroke=5, stroke_fill=INK), cx, 530, 1, 1)
        paste(fr, text_img("5억", 160, fill=WHITE, stroke=6, stroke_fill=INK, glow=col), cx, 690, pop(lt, 0.3 + side * 0.2), 1)
        paste(fr, text_img(subs[0], 44, fill=(235, 235, 235)), cx, 830, 1, clamp01((lt - 0.6) / 0.2))
        paste(fr, text_img(subs[1], 44, fill=(235, 235, 235)), cx, 888, 1, clamp01((lt - 0.7) / 0.2))
        if lt > 0.8:
            fighter(fr, cx, 1180, "chip" if side == 0 else "apt", "angry", 1 if side == 0 else -1, 0, 0.45 * pop(lt, 0.8 + side * 0.1))
    tq = dur(0) * 0.55
    if 0.4 < lt < tq + 0.15:
        va = 1 - clamp01((lt - tq) / 0.15)
        star_burst(fr, W / 2, 1010, 110 * va, RED, 1, n=10, rot=lt * 2, outline=WHITE)
        paste(fr, text_img("VS", 110, fill=WHITE, stroke=6, stroke_fill=INK), W / 2, 1005, pop(lt, 0.4) * va, 1)
    if lt > tq:
        paste(fr, text_img("승자는?", 160, fill=WHITE, stroke=10, stroke_fill=RED, glow=(255, 40, 40)), W / 2, 1030,
              pop(lt, tq) * (1 + 0.04 * math.sin(lt * 12)), 1, rot=-4)

''')
replace_block('def fighters(fr, t, k):', 'def round_badge', '''def fighters(fr, t, k):
    bob = 12 * math.sin(t * 7)
    jx, wx = JX, WX
    if k == 1 and t < S[1][0] + 0.4:
        e = ease_back((t - BND[1]) / 0.4)
        jx = -300 + (JX + 300) * e; wx = W + 300 - (W + 300 - WX) * e
    lp = max(punch_curve(t, x) for x in LAND_PUNCH)
    ep = max(punch_curve(t, x) for x in EXEC_PUNCH)
    ll, le = last_hit(t, "l"), last_hit(t, "e")
    lf = "hurt" if ll < 0.6 else "angry"
    ef = "hurt" if le < 0.8 else "angry"
    if k == 1 and t > T_C[2] + 0.5: lf = "happy"
    if k == 2 and t > T_A2[1] + 0.5: ef = "happy"
    fall = ko_fall(t)
    if fall > 0: ef = "hurt"; lf = "happy"
    lsh = (random.uniform(-14, 14) if ll < 0.25 else 0) - 40 * max(0, 1 - ll / 0.3)
    esh = (random.uniform(-14, 14) if le < 0.25 else 0) + 40 * max(0, 1 - le / 0.3)
    fighter(fr, jx + lsh, CY + bob * (1 - fall), "chip", lf, +1, lp, 1.0, rot=(7 if ll < 0.3 else 0))
    if fall > 0:
        paste(fr, floor_shadow(), wx, CY + 300, 1.3, 0.9)
        paste(fr, sprite("apt", "hurt", -1), wx - 20 * fall, CY + 190 * fall, 0.95, 1, rot=-82 * ease_out(fall))
    else:
        fighter(fr, wx + esh, CY - bob, "apt", ef, -1, ep, 1.0, rot=(-7 if le < 0.3 else 0))
    for te in LAND_PUNCH: impact(fr, t, te, WX - 150, CY - 20)
    for te in EXEC_PUNCH: impact(fr, t, te, JX + 150, CY - 20)

''')
replace_block('def overlay(fr, t, k):', '_av = {}', '''def overlay(fr, t, k):
    lt = t - S[k][0]; dk = dur(k)
    if k == 1:
        round_badge(fr, lt, "ROUND 1 · 10년 성적표")
        card(fr, 566, "SK하이닉스  약 4.5만 원(2016말) → 111만 원 · 약 25배", LDC, (50, 10, 14), clamp01((lt - 0.2) / 0.15), 40)
        card(fr, 651, "5억 → 약 120억 (세전, 배당 제외)", LDC, (50, 10, 14), clamp01((lt - dk * 0.4) / 0.15), 46)
        card(fr, 736, "용인 아파트  10년 몇 배 수준 (25배는 불가능)", EXC, (10, 25, 60), clamp01((lt - dk * 0.7) / 0.15), 42)
        for i, (tc, tx) in enumerate(zip(T_C, ["25배!", "HBM 대박!", "120억!"])):
            dmg(fr, t, tc + 0.03, tx, WX - 40, 840 + i * 60, (255, 180, 170), 62, rise=0)
        note(fr, "※ 원본의 '하이닉스 연 17.8%'는 크게 과소평가 · 실제 10년 연 약 38% (주가 기준)", clamp01((lt - 0.3) / 0.3))
    elif k == 2:
        round_badge(fr, lt, "ROUND 2 · 용인의 반격")
        card(fr, 566, "올해 용인 수지 +18.0% · 기흥 +17.6% (처인은 아직 잠잠)", EXC, (10, 25, 60), clamp01((lt - 0.2) / 0.15), 38)
        card(fr, 651, "하이닉스 올해 고점 260만 원대 → 111만 원 (-55%↑)", LDC, (50, 10, 14), clamp01((lt - dk * 0.45) / 0.15), 40)
        for i, (ta, tx) in enumerate(zip(T_A2, ["+18%!", "반토막!"])):
            dmg(fr, t, ta + 0.03, tx, JX + 60, 860, (170, 210, 255), 76, rise=20)
        note(fr, "※ 한국부동산원 주간 누적(11월 넷째 주) · 하이닉스 2026.11.27 종가 111만 원", clamp01((lt - 0.3) / 0.3))
    elif k == 3:
        a = clamp01(lt / 0.2)
        ko_s = pop(lt, 0.0, 0.3) * (1 + 0.05 * math.sin(lt * 14))
        paste(fr, text_img("K.O.!", 260, fill=WHITE, stroke=12, stroke_fill=RED, glow=(255, 40, 40)), W / 2, 560, ko_s, a, rot=-6)
        badge(fr, "승자: SK하이닉스 (지난 10년)", W / 2, 760, 50, (160, 20, 30), WHITE, clamp01((lt - 0.5) / 0.2))
        badge(fr, "단, 반토막을 견딜 수 있을 때만!", W / 2, 860, 42, (40, 40, 50), (255, 220, 120), clamp01((lt - dk * 0.5) / 0.2))
        note(fr, "※ 과거 수익률은 미래를 보장하지 않아요 · 개별 종목은 분산 ETF보다 위험 · 투자 권유 아님", clamp01((lt - 0.3) / 0.3))
    elif k == 4:
        paste(fr, text_img("당신의 선택은?", 130, glow=(255, 190, 80)), W / 2, 500, pop(lt, 0), 1)
        for i, (num, x, col) in enumerate((("1", JX, LDC), ("2", WX, EXC))):
            t0 = 0.3 + i * 0.2
            if lt > t0:
                star_burst(fr, x, 680, 100, col, 1, n=10, rot=lt * 1.5 * (1 if i else -1))
                paste(fr, text_img(num, 130, fill=WHITE, stroke=7, stroke_fill=INK), x, 675, pop(lt, t0), 1)
                paste(fr, emoji("💾" if i == 0 else "🏙️", 96), x + 120, 620, pop(lt, t0 + 0.15), 1)
        if lt > 0.7:
            badge(fr, "번호 + 이유 댓글로!", W / 2, 820, 58, (160, 20, 30), WHITE, 1)

''')
# referee poses
replace_block('def ref_pose(t, k):', 'def ref_bubble(fr, t, k):', '''def ref_pose(t, k):
    if k in REF and REF[k][0] - 0.1 <= t < REF[k][0] + REF[k][1] + 0.2:
        return "call"
    if k == 2 and S[k][0] - 0.1 <= t < S[k][0] + 0.55:
        return "whistle"
    if k == 3:
        return "hands_up"
    if k == 4:
        return "cheer"
    return "idle"

''')
rep('if k in (2, 3) and S[k][0] - 0.05 <= t < S[k][0] + 0.55:', 'if k == 2 and S[k][0] - 0.05 <= t < S[k][0] + 0.55:')
rep('speech(fr, txt, 540, 1075, a, 64 if k == 1 else 78)', 'speech(fr, txt, 540, 1075, a, 64 if k == 1 else 56)')
# HUD hide during KO? keep. names
rep('"부동산 링  EP.15"', '"부동산 링  EP.16"')
rep('((0, av, "부동산 투자", LDC), (1, sv, "개인사업 창업", EXC))', '((0, av, "SK하이닉스", LDC), (1, sv, "용인 아파트", EXC))')
# audio: rebuild sfx event lines
a = s.index('    add(sfx, bell, S[0][0] + 0.05, 0.3)'); b = s.index('    tw_ = np.arange(int(0.45 * SR)) / SR')
s = s[:a] + '''    add(sfx, bell, S[0][0] + 0.05, 0.3)
    add(sfx, punch, S[0][0] + 0.45, 0.6)
    add(sfx, boing, S[0][0] + dur(0) * 0.55, 0.4)
    add(sfx, ching, S[1][0] + dur(1) * 0.4, 0.35)
    for te in ALL_HITS: add(sfx, punch, te, 0.9)
    add(sfx, punch, T_KO, 0.6); add(sfx, crowd, T_KO + 0.1, 0.45); add(sfx, crowd, S[3][1], 0.4)
    add(sfx, bell, S[3][0] - 0.1, 0.5); add(sfx, bell, S[3][0] + 0.25, 0.45); add(sfx, bell, S[3][0] + 0.6, 0.4)
    for k in range(1, NL): add(sfx, wh, BND[k] - 0.12, 0.3)
    add(sfx, wh, T_FOLLOW - 0.1, 0.35)
''' + s[b:]
rep('    for k_ in (2, 3): add(sfx, whistle_ref, S[k_][0] - 0.05, 0.25)', '    add(sfx, whistle_ref, S[2][0] - 0.05, 0.25)')
s = s.replace('"shop"', '"chip"')
rep("rrect(fr, (bx0 + 4, 264, bx1 - 4, 274), 5, (255, 255, 255, int(90 * a)))", "if fw > 12: rrect(fr, (bx0 + 4, 264, bx1 - 4, 274), 5, (255, 255, 255, int(90 * a)))")
s = s.replace('mix25.wav', 'mix26.wav').replace('reel25.mp4', 'reel26.mp4').replace('p25_{s}', 'p26_{s}')
for bad in ('T_LV - 0.55', '창업', 'S[5]'):
    assert bad not in s, (bad, [l for l in s.split('\n') if bad in l][:3])
open('render26.py', 'w').write(s)
