s = open('render22.py').read()
r4 = open('render4.py').read().split('\n')
old_body = '\n'.join(r4[69:94])        # lines 70-94: body of `if kind == "old":` (before plate line)
assert 'water tank' in old_body and 'plate' not in old_body, old_body[-120:]

def replace_block(start, end, new):
    global s
    a = s.index(start); b = s.index(end, a)
    s = s[:a] + new + s[b:]
def rep(a, b):
    global s
    assert a in s, a[:80]; s = s.replace(a, b)

rep('f"{D}/g13/n{i}.wav"', 'f"{D}/g14/n{i}.wav"')
rep('LDC = (235, 95, 75)      # 서울 빌라 (brick red)', 'LDC = (235, 80, 70)      # 재건축 (red)')
rep('EXC = (80, 160, 255)     # 경기 아파트 (blue)', 'EXC = (80, 150, 255)     # 재개발 (blue)')
a = s.index('    if kind == "villa":   # red-brick villa'); b = s.index('    if face == "hurt":', a)
s = s[:a] + '''    if kind == "rb":   # 재건축: old apartment (water tank, stains, crack)
''' + old_body + '''
        plate, ey, py0 = "재건축", 270, 412
    else:              # 재개발: shabby old house with blue tarp patch
        bm = Image.new("L", (Wc, Hc), 0)
        ImageDraw.Draw(bm).rectangle(R(cx - 150, 225, cx + 150, 525), fill=255)
        im.alpha_composite(shaded_fill(bm, (225, 210, 180), (170, 150, 120)))
        d = ImageDraw.Draw(im)
        for sx in (-110, 40, 120):
            d.line(R(cx + sx, 230, cx + sx + 6, 330), fill=(150, 130, 100), width=7 * s)
        d.line(R(cx - 130, 380, cx - 115, 400, cx - 132, 420, cx - 118, 445), fill=INK, width=4 * s)
        d.rectangle(R(cx - 150, 225, cx + 150, 525), outline=INK, width=8 * s)
        rm = Image.new("L", (Wc, Hc), 0)
        pts = R(cx - 185, 240, cx - 120, 120, cx + 130, 110, cx + 190, 240)
        ImageDraw.Draw(rm).polygon(pts, fill=255)
        im.alpha_composite(shaded_fill(rm, (120, 90, 70), (80, 55, 40)))
        d = ImageDraw.Draw(im)
        for k in range(4):
            y = 135 + k * 27
            d.line(R(cx - 175 + k * 15, y + 10, cx + 175 - k * 12, y + 4), fill=(60, 40, 30), width=3 * s)
        d.polygon(R(cx + 20, 125, cx + 120, 120, cx + 135, 190, cx + 30, 200), fill=(60, 130, 230), outline=INK)
        d.line(list(pts) + list(pts[:2]), fill=INK, width=8 * s, joint="curve")
        d.line(R(cx - 60, 118, cx - 50, 60, cx - 30, 55), fill=(120, 120, 130), width=10 * s)
        plate, ey, py0 = "재개발", 330, 440
''' + s[b:]
# banners after flip (replace nothing existing; insert before plate drawing)
rep('    d.rounded_rectangle(R(cx - 112, py0, cx + 112, py0 + 54)', '''    if kind == "rb":
        d.rounded_rectangle(R(cx - 120, 168, cx + 120, 206), 6 * s, fill=(255, 255, 255, 235), outline=(200, 40, 40), width=3 * s)
        d.text((cx * s, 187 * s), "재건축 추진", font=font(26 * s), fill=(200, 40, 40), anchor="mm")
    else:
        d.rounded_rectangle(R(cx - 120, 232, cx + 120, 270), 6 * s, fill=(255, 255, 255, 235), outline=(40, 90, 210), width=3 * s)
        d.text((cx * s, 251 * s), "재개발 추진", font=font(26 * s), fill=(40, 90, 210), anchor="mm")
    d.rounded_rectangle(R(cx - 112, py0, cx + 112, py0 + 54)''')
s = s.replace('"villa"', '"rb"').replace('"gapt"', '"rd"')
rep('"부동산 링  EP.13"', '"부동산 링  EP.14"')
rep('((0, av, "서울 빌라", LDC), (1, sv, "경기 아파트", EXC))', '((0, av, "재건축", LDC), (1, sv, "재개발", EXC))')
replace_block('T_C = [S[1][0]', 'def last_hit', '''T_TB = S[1][0] + dur(1) * 0.55                               # 시간 폭탄 blocks -> 둘 다
T_D2 = [S[2][0] + dur(2) * f for f in (0.4, 0.8)]            # 재개발 punches -> 재건축
T_B3 = [S[3][0] + dur(3) * f for f in (0.42, 0.82)]          # 재건축 punches -> 재개발
T_FOLLOW = S[5][0] + dur(5) * 0.5
T_TAP = S[5][1] + 0.15
T_C = T_B3
LAND_PUNCH = T_B3                # 재건축 punches (left)
EXEC_PUNCH = T_D2                # 재개발 punches (right)
ALL_HITS = LAND_PUNCH + EXEC_PUNCH + [T_TB]
T_L2 = T_D2
T_TX = T_TB

def hp_at(t):
    l, e = 100.0, 100.0   # l = 재건축, e = 재개발
    l -= 12 * ease_out((t - T_TB) / 0.35)
    e -= 12 * ease_out((t - T_TB) / 0.35)
    for td in T_D2: l -= 20 * ease_out((t - td) / 0.3)
    for tb in T_B3: e -= 20 * ease_out((t - tb) / 0.3)
    return l, e

''')
replace_block('CAPS = [', 'def caption', '''CAPS = [
    "같은 5억, 재건축 vs 재개발",
    "R1 시간 폭탄: 서울 정비사업 평균 18.5년 · 착공까지 평균 약 14년",
    "R2 재개발의 반격: 재초환 부담금 없음 · 관리처분 전까지 거래 가능",
    "R3 재건축의 반격: 입지·시세 검증 · 살면서 대기 vs 권리가액·현금청산",
    "살면서 기다리면 재건축 · 초기 단계 진입이면 재개발 · 핵심은 단계와 분담금",
    "1 재건축 · 2 재개발, 번호+이유 댓글로!",
]

''')
rep('paste(fr, text_img("같은 5억, 어디 살까?", 88, glow=(255, 190, 80)), W / 2, 285, pop(lt, 0.0), clamp01(lt / 0.1))',
    'paste(fr, text_img("같은 5억, 어디가 돈 될까?", 80, glow=(255, 190, 80)), W / 2, 285, pop(lt, 0.0), clamp01(lt / 0.1))')
rep('badge(fr, "입지 vs 상품성", W / 2, 385, 40,', 'badge(fr, "헌 아파트 vs 헌 동네", W / 2, 385, 40,')
rep('c0, c1, edge = (130, 45, 35), (40, 12, 10), LDC', 'c0, c1, edge = (130, 40, 35), (40, 10, 10), LDC')
rep('paste(fr, text_img("서울 빌라", 84, fill=WHITE, stroke=5, stroke_fill=INK), cx, 530, 1, 1)', 'paste(fr, text_img("재건축", 90, fill=WHITE, stroke=5, stroke_fill=INK), cx, 530, 1, 1)')
rep('subs = ("전용 40~60㎡ · 방 2~3개", "서울 입지 · 주차 제한")', 'subs = ("노후 아파트를", "새 아파트로")')
rep('paste(fr, text_img("경기 아파트", 80, fill=WHITE, stroke=5, stroke_fill=INK), cx, 530, 1, 1)', 'paste(fr, text_img("재개발", 90, fill=WHITE, stroke=5, stroke_fill=INK), cx, 530, 1, 1)')
rep('subs = ("전용 84㎡ · 방 3개", "경기 외곽 · 주차·단지")', 'subs = ("노후 주택·빌라 동네를", "아파트 단지로")')
rep('paste(fr, text_img("어디가 더 좋을까?", 118,', 'paste(fr, text_img("어디가 돈 될까?", 124,')
rep('"※ 원본 이미지의 10년 지수 그래프는 출처 확인이 안 돼 삭제 · 2026년 11월 공개 자료 기준"',
    '"※ 원본의 \'기대 수익률 20~50% · 30~70%\'는 근거 확인이 안 돼 삭제 · 2026년 11월 공개 자료 기준"')
replace_block('def overlay(fr, t, k):', '_av = {}', '''def overlay(fr, t, k):
    lt = t - S[k][0]; dk = dur(k)
    if k == 1:
        round_badge(fr, lt, "ROUND 1 · 시간 폭탄")
        card(fr, 566, "서울 정비사업 전체 기간 평균 약 18.5년", (200, 80, 80), (50, 10, 10), clamp01((lt - 0.2) / 0.15), 44)
        card(fr, 651, "실제 착공 구역: 구역 지정 → 착공 평균 약 14년", (200, 80, 80), (50, 10, 10), clamp01((lt - dk * 0.3) / 0.15), 42)
        card(fr, 736, "신통기획 2.0: 조합설립 최단 112일로 단축 중", GOLD[1], (40, 30, 8), clamp01((lt - dk * 0.6) / 0.15), 42)
        note(fr, "※ 원본의 '재건축 5~10년 · 재개발 8~15년'보다 실제는 더 길어요 · 서울시 목표는 12년 이내\\n※ 국회의원실 서울시 자료 분석(착공 62곳) · 서울시 2026년 11월 발표", clamp01((lt - 0.3) / 0.3))
    elif k == 2:
        round_badge(fr, lt, "ROUND 2 · 재개발의 반격")
        card(fr, 566, "재건축초과이익 8천만 원↑ → 부담금 10~50%", LDC, (50, 12, 10), clamp01((lt - 0.2) / 0.15), 42)
        card(fr, 651, "재개발은 재초환 부담금 없음", EXC, (10, 25, 60), clamp01((lt - dk * 0.35) / 0.15), 44)
        card(fr, 736, "조합원 지위 양도 금지: 재건축 조합설립 후 · 재개발 관리처분 후", EXC, (10, 25, 60), clamp01((lt - dk * 0.62) / 0.15), 36)
        for i, (td, tx) in enumerate(zip(T_D2, ["부담금 0!", "진입 기회 ↑"])):
            dmg(fr, t, td + 0.03, tx, JX + 60, 880, (170, 210, 255), 74, rise=20)
        note(fr, "※ 서울 전역 투기과열지구(10·15 대책) → 금지 시점 이후 사면 새 아파트 대신 현금청산 (약 210곳·16만 가구)\\n※ 재초환 폐지 법안 2026년 11월 발의(미통과) · 반포현대 부담금 예정액 179억 원", clamp01((lt - 0.3) / 0.3))
    elif k == 3:
        round_badge(fr, lt, "ROUND 3 · 재건축의 반격")
        card(fr, 566, "재건축: 이미 아파트 → 입지·시세 검증 완료", LDC, (50, 12, 10), clamp01((lt - 0.2) / 0.15), 44)
        card(fr, 651, "살면서 기다릴 수 있음 (실거주 + 대기)", LDC, (50, 12, 10), clamp01((lt - dk * 0.35) / 0.15), 44)
        card(fr, 736, "재개발: 권리가액 산정 · 현금청산 · 지분 쪼개기 위험", EXC, (10, 25, 60), clamp01((lt - dk * 0.62) / 0.15), 40)
        for i, (tb, tx) in enumerate(zip(T_B3, ["검증된 입지!", "현금청산 위험!"])):
            dmg(fr, t, tb + 0.03, tx, WX - 40, 880, (255, 180, 170), 70, rise=20)
        note(fr, "※ 재개발은 권리산정기준일 이후 지분 쪼개기·무허가 건물 등은 입주권이 안 나올 수 있어요\\n※ 두 사업 모두 공사비 상승 → 추가분담금 증가 위험", clamp01((lt - 0.3) / 0.3))
    elif k == 4:
        e = ease_out(lt / 0.3)
        rrect(fr, (50, 400 + (1 - e) * 60, 1030, 990), 36, (10, 10, 14, int(238 * e)), GOLD[1] + (int(255 * e),), 5)
        badge(fr, "심판 판정: 박빙!", W / 2, 465, 44, (160, 20, 30), WHITE, e)
        rows = [("살면서 기다릴 거면", "재건축", LDC, 0.3), ("초기 단계 진입 · 부담금 회피", "재개발", EXC, dk * 0.32),
                ("핵심 체크 ①", "지금 사업 단계?", GOLD[1], dk * 0.6), ("핵심 체크 ②", "추가분담금 · 기간", (200, 80, 80), dk * 0.78)]
        for i, (a_, b_, col, t0) in enumerate(rows):
            if lt < t0: continue
            y = 560 + i * 100
            rrect(fr, (80, y - 42, 1000, y + 42), 22, col + (60,), col + (255,), 3)
            im1 = text_img(a_, 38, fill=WHITE)
            fr.alpha_composite(im1, (100, int(y - im1.height / 2)))
            im2 = text_img(b_, 44, fill=WHITE, stroke=4, stroke_fill=INK)
            paste(fr, im2, 990 - im2.width / 2, y, pop(lt, t0), 1)
        note(fr, "※ 수익률은 매입 가격·사업 단계·분담금에 따라 천차만별 · 정답 수익률은 없어요 · 투자 권유 아님", clamp01((lt - 0.5) / 0.3))
    elif k == 5:
        paste(fr, text_img("당신의 선택은?", 130, glow=(255, 190, 80)), W / 2, 500, pop(lt, 0), 1)
        for i, (num, x, col) in enumerate((("1", JX, LDC), ("2", WX, EXC))):
            t0 = 0.4 + i * 0.25
            if lt > t0:
                star_burst(fr, x, 680, 100, col, 1, n=10, rot=lt * 1.5 * (1 if i else -1))
                paste(fr, text_img(num, 130, fill=WHITE, stroke=7, stroke_fill=INK), x, 675, pop(lt, t0) * (1 + 0.07 * math.sin(lt * 9 + i * 3)), 1)
                paste(fr, emoji("🏗️" if i == 0 else "🚜", 96), x + 120, 620, pop(lt, t0 + 0.15), 1, rot=12 * math.sin(lt * 6 + i))
        if lt > 0.9:
            badge(fr, "번호 + 이유 댓글로!", W / 2, 820, 58, (160, 20, 30), WHITE, 1)

''')
rep('drop_blocks(fr, t, T_TX, jx, CY - 210, "환금성", (200, 40, 50))', 'drop_blocks(fr, t, T_TX, jx, CY - 290, "18.5년", (200, 40, 50))')
rep('drop_blocks(fr, t, T_TX, wx, CY - 290, "공급과잉", (200, 40, 50))', 'drop_blocks(fr, t, T_TX, wx, CY - 220, "18.5년", (200, 40, 50))')
rep('impact(fr, t, T_TX, jx, CY - 200, (255, 90, 60))', 'impact(fr, t, T_TX, jx, CY - 280, (255, 90, 60))')
rep('impact(fr, t, T_TX, wx, CY - 280, (255, 90, 60))', 'impact(fr, t, T_TX, wx, CY - 210, (255, 90, 60))')
s = s.replace('if k == 1 and t > T_C[2] + 0.5: lf = "happy"', 'if k == 3 and t > T_B3[1] + 0.5: lf = "happy"')
s = s.replace('if k == 2 and t > T_L2[1] + 0.5: ef = "happy"', 'if k == 2 and t > T_D2[1] + 0.5: ef = "happy"')
s = s.replace('add(sfx, crowd, T_C[2] + 0.2, 0.3)', 'add(sfx, crowd, T_B3[1] + 0.2, 0.3)')
s = s.replace('mix22.wav', 'mix23.wav').replace('reel22.mp4', 'reel23.mp4').replace('p22_{s}', 'p23_{s}')
assert '"villa"' not in s and '서울 빌라' not in s, [l for l in s.split('\n') if '서울 빌라' in l][:3]
open('render23.py', 'w').write(s)
