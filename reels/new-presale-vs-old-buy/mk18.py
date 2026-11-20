s = open('render15.py').read()
r4 = open('render4.py').read().split('\n')
apt = '\n'.join(r4[55:160])          # def apt_sprite ... return im
assert apt.startswith('def apt_sprite') and apt.rstrip().endswith('return im'), apt[-60:]
apt = apt.replace('def apt_sprite(kind, face, facing):', 'def sprite(kind, face, facing):')
apt = apt.replace('plate, ey = "서울 구축", 270', 'plate, ey = "구축 매수", 270').replace('plate, ey = "경기 신축", 270', 'plate, ey = "신축 분양", 270')
# add "분양" banner + crane on the new tower, drawn after flip so text reads correctly
apt = apt.replace('''    d.rounded_rectangle(R(cx - 105, 412, cx + 105, 466)''', '''    if kind == "new":
        d.line(R(cx - 175, 560, cx - 175, 40), fill=(250, 190, 40), width=9 * s)
        d.line(R(cx - 175, 48, cx - 60, 48), fill=(250, 190, 40), width=7 * s)
        d.line(R(cx - 110, 48, cx - 110, 120), fill=INK, width=3 * s)
        d.rectangle(R(cx - 122, 118, cx - 98, 136), fill=(120, 120, 130), outline=INK, width=2 * s)
        d.rounded_rectangle(R(cx + 70, 210, cx + 150, 255), 8 * s, fill=(230, 40, 50), outline=INK, width=3 * s)
        d.text(((cx + 110) * s, 232 * s), "분양", font=font(26 * s), fill=WHITE, anchor="mm")
    d.rounded_rectangle(R(cx - 105, 412, cx + 105, 466)''')
assert '"분양"' in apt

def replace_block(start, end, new):
    global s
    a = s.index(start); b = s.index(end, a)
    s = s[:a] + new + s[b:]
def rep(a, b):
    global s
    assert a in s, a[:80]; s = s.replace(a, b)

rep('f"{D}/g6/n{i}.wav"', 'f"{D}/g9/n{i}.wav"')
rep('LDC = (245, 150, 60)     # 상가 (orange)', 'LDC = (90, 185, 255)     # 신축 분양 (glass blue)')
rep('EXC = (70, 210, 130)     # 배당 ETF (green)', 'EXC = (215, 175, 120)    # 구축 매수 (beige)')
replace_block('T_C = [S[1][0]', 'def last_hit', '''T_O1 = S[1][0] + dur(1) * 0.55                               # 구축 펀치 (서울은 꿈) -> 신축
T_CO = S[2][0] + dur(2) * 0.6                                # 비용 blocks -> 둘 다
T_N3 = [S[3][0] + dur(3) * f for f in (0.42, 0.8)]           # 신축 연타 -> 구축
T_O4 = [S[4][0] + dur(4) * f for f in (0.38, 0.75)]          # 구축 연타 -> 신축
T_FOLLOW = S[6][0] + dur(6) * 0.5
T_TAP = S[6][1] + 0.15
T_C = T_N3
LAND_PUNCH = T_N3                # 신축 punches
EXEC_PUNCH = [T_O1] + T_O4       # 구축 punches
ALL_HITS = LAND_PUNCH + EXEC_PUNCH + [T_CO]

def hp_at(t):
    l, e = 100.0, 100.0   # l = 신축, e = 구축
    l -= 12 * ease_out((t - T_O1) / 0.35)
    l -= 10 * ease_out((t - T_CO) / 0.35)
    e -= 10 * ease_out((t - T_CO) / 0.35)
    e -= 22 * ease_out((t - T_N3[0]) / 0.3)
    e -= 20 * ease_out((t - T_N3[1]) / 0.3)
    for to in T_O4: l -= 15 * ease_out((t - to) / 0.3)
    return l, e

''')
rep('ts = EXEC_PUNCH + [T_TX] if who == "l" else LAND_PUNCH + [T_TX]', 'ts = EXEC_PUNCH + [T_CO] if who == "l" else LAND_PUNCH + [T_CO]')
replace_block('def sprite(kind, face, facing):', 'def fighter(', apt + '\n\n')
rep('"부동산 링  EP.6"', '"부동산 링  EP.9"')
rep('((0, av, "상가 월세", LDC), (1, sv, "배당 ETF", EXC))', '((0, av, "신축 분양", LDC), (1, sv, "구축 매수", EXC))')
replace_block('CAPS = [', 'def caption', '''CAPS = [
    "같은 7억, 신축 분양 vs 구축 매수",
    "R1 7억의 현실: 서울 분양가 평당 약 6,287만 → 7억은 전국 평균 34평 수준",
    "R2 숨은 비용: 확장·옵션·중도금 이자 vs 중개수수료·리모델링 · 취득세는 둘 다",
    "R3 신축의 반격: 서울 신축-구축 격차 약 10억 · 계약금 10%로 시세 상승 노리기",
    "R4 구축의 반격: 서울 청약 65대1 · 입주까지 2~4년 vs 바로 입주·검증된 입지",
    "시간·청약 가점이 있으면 신축 · 당장 살 집·검증된 입지면 구축",
    "1 신축 분양 · 2 구축 매수, 번호+이유 댓글로!",
]

''')
replace_block('def intro(fr, t):', 'def fighters(fr, t, k):', '''def intro(fr, t):
    lt = t - S[0][0]
    e = ease_out(lt / 0.35)
    paste(fr, text_img("같은 7억이라면?", 88, glow=(255, 190, 80)), W / 2, 285, pop(lt, 0.0), clamp01(lt / 0.1))
    if lt > 0.4:
        badge(fr, "새 아파트 vs 헌 아파트", W / 2, 385, 40, (160, 20, 30), WHITE, clamp01((lt - 0.4) / 0.15))
    for side in (0, 1):
        off = (1 - e) * (-W if side == 0 else W)
        if side == 0:
            poly = [(0 + off, 430), (W / 2 + 90 + off, 430), (W / 2 - 90 + off, 1390), (0 + off, 1390)]
            c0, c1, edge = (25, 70, 130), (8, 20, 45), LDC
        else:
            poly = [(W / 2 + 90 + off, 430), (W + off, 430), (W + off, 1390), (W / 2 - 90 + off, 1390)]
            c0, c1, edge = (110, 85, 55), (38, 28, 18), EXC
        m = Image.new("L", (W, H), 0); ImageDraw.Draw(m).polygon(poly, fill=235)
        g = vgrad(W, H, c0, c1).convert("RGBA"); g.putalpha(m); fr.alpha_composite(g)
        lay = Image.new("RGBA", (W, H), (0, 0, 0, 0))
        ImageDraw.Draw(lay).line(poly + [poly[0]], fill=edge + (255,), width=6); fr.alpha_composite(lay)
        cx = (285 if side == 0 else 795) + off
        if side == 0:
            paste(fr, text_img("신축 분양", 80, fill=WHITE, stroke=5, stroke_fill=INK), cx, 530, 1, 1)
            paste(fr, text_img("7억", 160, fill=(200, 230, 255), stroke=6, stroke_fill=INK, glow=LDC), cx, 690, pop(lt, 0.3), 1)
            subs = ("분양가로 매수", "입주까지 2~4년")
        else:
            paste(fr, text_img("구축 매수", 80, fill=WHITE, stroke=5, stroke_fill=INK), cx, 530, 1, 1)
            paste(fr, text_img("7억", 160, glow=(255, 190, 80)), cx, 690, pop(lt, 0.5), 1)
            subs = ("시세로 매수", "바로 입주")
        paste(fr, text_img(subs[0], 44, fill=(235, 235, 235)), cx, 830, 1, clamp01((lt - 0.6) / 0.2))
        paste(fr, text_img(subs[1], 44, fill=(235, 235, 235)), cx, 888, 1, clamp01((lt - 0.7) / 0.2))
        if lt > 0.8:
            fighter(fr, cx, 1180, "new" if side == 0 else "old", "angry", 1 if side == 0 else -1, 0, 0.45 * pop(lt, 0.8 + side * 0.1))
    tq = dur(0) * 0.55
    if 0.4 < lt < tq + 0.15:
        va = 1 - clamp01((lt - tq) / 0.15)
        star_burst(fr, W / 2, 1010, 110 * va, RED, 1, n=10, rot=lt * 2, outline=WHITE)
        paste(fr, text_img("VS", 110, fill=WHITE, stroke=6, stroke_fill=INK), W / 2, 1005, pop(lt, 0.4) * va, 1)
    if lt > tq:
        sh = math.sin(lt * 40) * 6 if lt - tq < 0.3 else 0
        paste(fr, text_img("뭐가 더 이득?", 140, fill=WHITE, stroke=10, stroke_fill=RED, glow=(255, 40, 40)), W / 2 + sh, 1030,
              pop(lt, tq) * (1 + 0.04 * math.sin(lt * 12)), 1, rot=-4)
    note(fr, "※ 2026년 11월 공개 자료 기준 · 지역·단지마다 결과는 크게 달라요", clamp01((lt - 1) / 0.3))

''')
replace_block('def fighters(fr, t, k):', 'def round_badge', '''def fighters(fr, t, k):
    bob = 12 * math.sin(t * 7)
    jx, wx = JX, WX
    if k == 1:
        e = ease_back((t - BND[1]) / 0.4)
        jx = -300 + (JX + 300) * e; wx = W + 300 - (W + 300 - WX) * e
    lp = max(punch_curve(t, x) for x in LAND_PUNCH)
    ep = max(punch_curve(t, x) for x in EXEC_PUNCH)
    ll, le = last_hit(t, "l"), last_hit(t, "e")
    lf = "hurt" if ll < 0.6 else "angry"
    ef = "hurt" if le < 0.8 else "angry"
    if k == 3 and t > T_N3[1] + 0.5: lf = "happy"
    if k == 4 and t > T_O4[1] + 0.5: ef = "happy"
    if k == 6: lf = ef = "happy"
    lsh = (random.uniform(-14, 14) if ll < 0.25 else 0) - 40 * max(0, 1 - ll / 0.3)
    esh = (random.uniform(-14, 14) if le < 0.25 else 0) + 40 * max(0, 1 - le / 0.3)
    fighter(fr, jx + lsh, CY + bob, "new", lf, +1, lp, 1.0, rot=(7 if ll < 0.3 else 0))
    fighter(fr, wx + esh, CY - bob, "old", ef, -1, ep, 1.0, rot=(-7 if le < 0.3 else 0))
    for te in LAND_PUNCH: impact(fr, t, te, WX - 150, CY - 20)
    for te in EXEC_PUNCH: impact(fr, t, te, JX + 150, CY - 20)
    impact(fr, t, T_CO, jx, CY - 260, (255, 90, 60))
    impact(fr, t, T_CO, wx, CY - 200, (255, 90, 60))
    drop_blocks(fr, t, T_CO, jx, CY - 270, "비용", (200, 40, 50))
    drop_blocks(fr, t, T_CO, wx, CY - 210, "비용", (200, 40, 50))

''')
replace_block('def overlay(fr, t, k):', '_av = {}', '''def overlay(fr, t, k):
    lt = t - S[k][0]; dk = dur(k)
    if k == 1:
        round_badge(fr, lt, "ROUND 1 · 7억의 현실")
        card(fr, 566, "서울 민간 분양가 3.3㎡당 약 6,287만 (1년 새 약 34%↑)", LDC, (10, 30, 60), clamp01((lt - 0.2) / 0.15), 40)
        card(fr, 651, "서울 34평 분양가 약 21억 · 7억 = 전국 평균 34평 수준", LDC, (10, 30, 60), clamp01((lt - dk * 0.45) / 0.15), 40)
        dmg(fr, t, T_O1 + 0.05, "서울 신축은 꿈!", JX + 70, 830, (255, 210, 120), 76, rise=30)
        note(fr, "※ HUG 민간아파트 분양가격 동향(2026년 8월 말, 최근 1년 평균) · 전국 ㎡당 약 616만 → 3.3㎡당 약 2,034만\\n※ 공급면적 34평 기준 단순 환산", clamp01((lt - 0.3) / 0.3))
    elif k == 2:
        round_badge(fr, lt, "ROUND 2 · 숨은 비용")
        card(fr, 566, "신축: 발코니 확장·옵션 수천만 + 중도금 대출 이자", LDC, (10, 30, 60), clamp01((lt - 0.2) / 0.15), 40)
        card(fr, 651, "구축: 중개수수료 최대 0.4%(약 280만) + 리모델링", EXC, (45, 32, 18), clamp01((lt - dk * 0.35) / 0.15), 40)
        card(fr, 736, "취득세는 둘 다! 7억이면 약 1,280만 (1.83%)", GOLD[1], (40, 30, 8), clamp01((lt - dk * 0.72) / 0.15), 42)
        note(fr, "※ 신축도 잔금 때 취득세를 내요 (원본 이미지는 구축에만 표시) · 중도금 이자 후불제여도 잔금 때 정산\\n※ 취득세: 1주택 6~9억 구간 + 지방교육세, 85㎡ 이하 기준", clamp01((lt - 0.3) / 0.3))
    elif k == 3:
        round_badge(fr, lt, "ROUND 3 · 신축의 반격")
        card(fr, 566, "서울 신축(1~5년) 약 24.9억 vs 구축(10년↑) 약 14.9억", LDC, (10, 30, 60), clamp01((lt - 0.2) / 0.15), 40)
        card(fr, 651, "계약금 10%만 내고 입주까지 시세 상승 노리기", LDC, (10, 30, 60), clamp01((lt - dk * 0.5) / 0.15), 42)
        for i, (tn, tx) in enumerate(zip(T_N3, ["격차 10억!", "계약금 10%!"])):
            dmg(fr, t, tn + 0.03, tx, WX - 40, 820 + i * 80, (150, 210, 255), 74, rise=20)
        note(fr, "※ 부동산R114 2026년 1분기 호당 평균 (입지·평형 차이도 섞여 있어요)\\n※ 단, 분양가가 시세보다 높으면 실거래가 미달·마이너스 피 위험", clamp01((lt - 0.3) / 0.3))
    elif k == 4:
        round_badge(fr, lt, "ROUND 4 · 구축의 반격")
        card(fr, 566, "청약 1순위 경쟁률: 서울 65대1 · 경기 1.5대1", EXC, (45, 32, 18), clamp01((lt - 0.2) / 0.15), 42)
        card(fr, 651, "신축은 입주까지 2~4년 · 입주 지연 위험", EXC, (45, 32, 18), clamp01((lt - dk * 0.3) / 0.15), 42)
        card(fr, 736, "구축: 바로 입주 · 입지·시세 검증 완료", EXC, (45, 32, 18), clamp01((lt - dk * 0.6) / 0.15), 42)
        for i, (to, tx) in enumerate(zip(T_O4, ["65대 1!", "바로 입주!"])):
            dmg(fr, t, to + 0.03, tx, JX + 60, 880, (255, 210, 120), 74, rise=20)
        note(fr, "※ 부동산R114 2026년 1~9월 1순위 평균 · 전국 미분양 6.6만 호, 준공 후 미분양 2.8만 호(9월 말)\\n※ 구축 리스크: 노후화·수리비·주차·배관", clamp01((lt - 0.3) / 0.3))
    elif k == 5:
        e = ease_out(lt / 0.3)
        rrect(fr, (50, 400 + (1 - e) * 60, 1030, 990), 36, (10, 10, 14, int(238 * e)), GOLD[1] + (int(255 * e),), 5)
        badge(fr, "심판 판정: 박빙!", W / 2, 465, 44, (160, 20, 30), WHITE, e)
        rows = [("시간 여유 · 청약 가점 높음", "신축 분양", LDC, 0.3), ("당장 살 집 · 검증된 입지", "구축 매수", EXC, dk * 0.42),
                ("서울 7억이라면", "구축이 현실적", GOLD[1], dk * 0.65), ("공통 체크", "분양가 vs 주변 시세", (200, 80, 80), dk * 0.82)]
        for i, (a_, b_, col, t0) in enumerate(rows):
            if lt < t0: continue
            y = 560 + i * 100
            rrect(fr, (80, y - 42, 1000, y + 42), 22, col + (60,), col + (255,), 3)
            im1 = text_img(a_, 38, fill=WHITE)
            fr.alpha_composite(im1, (100, int(y - im1.height / 2)))
            im2 = text_img(b_, 44 if len(b_) < 8 else 36, fill=WHITE, stroke=4, stroke_fill=INK)
            paste(fr, im2, 990 - im2.width / 2, y, pop(lt, t0), 1)
        note(fr, "※ 같은 7억도 지역·단지·입주 시점에 따라 결과가 크게 달라요 · 투자 권유 아님", clamp01((lt - 0.5) / 0.3))
    elif k == 6:
        paste(fr, text_img("당신의 선택은?", 130, glow=(255, 190, 80)), W / 2, 500, pop(lt, 0), 1)
        for i, (num, x, col) in enumerate((("1", JX, LDC), ("2", WX, EXC))):
            t0 = 0.4 + i * 0.25
            if lt > t0:
                star_burst(fr, x, 680, 100, col, 1, n=10, rot=lt * 1.5 * (1 if i else -1))
                paste(fr, text_img(num, 130, fill=WHITE, stroke=7, stroke_fill=INK), x, 675, pop(lt, t0) * (1 + 0.07 * math.sin(lt * 9 + i * 3)), 1)
                paste(fr, emoji("🏗️" if i == 0 else "🏚️", 96), x + 120, 620, pop(lt, t0 + 0.15), 1, rot=12 * math.sin(lt * 6 + i))
        if lt > 0.9:
            badge(fr, "번호 + 이유 댓글로!", W / 2, 820, 58, (160, 20, 30), WHITE, 1)

''')
rep('add(sfx, whistle, T_TX - 0.55, 0.4)', 'add(sfx, whistle, T_CO - 0.55, 0.4)')
rep('add(sfx, crowd, T_EZ + 0.1, 0.3)', 'add(sfx, crowd, T_N3[1] + 0.1, 0.3)')
rep('add(sfx, crowd, T_S2 + 0.1, 0.3)', 'add(sfx, crowd, T_O4[1] + 0.1, 0.3)')
s = s.replace('add(sfx, crowd, T_C[2] + 0.2, 0.3)', 'add(sfx, crowd, T_O1 + 0.2, 0.3)')
s = s.replace('mix15.wav', 'mix18.wav').replace('reel15.mp4', 'reel18.mp4').replace('p15_{s}', 'p18_{s}')
for bad in ('T_EZ', 'T_S1', 'T_S2', 'T_TX', '"shop"', '"etf"', 'T_C[2]'):
    assert bad not in s, (bad, [l for l in s.split('\n') if bad in l][:3])
open('render18.py', 'w').write(s)
