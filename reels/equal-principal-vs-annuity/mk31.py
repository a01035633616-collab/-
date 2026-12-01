s = open('render30.py').read()
def replace_block(start, end, new):
    global s
    a = s.index(start); b = s.index(end, a)
    s = s[:a] + new + s[b:]
def rep(a, b):
    global s
    assert a in s, a[:80]; s = s.replace(a, b)

rep('f"{D}/g20/n{i}.wav"', 'f"{D}/g21/n{i}.wav"')
rep('LDC = (240, 175, 60)     # 집주인 (gold)', 'LDC = (235, 75, 75)      # 원금균등 (red)')
rep('EXC = (110, 190, 255)    # 월세족 (sky)', 'EXC = (80, 150, 255)     # 원리금균등 (blue)')
replace_block('def sprite(kind, face, facing):', 'def fighter(', '''def sprite(kind, face, facing):
    key = (kind, face, facing)
    if key in _char: return _char[key]
    s = SS
    Wc, Hc = 520 * s, 640 * s
    im = Image.new("RGBA", (Wc, Hc), (0, 0, 0, 0)); d = ImageDraw.Draw(im)
    cx = 260
    def R(*v): return tuple(int(x * s) for x in v)
    for lx in (-60, 60):
        d.rounded_rectangle(R(cx + lx - 22, 505, cx + lx + 22, 575), 10 * s, fill=(34, 30, 40))
        d.ellipse(R(cx + lx - 46, 552, cx + lx + 42, 592), fill=(25, 22, 30), outline=INK, width=4 * s)
    col = (235, 75, 75) if kind == "ep" else (80, 150, 255)
    bm = Image.new("L", (Wc, Hc), 0)
    ImageDraw.Draw(bm).rounded_rectangle(R(cx - 165, 70, cx + 165, 525), 30 * s, fill=255)
    im.alpha_composite(shaded_fill(bm, (255, 255, 255), (215, 220, 232)))
    d = ImageDraw.Draw(im)
    d.rounded_rectangle(R(cx - 165, 70, cx + 165, 525), 30 * s, outline=INK, width=8 * s)
    d.rounded_rectangle(R(cx - 165, 70, cx + 165, 120), 30 * s, fill=col)
    d.rectangle(R(cx - 165, 100, cx + 165, 120), fill=col)
    for rx in (-100, 100):
        d.rounded_rectangle(R(cx + rx - 9, 50, cx + rx + 9, 95), 6 * s, fill=(90, 90, 100), outline=INK, width=3 * s)
    hs = [150, 128, 106, 84, 62] if kind == "ep" else [100, 100, 100, 100, 100]
    for i, h in enumerate(hs):
        x0 = cx - 135 + i * 56
        d.rectangle(R(x0, 245 - h, x0 + 40, 245), fill=col, outline=INK, width=3 * s)
    d.line(R(cx - 145, 247, cx + 145, 247), fill=INK, width=4 * s)
    plate, ey = ("원금균등" if kind == "ep" else "원리금균등"), 320
    if face == "hurt":
        for ex in (-52, 52):
            for sg in (1, -1):
                d.line(R(cx + ex - 20, ey - 20 * sg, cx + ex + 20, ey + 20 * sg), fill=INK, width=10 * s)
        d.ellipse(R(cx - 20, ey + 34, cx + 20, ey + 70), fill=(140, 20, 30), outline=INK, width=5 * s)
    elif face == "happy":
        for ex in (-52, 52):
            d.arc(R(cx + ex - 26, ey - 18, cx + ex + 26, ey + 28), 200, 340, fill=INK, width=10 * s)
        d.chord(R(cx - 44, ey + 24, cx + 44, ey + 78), 0, 180, fill=(140, 20, 30), outline=INK, width=5 * s)
    else:
        for ex in (-52, 52):
            d.ellipse(R(cx + ex - 24, ey - 20, cx + ex + 24, ey + 26), fill=WHITE, outline=INK, width=5 * s)
            px = cx + ex + 7
            d.ellipse(R(px - 11, ey - 2, px + 11, ey + 20), fill=INK)
            sg = 1 if ex < 0 else -1
            d.line(R(cx + ex - 30, ey - 36 - 11 * sg, cx + ex + 30, ey - 36 + 11 * sg), fill=INK, width=11 * s)
        d.arc(R(cx - 36, ey + 24, cx + 36, ey + 68), 20, 160, fill=INK, width=8 * s)
    for ex in (-100, 100):
        d.ellipse(R(cx + ex - 16, ey + 38, cx + ex + 16, ey + 56), fill=(255, 130, 130, 140))
    if facing < 0: im = im.transpose(Image.FLIP_LEFT_RIGHT)
    d = ImageDraw.Draw(im)
    d.rounded_rectangle(R(cx - 120, 422, cx + 120, 476), 14 * s, fill=(255, 255, 255, 240), outline=INK, width=4 * s)
    d.text((cx * s, 449 * s), plate, font=font(38 * s), fill=INK, anchor="mm")
    im = im.resize((520, 640), Image.LANCZOS)
    _char[key] = im
    return im

''')
s = s.replace('"buy"', '"ep"').replace('"rent"', '"an"')
replace_block('T_P1 = [S[1][0]', 'def hp_at', '''T_P1 = [S[1][0] + dur(1) * f for f in (0.35, 0.6, 0.85)]    # R1 원금균등 combo
T_C = [S[2][0] + dur(2) * f for f in (0.4, 0.8)]             # R2 원리금균등 반격
T_F3 = (S[3][0] + dur(3) * 0.45, S[3][0] + dur(3) * 0.85)    # R3: 원리금 jab, 원금 punch
T_KO = 9999
T_FOLLOW = S[5][0] + dur(5) * 0.45
T_TAP = S[5][1] + 0.15
T_LV = S[3][1]
LAND_PUNCH = T_P1 + [T_F3[1]]
EXEC_PUNCH = T_C + [T_F3[0]]
ALL_HITS = LAND_PUNCH + EXEC_PUNCH

''')
replace_block('def hp_at(t):', 'def ko_fall', '''def hp_at(t):
    l, e = 100.0, 100.0   # l = 원금균등, e = 원리금균등
    for tp in T_P1: e -= 13 * ease_out((t - tp) / 0.25)
    for tc in T_C: l -= 15 * ease_out((t - tc) / 0.3)
    l -= 10 * ease_out((t - T_F3[0]) / 0.3)
    e -= 14 * ease_out((t - T_F3[1]) / 0.3)
    return l, max(e, 0)

''')
replace_block('CAPS = [', 'def caption', '''CAPS = [
    "대출 3억 · 연 4% · 30년, 원금균등 vs 원리금균등",
    "R1 총이자: 1억 8,050만 vs 2억 1,561만 → 3,511만 원 차이",
    "R2 원리금균등의 반격: 첫 달 40만 원 적게 · 처음 12년은 매달 덜 내요",
    "R3 숨은 진실: 아낀 돈을 4% 넘게 굴리면 무승부 · 금리 높을수록 원금균등 유리",
    "판정승 원금균등 · 초반 부담이 버거우면 원리금균등",
    "1 원금균등 · 2 원리금균등, 번호+이유 댓글로!",
]

''')
rep('paste(fr, text_img("똑같이 10억, 10년 뒤?", 88, glow=(255, 190, 80)), W / 2, 285, pop(lt, 0.0), clamp01(lt / 0.1))',
    'paste(fr, text_img("같은 3억 대출인데?", 90, glow=(255, 190, 80)), W / 2, 285, pop(lt, 0.0), clamp01(lt / 0.1))')
rep('badge(fr, "누가 더 부자?", W / 2, 385, 42,', 'badge(fr, "금리 4% · 30년", W / 2, 385, 42,')
rep('name, subs, col = (("집주인", ("10억 아파트 매수", "주거비 0원"), LDC) if side == 0 else ("월세족", ("10억 전액 투자", "월세 살기"), EXC))',
    'name, subs, col = (("원금균등", ("원금을 매달 똑같이", "첫 달 183만 → 84만"), LDC) if side == 0 else ("원리금균등", ("원금+이자 매달 똑같이", "매달 143만"), EXC))')
rep('paste(fr, text_img("10억", 150, fill=WHITE, stroke=6, stroke_fill=INK, glow=col), cx, 690, pop(lt, 0.3 + side * 0.2), 1)',
    'paste(fr, text_img("3억", 160, fill=WHITE, stroke=6, stroke_fill=INK, glow=col), cx, 690, pop(lt, 0.3 + side * 0.2), 1)')
rep('paste(fr, text_img("승자는?", 160,', 'paste(fr, text_img("이자 차이?", 150,')
rep('if k == 1 and t > T_P1[1] + 0.5: lf = "happy"\n    if k == 2 and t > T_C[2] + 0.5: ef = "happy"',
    'if k == 1 and t > T_P1[2] + 0.5: lf = "happy"\n    if k == 2 and t > T_C[1] + 0.5: ef = "happy"')
replace_block('def overlay(fr, t, k):', '    elif k == 5:\n        paste(fr, text_img("당신의 선택은?"', '''def overlay(fr, t, k):
    lt = t - S[k][0]; dk = dur(k)
    if k == 1:
        round_badge(fr, lt, "ROUND 1 · 총이자")
        card(fr, 566, "원금균등 총이자 약 1억 8,050만 원", LDC, (50, 12, 12), clamp01((lt - 0.2) / 0.15), 46)
        card(fr, 651, "원리금균등 총이자 약 2억 1,561만 원", EXC, (10, 25, 60), clamp01((lt - dk * 0.35) / 0.15), 46)
        for i, (tp, tx) in enumerate(zip(T_P1, ["이자 절약!", "원금 빨리!", "3,511만!"])):
            dmg(fr, t, tp + 0.03, tx, WX - 40, 760 + i * 90, (255, 190, 180), 60, rise=0)
        note(fr, "※ 원본 계산 검산 완료: 첫 달 183만/143만 · 마지막 달 84만/143만 모두 정확", clamp01((lt - 0.3) / 0.3))
    elif k == 2:
        round_badge(fr, lt, "ROUND 2 · 원리금균등의 반격")
        card(fr, 566, "첫 달 143만 vs 183만 → 매달 약 40만 원 덜 내요", EXC, (10, 25, 60), clamp01((lt - 0.2) / 0.15), 42)
        card(fr, 651, "처음 약 12년 동안은 원리금균등이 덜 내요", EXC, (10, 25, 60), clamp01((lt - dk * 0.45) / 0.15), 44)
        for i, (tc, tx) in enumerate(zip(T_C, ["월 40만 적게!", "12년 여유!"])):
            dmg(fr, t, tc + 0.03, tx, JX + 60, 860, (170, 210, 255), 70, rise=20)
        note(fr, "※ 13년차부터는 원금균등 월 상환액이 143만 원 아래로 내려가요", clamp01((lt - 0.3) / 0.3))
    elif k == 3:
        a = clamp01(lt / 0.15)
        rrect(fr, (70, 418, 1010, 470), 16, (130, 70, 200) + (int(235 * a),))
        paste(fr, text_img("ROUND 3 · 숨은 진실", 42, fill=WHITE, shadow=False), W / 2, 444, 1, a)
        card(fr, 536, "아낀 돈을 연 4%로 굴리면 → 30년 뒤 완전 무승부", (200, 170, 60), (40, 30, 8), clamp01((lt - 0.15) / 0.15), 40)
        card(fr, 621, "예금 2%면 원금균등이 약 2,358만 원 이득", LDC, (50, 12, 12), clamp01((lt - dk * 0.3) / 0.15), 42)
        card(fr, 706, "연 6%로 굴리면 원리금균등이 약 4,483만 원 이득", EXC, (10, 25, 60), clamp01((lt - dk * 0.5) / 0.15), 40)
        card(fr, 791, "지금 주담대 4.88% → 금리 높을수록 원금균등 유리", LDC, (50, 12, 12), clamp01((lt - dk * 0.7) / 0.15), 40)
        dmg(fr, t, T_F3[0] + 0.03, "굴리면 무승부!", WX - 40, 900, (170, 210, 255), 58, rise=10)
        note(fr, "※ 차액(첫 달 약 40만 원)을 매달 같은 이율로 굴린다고 가정 · 한국은행 2026년 9월 신규취급 금리", clamp01((lt - 0.3) / 0.3))
    elif k == 4:
        a = clamp01(lt / 0.2)
        paste(fr, text_img("판정승!", 210, fill=WHITE, stroke=12, stroke_fill=(200, 40, 40), glow=(255, 80, 60)), W / 2, 560, pop(lt, 0.0, 0.3), a, rot=-5)
        badge(fr, "승자: 원금균등", W / 2, 745, 54, (160, 20, 30), WHITE, clamp01((lt - 0.3) / 0.2))
        badge(fr, "초반 월 40만 원이 버거우면 → 원리금균등", W / 2, 840, 38, (20, 50, 120), WHITE, clamp01((lt - dk * 0.4) / 0.2))
        note(fr, "※ 둘 다 중도상환하면 이자는 줄어요 (보통 3년 내 중도상환수수료) · 투자 권유 아님", clamp01((lt - 0.3) / 0.3))
''')
rep('paste(fr, emoji("🏠" if i == 0 else "💵", 96)', 'paste(fr, emoji("📉" if i == 0 else "📊", 96)')
rep('"부동산 링  EP.18"', '"부동산 링  EP.19"')
rep('((0, av, "집주인", LDC), (1, sv, "월세족", EXC))', '((0, av, "원금균등", LDC), (1, sv, "원리금균등", EXC))')
s = s.replace('mix30.wav', 'mix31.wav').replace('reel30.mp4', 'reel31.mp4').replace('p30_{s}', 'p31_{s}')
for bad in ('집주인', '월세족'):
    assert bad not in s, (bad, [l for l in s.split('\n') if bad in l][:3])
open('render31.py', 'w').write(s)
