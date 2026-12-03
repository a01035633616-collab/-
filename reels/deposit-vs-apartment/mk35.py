s = open('render34.py').read()
def replace_block(start, end, new):
    global s
    a = s.index(start); b = s.index(end, a)
    s = s[:a] + new + s[b:]
def rep(a, b):
    global s
    assert a in s, a[:80]; s = s.replace(a, b)

rep('f"{D}/g24/n{i}.wav"', 'f"{D}/g25/n{i}.wav"')
rep('LDC = (110, 190, 255)    # 강남 전세 (sky)', 'LDC = (235, 80, 80)      # 예금 (red)')
rep('EXC = (240, 175, 60)     # 경기 자가 (gold)', 'EXC = (90, 160, 255)     # 아파트 (blue)')
rep('plate, ey = "경기 자가", 285', 'plate, ey = "아파트", 285'); rep('plate, ey = "강남 전세", 285', 'plate, ey = "예금", 285')
# replace rent sprite branch body with a safe (예금)
a = s.index('def sprite(kind, face, facing):')
sp_end = s.index('def fighter(', a)
spr = s[a:sp_end]
safe = '''def sprite(kind, face, facing):
    if kind == "rent":
        return safe_sprite(face, facing)
    return house_sprite(kind, face, facing)

def safe_sprite(face, facing):
    key = ("safe", face, facing)
    if key in _char: return _char[key]
    s = SS
    Wc, Hc = 520 * s, 640 * s
    im = Image.new("RGBA", (Wc, Hc), (0, 0, 0, 0)); d = ImageDraw.Draw(im)
    cx = 260
    def R(*v): return tuple(int(x * s) for x in v)
    for lx in (-60, 60):
        d.rounded_rectangle(R(cx + lx - 22, 505, cx + lx + 22, 575), 10 * s, fill=(34, 30, 40))
        d.ellipse(R(cx + lx - 46, 552, cx + lx + 42, 592), fill=(25, 22, 30), outline=INK, width=4 * s)
    bm = Image.new("L", (Wc, Hc), 0)
    ImageDraw.Draw(bm).rounded_rectangle(R(cx - 170, 90, cx + 170, 525), 30 * s, fill=255)
    im.alpha_composite(shaded_fill(bm, (200, 205, 215), (120, 125, 140)))
    d = ImageDraw.Draw(im)
    d.rounded_rectangle(R(cx - 170, 90, cx + 170, 525), 30 * s, outline=INK, width=8 * s)
    d.rounded_rectangle(R(cx - 145, 115, cx + 145, 500), 20 * s, outline=(80, 85, 100), width=4 * s)
    # dial
    d.ellipse(R(cx - 50, 130, cx + 50, 230), fill=(230, 232, 240), outline=INK, width=6 * s)
    for a_ in range(0, 360, 30):
        x1 = cx + 40 * math.cos(math.radians(a_)); y1 = 180 + 40 * math.sin(math.radians(a_))
        d.line(R(x1, y1, cx + 32 * math.cos(math.radians(a_)), 180 + 32 * math.sin(math.radians(a_))), fill=INK, width=2 * s)
    d.ellipse(R(cx - 14, 166, cx + 14, 194), fill=(200, 160, 50), outline=INK, width=3 * s)
    d.rectangle(R(cx + 130, 250, cx + 150, 330), fill=(170, 175, 185), outline=INK, width=3 * s)
    ey = 300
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
    if facing < 0: im = im.transpose(Image.FLIP_LEFT_RIGHT)
    d = ImageDraw.Draw(im)
    d.rounded_rectangle(R(cx - 110, 422, cx + 110, 476), 14 * s, fill=(255, 255, 255, 240), outline=INK, width=4 * s)
    d.text((cx * s, 449 * s), "예금", font=font(40 * s), fill=INK, anchor="mm")
    im = im.resize((520, 640), Image.LANCZOS)
    _char[key] = im
    return im

''' + spr.replace('def sprite(kind, face, facing):', 'def house_sprite(kind, face, facing):')
s = s[:a] + safe + s[sp_end:]
replace_block('T_E1 = [S[1][0]', 'def hp_at', '''T_D1 = [S[1][0] + dur(1) * f for f in (0.4, 0.8)]           # R1 예금 punches
T_A2 = [S[2][0] + dur(2) * f for f in (0.45, 0.85)]          # R2 아파트 (주거비)
T_A3 = [S[3][0] + dur(3) * f for f in (0.4, 0.62, 0.85)]     # R3 아파트 combo (손익분기)
T_F4 = (S[4][0] + dur(4) * 0.45, S[4][0] + dur(4) * 0.85)    # R4: 예금 jab (지방 미분양), 아파트 punch (금리 인하)
T_KO = 9999
T_FOLLOW = S[6][0] + dur(6) * 0.5
T_TAP = S[6][1] + 0.15
T_LV = S[4][1]
LAND_PUNCH = T_D1 + [T_F4[0]]
EXEC_PUNCH = T_A2 + T_A3 + [T_F4[1]]
ALL_HITS = LAND_PUNCH + EXEC_PUNCH
T_C = T_A3

''')
replace_block('def hp_at(t):', 'def ko_fall', '''def hp_at(t):
    l, e = 100.0, 100.0   # l = 예금, e = 아파트
    for x in T_D1: e -= 14 * ease_out((t - x) / 0.3)
    for x in T_A2: l -= 10 * ease_out((t - x) / 0.3)
    for x in T_A3: l -= 11 * ease_out((t - x) / 0.25)
    e -= 8 * ease_out((t - T_F4[0]) / 0.3)
    l -= 10 * ease_out((t - T_F4[1]) / 0.3)
    return max(l, 0), e

''')
replace_block('CAPS = [', 'def caption', '''CAPS = [
    "같은 5억, 은행에 넣을까 집을 살까? 예금 vs 아파트",
    "R1 예금: 원금 보장 · 언제든 인출 · 1년 예금 약 3.5% · 보호 한도 1억",
    "R2 아파트: 내가 살면 월세·전세 이자 0 → 5억 아파트면 연 약 1천만 원 절약",
    "R3 손익분기: 투자용이면 연 3.2%↑ · 실거주면 연 1.2%만 올라도 아파트 승",
    "R4 앞으로: 서울 공급 부족 · 지방 미분양 · 금리 내리면 예금 이자도 ↓",
    "판정승 아파트(실거주) · 투자용 지방 아파트라면 예금이 나을 수도",
    "1 예금 · 2 아파트, 번호+이유 댓글로!",
]

''')
rep('paste(fr, text_img("같은 5억으로 어디에 살까?", 82, glow=(255, 190, 80)), W / 2, 285, pop(lt, 0.0), clamp01(lt / 0.1))',
    'paste(fr, text_img("같은 5억, 어디에 둘까?", 86, glow=(255, 190, 80)), W / 2, 285, pop(lt, 0.0), clamp01(lt / 0.1))')
rep('badge(fr, "내 돈 5억, 대출 없이 비교", W / 2, 385, 40,', 'badge(fr, "집값 연 몇 % 올라야 이길까?", W / 2, 385, 40,')
rep('name, subs, col = (("강남 전세", ("보증금 5억", "입지 · 학군 최고"), LDC) if side == 0 else ("경기도 자가", ("5억 아파트 매수", "내 집 · 갱신 걱정 0"), EXC))',
    'name, subs, col = (("예금 5억", ("은행 1년 예금", "원금 보장"), LDC) if side == 0 else ("아파트 5억", ("실거주 · 투자", "시세 변동"), EXC))')
rep('paste(fr, text_img("어디 살래?", 150,', 'paste(fr, text_img("누가 이길까?", 140,')
rep('if k == 2 and t > T_G2[1] + 0.5: lf = "happy"\n    if k == 3 and t > T_E3[2] + 0.5: ef = "happy"\n    if k >= 5: ef = "happy"',
    'if k == 1 and t > T_D1[1] + 0.5: lf = "happy"\n    if k == 3 and t > T_A3[2] + 0.5: ef = "happy"\n    if k >= 5: ef = "happy"')
replace_block('def overlay(fr, t, k):', '    elif k == 6:\n        paste(fr, text_img("당신의 선택은?"', '''def overlay(fr, t, k):
    lt = t - S[k][0]; dk = dur(k)
    if k == 1:
        round_badge(fr, lt, "ROUND 1 · 예금의 선제공격")
        card(fr, 566, "1년 예금 금리 약 3.5% (원본 2.8%보다 높아요)", LDC, (50, 12, 12), clamp01((lt - 0.2) / 0.15), 42)
        card(fr, 651, "5억 → 세후 연 약 1,500만 원", LDC, (50, 12, 12), clamp01((lt - dk * 0.35) / 0.15), 46)
        card(fr, 736, "예금자보호 1억 원 (2025.9~) → 5개 은행에 나눠 넣기", (200, 170, 60), (40, 30, 8), clamp01((lt - dk * 0.6) / 0.15), 38)
        for i, (x, tx) in enumerate(zip(T_D1, ["원금 보장!", "언제든 인출!"])):
            dmg(fr, t, x + 0.03, tx, WX - 40, 860, (255, 190, 180), 70, rise=20)
        note(fr, "※ 한국은행 2026년 9월 1년 정기예금 3.57% · 원본의 '예금자보호 5천만 원'은 옛 기준", clamp01((lt - 0.3) / 0.3))
    elif k == 2:
        round_badge(fr, lt, "ROUND 2 · 아파트의 반격")
        card(fr, 566, "내가 살면 월세 · 전세 이자가 0원", EXC, (10, 25, 60), clamp01((lt - 0.2) / 0.15), 46)
        card(fr, 651, "5억 아파트(전세 약 3억) → 연 약 1,050만 원 절약", EXC, (10, 25, 60), clamp01((lt - dk * 0.45) / 0.15), 40)
        for i, (x, tx) in enumerate(zip(T_A2, ["월세 0원!", "연 1천만!"])):
            dmg(fr, t, x + 0.03, tx, JX + 60, 860, (170, 210, 255), 70, rise=20)
        note(fr, "※ 전세가율 약 60% × 전월세전환율 약 3.5% 가정 · 취득세 550만(1.1%)·보유세 연 약 70만 차감", clamp01((lt - 0.3) / 0.3))
    elif k == 3:
        round_badge(fr, lt, "ROUND 3 · 집값 몇 % 올라야 이길까?")
        card(fr, 566, "투자용(시세차익만 비교) → 연 약 3.2%↑ 올라야 승", (200, 170, 60), (40, 30, 8), clamp01((lt - 0.2) / 0.15), 40)
        card(fr, 651, "실거주라면 → 연 약 1.2%만 올라도 아파트 승", EXC, (10, 25, 60), clamp01((lt - dk * 0.35) / 0.15), 42)
        card(fr, 736, "10년 실제: 전국 +27% · 서울 +71% · 5대 광역시 +11%", EXC, (10, 25, 60), clamp01((lt - dk * 0.6) / 0.15), 40)
        for i, (x, tx) in enumerate(zip(T_A3, ["1.2%면 승!", "서울 +71%!", "주거비 0!"])):
            dmg(fr, t, x + 0.03, tx, JX + 60, 790 + i * 70, (170, 210, 255), 58, rise=0)
        note(fr, "※ 10년 비교 · 예금 3.57%(세후) 복리 vs 아파트 · KB 2015.8→2025.8", clamp01((lt - 0.3) / 0.3))
    elif k == 4:
        a = clamp01(lt / 0.15)
        rrect(fr, (70, 418, 1010, 470), 16, (130, 70, 200) + (int(235 * a),))
        paste(fr, text_img("ROUND 4 · 앞으로는?   ⚠ 예측", 40, fill=WHITE, shadow=False), W / 2, 444, 1, a)
        card(fr, 536, "서울: 2027 입주 물량 적정치의 1/3 → 상승 압력", EXC, (10, 25, 60), clamp01((lt - 0.15) / 0.15), 40)
        card(fr, 621, "지방: 준공 후 미분양 2.8만 호 → 하락 위험", LDC, (50, 12, 12), clamp01((lt - dk * 0.3) / 0.15), 42)
        card(fr, 706, "금리가 내리면 예금 이자도 줄어요", EXC, (10, 25, 60), clamp01((lt - dk * 0.6) / 0.15), 44)
        dmg(fr, t, T_F4[0] + 0.03, "미분양!", WX - 40, 880, (255, 190, 180), 64, rise=10)
        dmg(fr, t, T_F4[1] + 0.03, "이자 ↓", JX + 60, 880, (170, 210, 255), 64, rise=10)
        note(fr, "※ 예측은 예측일 뿐 · 금융소득 연 2천만 원 넘으면 종합과세", clamp01((lt - 0.3) / 0.3))
    elif k == 5:
        a = clamp01(lt / 0.2)
        paste(fr, text_img("판정승!", 210, fill=WHITE, stroke=12, stroke_fill=(40, 90, 200), glow=(90, 160, 255)), W / 2, 560, pop(lt, 0.0, 0.3), a, rot=-5)
        badge(fr, "승자: 아파트 (내가 살 집이라면)", W / 2, 745, 48, (30, 70, 160), WHITE, clamp01((lt - 0.3) / 0.2))
        badge(fr, "투자용 지방 아파트라면 → 예금이 나을 수도", W / 2, 840, 38, (150, 30, 30), WHITE, clamp01((lt - dk * 0.4) / 0.2))
        note(fr, "※ 같은 5억 · 10년 단순 시뮬레이션 · 지역·단지에 따라 결과는 달라요 · 투자 권유 아님", clamp01((lt - 0.3) / 0.3))
''')
rep('paste(fr, emoji("🔑" if i == 0 else "🏡", 96)', 'paste(fr, emoji("🏦" if i == 0 else "🏠", 96)')
rep('"부동산 링  EP.20"', '"부동산 링  EP.21"')
rep('((0, av, "강남 전세", LDC), (1, sv, "경기도 자가", EXC))', '((0, av, "예금 5억", LDC), (1, sv, "아파트 5억", EXC))')
s = s.replace('mix34.wav', 'mix35.wav').replace('reel34.mp4', 'reel35.mp4').replace('p34_{s}', 'p35_{s}')
for bad in ('강남 전세', '경기 자가', 'T_E1', 'T_G2'):
    assert bad not in s, (bad, [l for l in s.split('\n') if bad in l][:3])
open('render35.py', 'w').write(s)
