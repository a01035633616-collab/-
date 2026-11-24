s = open('render19.py').read()
def replace_block(start, end, new):
    global s
    a = s.index(start); b = s.index(end, a)
    s = s[:a] + new + s[b:]
def rep(a, b):
    global s
    assert a in s, a[:80]; s = s.replace(a, b)

rep('f"{D}/g10/n{i}.wav"', 'f"{D}/g12/n{i}.wav"')
rep('LDC = (80, 200, 255)     # 나스닥100 (cyan)', 'LDC = (255, 160, 40)     # 비트코인 (orange)')
# coin body instead of monitor
replace_block('    else:               # nasdaq: monitor (chart drawn after flip)', '    face_col = WHITE if kind == "nas" else INK', '''    else:               # bitcoin: big gold coin
        d.ellipse(R(cx - 178, 115, cx + 178, 471), fill=(190, 120, 20), outline=INK, width=8 * s)
        cm = Image.new("L", (Wc, Hc), 0)
        ImageDraw.Draw(cm).ellipse(R(cx - 160, 125, cx + 160, 445), fill=255)
        im.alpha_composite(shaded_fill(cm, (255, 220, 110), (235, 150, 30)))
        d = ImageDraw.Draw(im)
        d.ellipse(R(cx - 160, 125, cx + 160, 445), outline=(170, 100, 15), width=6 * s)
        d.ellipse(R(cx - 135, 150, cx + 135, 420), outline=(255, 235, 170), width=4 * s)
        for a_ in range(0, 360, 12):   # ridged edge
            ang = math.radians(a_)
            x1, y1 = cx + 170 * math.cos(ang), 293 + 170 * math.sin(ang)
            x2, y2 = cx + 160 * math.cos(ang), 285 + 160 * math.sin(ang)
            d.line(R(x1, y1, x2, y2), fill=(160, 95, 15), width=3 * s)
        d.arc(R(cx - 140, 140, cx + 40, 300), 200, 260, fill=(255, 250, 220), width=8 * s)
        plate, ey = "비트코인", 300
''')
rep('    face_col = WHITE if kind == "nas" else INK', '    face_col = INK')
# post-flip: B symbol on top of coin (instead of chart/AI chip)
replace_block('    if kind == "nas":   # rising chart + AI chip', '    d.rounded_rectangle(R(cx - 112, 412 if kind == "apt" else 400', '''    if kind == "btc":   # bitcoin "B" mark (after flip so it reads correctly)
        d.line(R(cx - 14, 135, cx - 14, 158), fill=(150, 85, 10), width=6 * s)
        d.line(R(cx + 10, 135, cx + 10, 158), fill=(150, 85, 10), width=6 * s)
        d.text((cx * s, 190 * s), "B", font=font(62 * s), fill=(150, 85, 10), anchor="mm")
        d.line(R(cx - 14, 222, cx - 14, 242), fill=(150, 85, 10), width=6 * s)
        d.line(R(cx + 10, 222, cx + 10, 242), fill=(150, 85, 10), width=6 * s)
''')
rep('d.rounded_rectangle(R(cx - 112, 412 if kind == "apt" else 400, cx + 112, 466 if kind == "apt" else 452)',
    'd.rounded_rectangle(R(cx - 112, 412, cx + 112, 466)')
rep('d.text((cx * s, (439 if kind == "apt" else 426) * s), plate, font=font(40 * s), fill=INK, anchor="mm")',
    'd.text((cx * s, 439 * s), plate, font=font(40 * s), fill=INK, anchor="mm")')
s = s.replace('"nas"', '"btc"')
rep('"부동산 링  EP.10"', '"부동산 링  EP.12"')
rep('((0, av, "나스닥100", LDC), (1, sv, "서울 아파트", EXC))', '((0, av, "비트코인", LDC), (1, sv, "서울 아파트", EXC))')
replace_block('T_C = [S[1][0]', 'def last_hit', '''T_C = [S[1][0] + dur(1) * f for f in (0.35, 0.55, 0.85)]   # 비트코인 combo -> 아파트
T_A2 = [S[2][0] + dur(2) * f for f in (0.35, 0.78)]          # 아파트 반격 -> 비트코인
T_LV = S[3][0] + dur(3) * 0.5                                # 현실 체크 blocks -> 둘 다
T_FOLLOW = S[5][0] + dur(5) * 0.5
T_TAP = S[5][1] + 0.15
LAND_PUNCH = T_C
EXEC_PUNCH = T_A2
ALL_HITS = LAND_PUNCH + EXEC_PUNCH + [T_LV]

def hp_at(t):
    l, e = 100.0, 100.0   # l = 비트코인, e = 아파트
    for tc in T_C: e -= 14 * ease_out((t - tc) / 0.25)
    l -= 24 * ease_out((t - T_A2[0]) / 0.3)
    l -= 18 * ease_out((t - T_A2[1]) / 0.3)
    e -= 10 * ease_out((t - T_LV) / 0.35)
    l -= 10 * ease_out((t - T_LV) / 0.35)
    return l, e

''')
replace_block('CAPS = [', 'def caption', '''CAPS = [
    "현금 5억, 비트코인 vs 서울 아파트",
    "R1 지난 10년 실제: 비트코인 연 50%대·약 70배↑ vs 아파트 약 2~2.8배",
    "R2 아파트의 반격: 비트코인 고점 대비 -55%↑ · 올해 서울 아파트 +8.9%",
    "R3 현실 체크: 비트코인 -84%·-77% 폭락 경험 · 5억은 서울 평균 집값의 1/3",
    "지난 10년은 비트코인 압승 · 잃어도 되는 돈이면 비트코인, 살 집·안정이면 아파트",
    "1 비트코인 · 2 서울 아파트, 번호+이유 댓글로!",
]

''')
rep('paste(fr, text_img("현금 5억, 10년 뒤?", 88, glow=(255, 190, 80)), W / 2, 285, pop(lt, 0.0), clamp01(lt / 0.1))',
    'paste(fr, text_img("현금 5억, 10년 뒤?", 88, glow=(255, 190, 80)), W / 2, 285, pop(lt, 0.0), clamp01(lt / 0.1))')
rep('c0, c1, edge = (15, 70, 120), (5, 20, 40), LDC', 'c0, c1, edge = (130, 70, 10), (40, 20, 4), LDC')
rep('paste(fr, text_img("나스닥100", 80, fill=WHITE, stroke=5, stroke_fill=INK), cx, 530, 1, 1)',
    'paste(fr, text_img("비트코인", 80, fill=WHITE, stroke=5, stroke_fill=INK), cx, 530, 1, 1)')
rep('paste(fr, text_img("5억", 160, fill=(180, 235, 255), stroke=6, stroke_fill=INK, glow=LDC), cx, 690, pop(lt, 0.3), 1)',
    'paste(fr, text_img("5억", 160, fill=(255, 220, 150), stroke=6, stroke_fill=INK, glow=LDC), cx, 690, pop(lt, 0.3), 1)')
rep('subs = ("전액 ETF 투자", "미국 기술주 100개")', 'subs = ("전액 비트코인", "24시간 거래")')
rep('subs = ("+ 대출 5억", "10억 아파트 매수")', 'subs = ("5억 현금 매수", "실물 · 실거주")')
rep('paste(fr, text_img("누가 더 부자?", 140,', 'paste(fr, text_img("누가 더 벌까?", 140,')
rep('"※ 과거 수익률은 미래를 보장하지 않아요 · 2016년 말 → 2026년 10~11월 실제 기록으로 시뮬레이션"',
    '"※ 과거 수익률은 미래를 보장하지 않아요 · 2016년 말 → 2026년 11월 실제 기록 기준"')
replace_block('def overlay(fr, t, k):', '_av = {}', '''def overlay(fr, t, k):
    lt = t - S[k][0]; dk = dur(k)
    if k == 1:
        round_badge(fr, lt, "ROUND 1 · 지난 10년 실제 기록")
        card(fr, 566, "비트코인 10년 연평균 약 56~71% → 약 70배↑", LDC, (50, 28, 4), clamp01((lt - 0.2) / 0.15), 42)
        card(fr, 651, "서울 아파트 10년 약 2~2.8배 → 5억이 약 10~14억", EXC, (50, 35, 8), clamp01((lt - dk * 0.5) / 0.15), 42)
        card(fr, 736, "원본 이미지의 '비트코인 연 16.8%'는 크게 과소평가!", (200, 80, 80), (50, 10, 10), clamp01((lt - dk * 0.75) / 0.15), 40)
        for i, (tc, tx) in enumerate(zip(T_C, ["연 50%대!", "약 70배!", "압도적!"])):
            dmg(fr, t, tc + 0.03, tx, WX - 40, 830 + i * 70, (255, 200, 90), 64, rise=0)
        note(fr, "※ 비트코인 10년 연평균은 측정 기간에 따라 약 56~71% (2016년 약 700달러대 → 현재 약 5.6만 달러)\\n※ 아파트: KB 평균가 ×2.8 · 지수 기준 약 ×2 (2016말→2026.10)", clamp01((lt - 0.3) / 0.3))
    elif k == 2:
        round_badge(fr, lt, "ROUND 2 · 아파트의 반격")
        card(fr, 566, "비트코인 최고 약 12.6만 달러(2025.10) → 약 5.6만 달러", LDC, (50, 28, 4), clamp01((lt - 0.2) / 0.15), 40)
        card(fr, 651, "고점 대비 -55~60% → 고점에 산 5억은 약 2억대", LDC, (50, 28, 4), clamp01((lt - dk * 0.35) / 0.15), 42)
        card(fr, 736, "올해 서울 아파트 +8.9% (1~10월)", EXC, (50, 35, 8), clamp01((lt - dk * 0.7) / 0.15), 44)
        for i, (ta, tx) in enumerate(zip(T_A2, ["반토막!", "+8.9%!"])):
            dmg(fr, t, ta + 0.03, tx, JX + 60, 880, (255, 210, 120), 76, rise=20)
        note(fr, "※ 비트코인 2026년 11월 22일 5.6만 달러 아래 · 연준 금리 인상·ETF 자금 유출 영향\\n※ 서울 아파트: 한국부동산원 2026년 1~10월 누적", clamp01((lt - 0.3) / 0.3))
    elif k == 3:
        round_badge(fr, lt, "ROUND 3 · 현실 체크")
        card(fr, 566, "비트코인 폭락 역사: 2018년 -84% · 2022년 -77%", LDC, (50, 28, 4), clamp01((lt - 0.2) / 0.15), 42)
        card(fr, 651, "가상자산 과세(22%): 2029년으로 2년 유예 추진", LDC, (50, 28, 4), clamp01((lt - dk * 0.35) / 0.15), 42)
        card(fr, 736, "아파트: 5억은 서울 평균 아파트값(16.35억)의 약 1/3", EXC, (50, 35, 8), clamp01((lt - dk * 0.65) / 0.15), 40)
        note(fr, "※ 과세: 정부 2026년 11월 발표(2027→2029년, 국회 입법 필요), 연 250만 원 공제 후 22%\\n※ 서울 평균: KB 2026년 10월 · 5억이면 서울 외곽 소형·구축 위주", clamp01((lt - 0.3) / 0.3))
    elif k == 4:
        e = ease_out(lt / 0.3)
        rrect(fr, (50, 400 + (1 - e) * 60, 1030, 990), 36, (10, 10, 14, int(238 * e)), GOLD[1] + (int(255 * e),), 5)
        badge(fr, "심판 판정", W / 2, 465, 44, (160, 20, 30), WHITE, e)
        rows = [("✓ 지난 10년 (실제)", "비트코인 압승", LDC, 0.3), ("조건", "반토막을 견딜 수 있나?", (200, 80, 80), dk * 0.3),
                ("잃어도 되는 돈이면", "비트코인", LDC, dk * 0.6), ("살 집 · 안정이 먼저면", "서울 아파트", EXC, dk * 0.78)]
        for i, (a_, b_, col, t0) in enumerate(rows):
            if lt < t0: continue
            y = 560 + i * 100
            rrect(fr, (80, y - 42, 1000, y + 42), 22, col + (60,), col + (255,), 3)
            im1 = text_img(a_, 38, fill=WHITE)
            fr.alpha_composite(im1, (100, int(y - im1.height / 2)))
            im2 = text_img(b_, 44 if len(b_) < 8 else 36, fill=WHITE, stroke=4, stroke_fill=INK)
            paste(fr, im2, 990 - im2.width / 2, y, pop(lt, t0), 1)
        note(fr, "※ 앞으로 10년은 아무도 몰라요 · 과거 수익률은 미래를 보장하지 않음 · 투자 권유 아님", clamp01((lt - 0.5) / 0.3))
    elif k == 5:
        paste(fr, text_img("당신의 선택은?", 130, glow=(255, 190, 80)), W / 2, 500, pop(lt, 0), 1)
        for i, (num, x, col) in enumerate((("1", JX, LDC), ("2", WX, EXC))):
            t0 = 0.4 + i * 0.25
            if lt > t0:
                star_burst(fr, x, 680, 100, col, 1, n=10, rot=lt * 1.5 * (1 if i else -1))
                paste(fr, text_img(num, 130, fill=WHITE, stroke=7, stroke_fill=INK), x, 675, pop(lt, t0) * (1 + 0.07 * math.sin(lt * 9 + i * 3)), 1)
                paste(fr, emoji("🪙" if i == 0 else "🏙️", 96), x + 120, 620, pop(lt, t0 + 0.15), 1, rot=12 * math.sin(lt * 6 + i))
        if lt > 0.9:
            badge(fr, "번호 + 이유 댓글로!", W / 2, 820, 58, (160, 20, 30), WHITE, 1)

''')
rep('drop_blocks(fr, t, T_LV, jx, CY - 240, "환율", (40, 90, 220))', 'drop_blocks(fr, t, T_LV, jx, CY - 240, "폭락", (40, 90, 220))')
rep('drop_blocks(fr, t, T_LV, wx, CY - 290, "이자", (200, 40, 50))', 'drop_blocks(fr, t, T_LV, wx, CY - 290, "5억 부족", (200, 40, 50))')
s = s.replace('mix19.wav', 'mix21.wav').replace('reel19.mp4', 'reel21.mp4').replace('p19_{s}', 'p21_{s}')
assert '나스닥' not in s.replace('# 나스닥', ''), [l for l in s.split('\n') if '나스닥' in l][:5]
open('render21.py', 'w').write(s)
