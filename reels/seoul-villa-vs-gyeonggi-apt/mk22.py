s = open('render20.py').read()
def replace_block(start, end, new):
    global s
    a = s.index(start); b = s.index(end, a)
    s = s[:a] + new + s[b:]
def rep(a, b):
    global s
    assert a in s, a[:80]; s = s.replace(a, b)

rep('f"{D}/g11/n{i}.wav"', 'f"{D}/g13/n{i}.wav"')
rep('LDC = (250, 195, 60)     # 금 (gold)', 'LDC = (235, 95, 75)      # 서울 빌라 (brick red)')
rep('EXC = (110, 200, 110)    # 토지 (green)', 'EXC = (80, 160, 255)     # 경기 아파트 (blue)')
# character bodies
a = s.index('    if kind == "gold":   # gold ingot'); b = s.index('    if face == "hurt":', a)
s = s[:a] + '''    if kind == "villa":   # red-brick villa with balconies and piloti parking
        bm = Image.new("L", (Wc, Hc), 0)
        ImageDraw.Draw(bm).rectangle(R(cx - 155, 95, cx + 155, 430), fill=255)
        im.alpha_composite(shaded_fill(bm, (215, 110, 80), (160, 70, 50)))
        d = ImageDraw.Draw(im)
        for yy in range(110, 430, 18):
            d.line(R(cx - 150, yy, cx + 150, yy), fill=(140, 60, 40), width=2 * s)
        d.rectangle(R(cx - 168, 80, cx + 168, 100), fill=(110, 110, 120), outline=INK, width=5 * s)
        for wy in (118,):
            for wx in (-105, 105):
                d.rectangle(R(cx + wx - 30, wy, cx + wx + 30, wy + 44), fill=(255, 225, 150), outline=INK, width=4 * s)
                d.line(R(cx + wx - 38, wy + 44, cx + wx + 38, wy + 44), fill=INK, width=5 * s)
                for k in range(-30, 31, 12):
                    d.line(R(cx + wx + k, wy + 30, cx + wx + k, wy + 44), fill=INK, width=2 * s)
        d.rectangle(R(cx - 155, 95, cx + 155, 430), outline=INK, width=8 * s)
        # piloti parking under the building
        d.rectangle(R(cx - 155, 430, cx + 155, 470), fill=(60, 60, 70), outline=INK, width=5 * s)
        for px in (-140, 0, 140):
            d.rectangle(R(cx + px - 12, 430, cx + px + 12, 505), fill=(190, 190, 195), outline=INK, width=4 * s)
        d.rounded_rectangle(R(cx - 80, 445, cx - 30, 470), 6 * s, fill=(230, 60, 60))
        plate, ey, py0 = "서울 빌라", 245, 368
    else:                # gyeonggi apartment: tall white tower, blue glass
        bm = Image.new("L", (Wc, Hc), 0)
        ImageDraw.Draw(bm).rounded_rectangle(R(cx - 130, 30, cx + 130, 525), 20 * s, fill=255)
        im.alpha_composite(shaded_fill(bm, (250, 252, 255), (195, 210, 230)))
        d = ImageDraw.Draw(im)
        for wy in range(55, 190, 28):
            for wx in range(-100, 101, 50):
                d.rectangle(R(cx + wx - 16, wy, cx + wx + 16, wy + 16), fill=(120, 180, 240), outline=(60, 100, 160), width=2 * s)
        for wy in range(390, 500, 28):
            for wx in (-100, 100):
                d.rectangle(R(cx + wx - 16, wy, cx + wx + 16, wy + 16), fill=(120, 180, 240), outline=(60, 100, 160), width=2 * s)
        d.rounded_rectangle(R(cx - 130, 30, cx + 130, 52), 10 * s, fill=(80, 140, 230))
        d.rounded_rectangle(R(cx - 130, 30, cx + 130, 525), 20 * s, outline=INK, width=8 * s)
        # tree for 조경
        d.rectangle(R(cx + 160, 450, cx + 172, 520), fill=(110, 70, 40))
        d.ellipse(R(cx + 130, 380, cx + 205, 460), fill=(90, 190, 90), outline=INK, width=4 * s)
        plate, ey, py0 = "경기 아파트", 270, 412
''' + s[b:]
# remove gold stamp after flip
a = s.index('    if kind == "gold":   # 999.9 stamp (after flip)'); b = s.index('    d.rounded_rectangle(R(cx - 105, py0', a)
s = s[:a] + s[b:]
rep('d.rounded_rectangle(R(cx - 105, py0, cx + 105, py0 + 54)', 'd.rounded_rectangle(R(cx - 112, py0, cx + 112, py0 + 54)')
s = s.replace('"gold"', '"villa"').replace('"land"', '"gapt"')
rep('"부동산 링  EP.11"', '"부동산 링  EP.13"')
rep('((0, av, "금 투자", LDC), (1, sv, "토지 투자", EXC))', '((0, av, "서울 빌라", LDC), (1, sv, "경기 아파트", EXC))')
replace_block('T_C = [S[1][0]', 'def last_hit', '''T_C = [S[1][0] + dur(1) * f for f in (0.3, 0.55, 0.85)]    # 서울 빌라 combo -> 경기
T_L2 = [S[2][0] + dur(2) * f for f in (0.4, 0.82)]           # 경기 아파트 반격 -> 빌라
T_TX = S[3][0] + dur(3) * 0.62                               # 리스크 blocks -> 둘 다
T_FOLLOW = S[5][0] + dur(5) * 0.5
T_TAP = S[5][1] + 0.15
LAND_PUNCH = T_C
EXEC_PUNCH = T_L2
ALL_HITS = LAND_PUNCH + EXEC_PUNCH + [T_TX]

def hp_at(t):
    l, e = 100.0, 100.0   # l = 서울 빌라, e = 경기 아파트
    for tc in T_C: e -= 14 * ease_out((t - tc) / 0.25)
    l -= 22 * ease_out((t - T_L2[0]) / 0.3)
    l -= 18 * ease_out((t - T_L2[1]) / 0.3)
    e -= 10 * ease_out((t - T_TX) / 0.35)
    l -= 12 * ease_out((t - T_TX) / 0.35)
    return l, e

''')
replace_block('CAPS = [', 'def caption', '''CAPS = [
    "같은 5억, 서울 빌라 vs 경기 아파트",
    "R1 올해 성적: 서울 빌라 +8.25% vs 경기 아파트 +6.21% (1~10월)",
    "R2 경기 아파트의 반격: 국민평형 방 3개 · 주차·커뮤니티 · 환금성",
    "R3 규제·리스크: 토허제는 아파트만 → 빌라로 수요 이동 · 환금성 vs 공급 과잉",
    "서울 입지·재개발 기대면 빌라 · 넓은 집·편한 생활이면 경기 아파트",
    "1 서울 빌라 · 2 경기 아파트, 번호+이유 댓글로!",
]

''')
rep('paste(fr, text_img("같은 1억, 10년 뒤?", 88, glow=(255, 190, 80)), W / 2, 285, pop(lt, 0.0), clamp01(lt / 0.1))',
    'paste(fr, text_img("같은 5억, 어디 살까?", 88, glow=(255, 190, 80)), W / 2, 285, pop(lt, 0.0), clamp01(lt / 0.1))')
rep('badge(fr, "지난 10년 실제 기록으로 비교", W / 2, 385, 38,', 'badge(fr, "입지 vs 상품성", W / 2, 385, 40,')
rep('c0, c1, edge = (130, 95, 20), (40, 28, 6), LDC', 'c0, c1, edge = (130, 45, 35), (40, 12, 10), LDC')
rep('c0, c1, edge = (30, 90, 40), (8, 28, 12), EXC', 'c0, c1, edge = (25, 60, 130), (8, 18, 45), EXC')
rep('paste(fr, text_img("금 투자", 84, fill=WHITE, stroke=5, stroke_fill=INK), cx, 530, 1, 1)', 'paste(fr, text_img("서울 빌라", 84, fill=WHITE, stroke=5, stroke_fill=INK), cx, 530, 1, 1)')
rep('paste(fr, text_img("1억", 160, glow=(255, 190, 80)), cx, 690, pop(lt, 0.3), 1)', 'paste(fr, text_img("5억", 160, fill=(255, 210, 200), stroke=6, stroke_fill=INK, glow=LDC), cx, 690, pop(lt, 0.3), 1)')
rep('subs = ("안전자산 · 현금화 쉬움", "이자·배당 없음")', 'subs = ("전용 40~60㎡ · 방 2~3개", "서울 입지 · 주차 제한")')
rep('paste(fr, text_img("토지 투자", 84, fill=WHITE, stroke=5, stroke_fill=INK), cx, 530, 1, 1)', 'paste(fr, text_img("경기 아파트", 80, fill=WHITE, stroke=5, stroke_fill=INK), cx, 530, 1, 1)')
rep('paste(fr, text_img("1억", 160, fill=(200, 255, 190), stroke=6, stroke_fill=INK, glow=EXC), cx, 690, pop(lt, 0.5), 1)', 'paste(fr, text_img("5억", 160, fill=(200, 225, 255), stroke=6, stroke_fill=INK, glow=EXC), cx, 690, pop(lt, 0.5), 1)')
rep('subs = ("개발되면 대박?", "팔기는 어려움")', 'subs = ("전용 84㎡ · 방 3개", "경기 외곽 · 주차·단지")')
rep('paste(fr, text_img("누가 더 웃을까?", 130,', 'paste(fr, text_img("어디가 더 좋을까?", 118,')
rep('"※ 과거 수익률은 미래를 보장하지 않아요 · 2016년 말 → 2026년 11월 공개 자료 기준"', '"※ 원본 이미지의 10년 지수 그래프는 출처 확인이 안 돼 삭제 · 2026년 11월 공개 자료 기준"')
replace_block('def overlay(fr, t, k):', '_av = {}', '''def overlay(fr, t, k):
    lt = t - S[k][0]; dk = dur(k)
    if k == 1:
        round_badge(fr, lt, "ROUND 1 · 올해 성적표")
        card(fr, 566, "서울 연립·다세대 +8.25% (1~10월)", LDC, (50, 15, 10), clamp01((lt - 0.2) / 0.15), 44)
        card(fr, 651, "10월: 서울 빌라 0.85% > 서울 아파트 0.54%", LDC, (50, 15, 10), clamp01((lt - dk * 0.35) / 0.15), 42)
        card(fr, 736, "경기 아파트 +6.21% (1~10월)", EXC, (10, 25, 60), clamp01((lt - dk * 0.62) / 0.15), 44)
        for i, (tc, tx) in enumerate(zip(T_C, ["+8.25%!", "아파트 추월!", "서울 입지!"])):
            dmg(fr, t, tc + 0.03, tx, WX - 40, 830 + i * 70, (255, 180, 160), 64, rise=0)
        note(fr, "※ 한국부동산원 2026년 1~10월 누적 매매가격 · 서울 아파트는 같은 기간 +8.90%", clamp01((lt - 0.3) / 0.3))
    elif k == 2:
        round_badge(fr, lt, "ROUND 2 · 경기 아파트의 반격")
        card(fr, 566, "5억이면 경기 외곽 84㎡ · 방 3개 국민평형", EXC, (10, 25, 60), clamp01((lt - 0.2) / 0.15), 44)
        card(fr, 651, "주차 · 커뮤니티 · 조경 · 대단지", EXC, (10, 25, 60), clamp01((lt - dk * 0.35) / 0.15), 44)
        card(fr, 736, "거래 수요가 넓어 팔 때 쉬움 (환금성)", EXC, (10, 25, 60), clamp01((lt - dk * 0.62) / 0.15), 44)
        for i, (tl, tx) in enumerate(zip(T_L2, ["방 3개!", "환금성!"])):
            dmg(fr, t, tl + 0.03, tx, JX + 60, 880, (170, 210, 255), 76, rise=20)
        note(fr, "※ 동탄·광명 등 경기 핵심지는 국민평형 20억 넘어요 → 5억은 경기 외곽 기준", clamp01((lt - 0.3) / 0.3))
    elif k == 3:
        round_badge(fr, lt, "ROUND 3 · 규제 & 리스크")
        card(fr, 566, "서울 토허구역: 아파트만 허가 · 일반 빌라는 제외", (200, 80, 80), (50, 10, 10), clamp01((lt - 0.2) / 0.15), 42)
        card(fr, 651, "→ 서울 주택 거래 3채 중 1채가 빌라 (수요 이동)", LDC, (50, 15, 10), clamp01((lt - dk * 0.3) / 0.15), 42)
        card(fr, 736, "빌라: 환금성 낮음 · 경기: 지역별 공급 과잉", (200, 80, 80), (50, 10, 10), clamp01((lt - dk * 0.55) / 0.15), 42)
        note(fr, "※ 10·15 대책 토지거래허가구역(2026년 12월 31일까지, 연장 여부 연말 결정)\\n※ 빌라는 전세사기 여파로 전세 수요가 약해 세입자 구하기·매도가 어려울 수 있어요", clamp01((lt - 0.3) / 0.3))
    elif k == 4:
        e = ease_out(lt / 0.3)
        rrect(fr, (50, 400 + (1 - e) * 60, 1030, 990), 36, (10, 10, 14, int(238 * e)), GOLD[1] + (int(255 * e),), 5)
        badge(fr, "심판 판정: 박빙!", W / 2, 465, 44, (160, 20, 30), WHITE, e)
        rows = [("서울 입지 · 출퇴근", "서울 빌라", LDC, 0.3), ("재개발 기대 (모아타운 등)", "서울 빌라", LDC, dk * 0.3),
                ("넓은 집 · 주차 · 커뮤니티", "경기 아파트", EXC, dk * 0.55), ("팔 때 쉬운 환금성", "경기 아파트", EXC, dk * 0.75)]
        for i, (a_, b_, col, t0) in enumerate(rows):
            if lt < t0: continue
            y = 560 + i * 100
            rrect(fr, (80, y - 42, 1000, y + 42), 22, col + (60,), col + (255,), 3)
            im1 = text_img(a_, 38, fill=WHITE)
            fr.alpha_composite(im1, (100, int(y - im1.height / 2)))
            im2 = text_img(b_, 44, fill=WHITE, stroke=4, stroke_fill=INK)
            paste(fr, im2, 990 - im2.width / 2, y, pop(lt, t0), 1)
        note(fr, "※ 재개발은 사업 지연·무산 위험도 함께 · 같은 5억도 단지·노선·입지에 따라 결과는 천차만별 · 투자 권유 아님", clamp01((lt - 0.5) / 0.3))
    elif k == 5:
        paste(fr, text_img("당신의 선택은?", 130, glow=(255, 190, 80)), W / 2, 500, pop(lt, 0), 1)
        for i, (num, x, col) in enumerate((("1", JX, LDC), ("2", WX, EXC))):
            t0 = 0.4 + i * 0.25
            if lt > t0:
                star_burst(fr, x, 680, 100, col, 1, n=10, rot=lt * 1.5 * (1 if i else -1))
                paste(fr, text_img(num, 130, fill=WHITE, stroke=7, stroke_fill=INK), x, 675, pop(lt, t0) * (1 + 0.07 * math.sin(lt * 9 + i * 3)), 1)
                paste(fr, emoji("🏘️" if i == 0 else "🏢", 96), x + 120, 620, pop(lt, t0 + 0.15), 1, rot=12 * math.sin(lt * 6 + i))
        if lt > 0.9:
            badge(fr, "번호 + 이유 댓글로!", W / 2, 820, 58, (160, 20, 30), WHITE, 1)

''')
rep('drop_blocks(fr, t, T_TX, jx, CY - 220, "부가세", (200, 40, 50))', 'drop_blocks(fr, t, T_TX, jx, CY - 210, "환금성", (200, 40, 50))')
rep('drop_blocks(fr, t, T_TX, wx, CY - 250, "세금", (200, 40, 50))', 'drop_blocks(fr, t, T_TX, wx, CY - 290, "공급과잉", (200, 40, 50))')
rep('impact(fr, t, T_TX, jx, CY - 210, (255, 90, 60))', 'impact(fr, t, T_TX, jx, CY - 200, (255, 90, 60))')
rep('impact(fr, t, T_TX, wx, CY - 240, (255, 90, 60))', 'impact(fr, t, T_TX, wx, CY - 280, (255, 90, 60))')
s = s.replace('mix20.wav', 'mix22.wav').replace('reel20.mp4', 'reel22.mp4').replace('p20_{s}', 'p22_{s}')
assert '"gold"' not in s and '금 투자' not in s, [l for l in s.split('\n') if '금 투자' in l][:3]
open('render22.py', 'w').write(s)
