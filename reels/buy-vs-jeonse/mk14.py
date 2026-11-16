s = open('render13.py').read()
def cut(start, end):
    """return (before, after) removing text from marker start up to marker end (end kept)."""
    a = s.index(start); b = s.index(end, a)
    return s[:a], s[b:]
def replace_block(start, end, new):
    global s
    a = s.index(start); b = s.index(end, a)
    s = s[:a] + new + s[b:]
def rep(a, b):
    global s
    assert a in s, a[:80]; s = s.replace(a, b)

rep('f"{D}/g4/n{i}.wav"', 'f"{D}/g5/n{i}.wav"')
rep('LDC = (225, 120, 80)     # 건물주 (brick)', 'LDC = (240, 185, 70)     # 매매 (gold)')
rep('EXC = (90, 150, 255)     # 대기업 임원 (navy/blue)', 'EXC = (110, 190, 255)    # 전세 (sky blue)')
replace_block('T_C = [S[1][0]', 'def last_hit', '''T_C = [S[1][0] + dur(1) * f for f in (0.45, 0.62, 0.8)]    # 전세 combo -> 매매 (초기자금)
T_UP = S[2][0] + dur(2) * 0.45                               # 매매 상승 펀치 -> 전세
T_DN = S[2][0] + dur(2) * 0.88                               # 2022 하락 blocks -> 매매
T_JS = S[3][0] + dur(3) * 0.4                                # 매매 펀치(전셋값 상승) -> 전세
T_BZ = S[3][0] + dur(3) * 0.82                               # 보증금 리스크 blocks -> 전세
T_FC = S[4][0] + dur(4) * 0.8                                # 예측 stamp
T_FOLLOW = S[6][0] + dur(6) * 0.5
T_TAP = S[6][1] + 0.15
LAND_PUNCH = [T_UP, T_JS]        # 매매 punches
EXEC_PUNCH = T_C                 # 전세 punches
ALL_HITS = LAND_PUNCH + EXEC_PUNCH + [T_DN, T_BZ]

def hp_at(t):
    l, e = 100.0, 100.0   # l = 매매, e = 전세
    for tc in T_C: l -= 14 * ease_out((t - tc) / 0.25)
    e -= 25 * ease_out((t - T_UP) / 0.35)
    l -= 10 * ease_out((t - T_DN) / 0.35)
    e -= 15 * ease_out((t - T_JS) / 0.35)
    e -= 12 * ease_out((t - T_BZ) / 0.35)
    return l, e

''')
rep('ts = EXEC_PUNCH + [T_R2] if who == "l" else LAND_PUNCH + [T_R1]', 'ts = EXEC_PUNCH + [T_DN] if who == "l" else LAND_PUNCH + [T_BZ]')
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
        d.ellipse(R(cx + lx - 34, 558, cx + lx - 4, 572), fill=(90, 90, 110))
    if kind == "buy":
        body0, body1, roof0, roof1 = (255, 230, 150), (215, 160, 60), (230, 70, 60), (160, 35, 30)
    else:
        body0, body1, roof0, roof1 = (220, 240, 255), (130, 180, 230), (120, 130, 150), (70, 80, 100)
    # chimney
    d.rectangle(R(cx + 75, 90, cx + 118, 175), fill=roof1, outline=INK, width=6 * s)
    # body
    bm = Image.new("L", (Wc, Hc), 0)
    ImageDraw.Draw(bm).rounded_rectangle(R(cx - 150, 205, cx + 150, 525), 26 * s, fill=255)
    im.alpha_composite(shaded_fill(bm, body0, body1))
    d = ImageDraw.Draw(im)
    d.rounded_rectangle(R(cx - 150, 205, cx + 150, 525), 26 * s, outline=INK, width=8 * s)
    # roof
    rm = Image.new("L", (Wc, Hc), 0)
    pts = R(cx - 195, 225, cx, 55, cx + 195, 225)
    ImageDraw.Draw(rm).polygon(pts, fill=255)
    im.alpha_composite(shaded_fill(rm, roof0, roof1))
    d = ImageDraw.Draw(im)
    d.line(list(pts) + [pts[0], pts[1]], fill=INK, width=8 * s, joint="curve")
    d.line(R(cx - 160, 205, cx - 10, 72), fill=(255, 255, 255, 120), width=4 * s)
    if kind == "buy":   # gold crown on roof peak = "내 집"
        d.polygon(R(cx - 40, 62, cx - 40, 18, cx - 20, 40, cx, 10, cx + 20, 40, cx + 40, 18, cx + 40, 62), fill=(255, 215, 60), outline=INK)
        plate, ey = "매매", 285
    else:               # key tag hanging from roof = "전세"
        d.line(R(cx - 120, 205, cx - 150, 280), fill=INK, width=4 * s)
        d.ellipse(R(cx - 190, 270, cx - 140, 320), fill=(200, 200, 210), outline=INK, width=5 * s)
        d.ellipse(R(cx - 175, 285, cx - 155, 305), fill=body1, outline=INK, width=3 * s)
        d.rectangle(R(cx - 170, 318, cx - 160, 380), fill=(200, 200, 210), outline=INK, width=3 * s)
        d.rectangle(R(cx - 160, 350, cx - 145, 360), fill=(200, 200, 210), outline=INK, width=3 * s)
        d.rectangle(R(cx - 160, 368, cx - 148, 378), fill=(200, 200, 210), outline=INK, width=3 * s)
        plate, ey = "전세", 285
    if face == "hurt":
        for ex in (-52, 52):
            for sg in (1, -1):
                d.line(R(cx + ex - 22, ey - 22 * sg, cx + ex + 22, ey + 22 * sg), fill=INK, width=11 * s)
        d.ellipse(R(cx - 22, ey + 48, cx + 22, ey + 92), fill=(90, 15, 20), outline=INK, width=5 * s)
        d.ellipse(R(cx + 92, ey - 50, cx + 114, ey - 20), fill=(120, 200, 255))
    elif face == "happy":
        for ex in (-52, 52):
            d.arc(R(cx + ex - 28, ey - 20, cx + ex + 28, ey + 30), 200, 340, fill=INK, width=11 * s)
        d.chord(R(cx - 48, ey + 36, cx + 48, ey + 100), 0, 180, fill=(90, 15, 20), outline=INK, width=5 * s)
    else:
        for ex in (-52, 52):
            d.ellipse(R(cx + ex - 27, ey - 22, cx + ex + 27, ey + 30), fill=WHITE, outline=INK, width=5 * s)
            px = cx + ex + 8
            d.ellipse(R(px - 12, ey - 2, px + 12, ey + 22), fill=INK)
            d.ellipse(R(px - 6, ey + 1, px, ey + 7), fill=WHITE)
            sg = 1 if ex < 0 else -1
            d.line(R(cx + ex - 33, ey - 40 - 12 * sg, cx + ex + 33, ey - 40 + 12 * sg), fill=INK, width=12 * s)
        if kind == "buy":
            d.arc(R(cx - 40, ey + 36, cx + 40, ey + 86), 20, 160, fill=INK, width=9 * s)
        else:
            d.chord(R(cx - 34, ey + 44, cx + 34, ey + 88), 0, 180, fill=(90, 15, 20), outline=INK, width=5 * s)
    for ex in (-100, 100):
        d.ellipse(R(cx + ex - 18, ey + 46, cx + ex + 18, ey + 66), fill=(255, 130, 130, 140))
    if facing < 0: im = im.transpose(Image.FLIP_LEFT_RIGHT)
    d = ImageDraw.Draw(im)
    d.rounded_rectangle(R(cx - 90, 422, cx + 90, 474), 14 * s, fill=(255, 255, 255, 240), outline=INK, width=4 * s)
    d.text((cx * s, 448 * s), plate, font=font(42 * s), fill=INK, anchor="mm")
    im = im.resize((520, 640), Image.LANCZOS)
    _char[key] = im
    return im

''')
rep('"부동산 링  EP.4"', '"부동산 링  EP.5"')
rep('((0, av, "건물주", LDC), (1, sv, "대기업 임원", EXC))', '((0, av, "매매 (집 사기)", LDC), (1, sv, "전세 살기", EXC))')
replace_block('CAPS = [', 'def caption', '''CAPS = [
    "서울 13억 아파트, 살까? 6.5억 전세 살까?",
    "R1 초기 자금: 매매 내 돈 약 7.4억 + 이자 연 약 2,930만",
    "R2 실제 기록: 올해 서울 아파트 +8.9% vs 2022년 -4.9%",
    "R3 전세의 약점: 전셋값 39개월 연속 상승 · 보증금 리스크",
    "R4 앞으로(예측): 집값 연 3.4% 넘게 오르면 매매, 아니면 전세",
    "오래 살고 오른다고 믿으면 매매 · 금리 무섭고 유연하게 살면 전세",
    "1 매매 · 2 전세, 번호+이유 댓글로!",
]

''')
replace_block('def intro(fr, t):', 'def fighters(fr, t, k):', '''def intro(fr, t):
    lt = t - S[0][0]
    e = ease_out(lt / 0.35)
    paste(fr, text_img("서울 중위 아파트 기준", 80, glow=(255, 190, 80)), W / 2, 285, pop(lt, 0.0), clamp01(lt / 0.1))
    if lt > 0.5:
        badge(fr, "집 사기 vs 전세 살기", W / 2, 385, 40, (160, 20, 30), WHITE, clamp01((lt - 0.5) / 0.15))
    for side in (0, 1):
        off = (1 - e) * (-W if side == 0 else W)
        if side == 0:
            poly = [(0 + off, 430), (W / 2 + 90 + off, 430), (W / 2 - 90 + off, 1390), (0 + off, 1390)]
            c0, c1, edge = (130, 90, 25), (40, 26, 8), LDC
        else:
            poly = [(W / 2 + 90 + off, 430), (W + off, 430), (W + off, 1390), (W / 2 - 90 + off, 1390)]
            c0, c1, edge = (30, 70, 130), (8, 20, 45), EXC
        m = Image.new("L", (W, H), 0); ImageDraw.Draw(m).polygon(poly, fill=235)
        g = vgrad(W, H, c0, c1).convert("RGBA"); g.putalpha(m); fr.alpha_composite(g)
        lay = Image.new("RGBA", (W, H), (0, 0, 0, 0))
        ImageDraw.Draw(lay).line(poly + [poly[0]], fill=edge + (255,), width=6); fr.alpha_composite(lay)
        cx = (285 if side == 0 else 795) + off
        if side == 0:
            paste(fr, text_img("매매", 84, fill=WHITE, stroke=5, stroke_fill=INK), cx, 530, 1, 1)
            paste(fr, text_img("13억", 160, glow=(255, 190, 80)), cx, 690, pop(lt, 0.3), 1)
            subs = ("내 돈 약 7.4억", "+ 대출 6억")
        else:
            paste(fr, text_img("전세", 84, fill=WHITE, stroke=5, stroke_fill=INK), cx, 530, 1, 1)
            paste(fr, text_img("6.5억", 150, fill=(200, 230, 255), stroke=6, stroke_fill=INK, glow=EXC), cx, 690, pop(lt, 0.55), 1)
            subs = ("전세가율 약 50%", "남는 돈 약 0.9억")
        paste(fr, text_img(subs[0], 44, fill=(235, 235, 235)), cx, 830, 1, clamp01((lt - 0.7) / 0.2))
        paste(fr, text_img(subs[1], 44, fill=(235, 235, 235)), cx, 888, 1, clamp01((lt - 0.8) / 0.2))
        if lt > 0.9:
            fighter(fr, cx, 1180, "buy" if side == 0 else "rent", "angry", 1 if side == 0 else -1, 0, 0.45 * pop(lt, 0.9 + side * 0.1))
    tq = dur(0) * 0.55
    if 0.45 < lt < tq + 0.15:
        va = 1 - clamp01((lt - tq) / 0.15)
        star_burst(fr, W / 2, 1010, 110 * va, RED, 1, n=10, rot=lt * 2, outline=WHITE)
        paste(fr, text_img("VS", 110, fill=WHITE, stroke=6, stroke_fill=INK), W / 2, 1005, pop(lt, 0.45) * va, 1)
    if lt > tq:
        sh = math.sin(lt * 40) * 6 if lt - tq < 0.3 else 0
        paste(fr, text_img("지금 누가 유리?", 130, fill=WHITE, stroke=10, stroke_fill=RED, glow=(255, 40, 40)), W / 2 + sh, 1030,
              pop(lt, tq) * (1 + 0.04 * math.sin(lt * 12)), 1, rot=-4)
    note(fr, "※ KB 2026.10 서울 아파트 중위 매매가 약 13.2억 · 전세가율 약 50% · 같은 현금 약 7.4억으로 비교", clamp01((lt - 1) / 0.3))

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
    if k == 1 and t > T_C[2] + 0.5: ef = "happy"
    if k == 2 and T_UP + 0.5 < t < T_DN - 0.2: lf = "happy"
    if k == 6: lf = ef = "happy"
    lsh = (random.uniform(-14, 14) if ll < 0.25 else 0) - 40 * max(0, 1 - ll / 0.3)
    esh = (random.uniform(-14, 14) if le < 0.25 else 0) + 40 * max(0, 1 - le / 0.3)
    fighter(fr, jx + lsh, CY + bob, "buy", lf, +1, lp, 1.0, rot=(7 if ll < 0.3 else 0))
    fighter(fr, wx + esh, CY - bob, "rent", ef, -1, ep, 1.0, rot=(-7 if le < 0.3 else 0))
    for te in LAND_PUNCH: impact(fr, t, te, WX - 150, CY - 20)
    for te in EXEC_PUNCH: impact(fr, t, te, JX + 150, CY - 20)
    impact(fr, t, T_DN, jx, CY - 200, (255, 90, 60))
    impact(fr, t, T_BZ, wx, CY - 200, (255, 90, 60))
    drop_blocks(fr, t, T_DN, jx, CY - 210, "하락", (60, 110, 220))
    drop_blocks(fr, t, T_BZ, wx, CY - 210, "보증금", (220, 40, 50))

''')
replace_block('def overlay(fr, t, k):', '_av = {}', '''FORE = (130, 70, 200)

def card(fr, y, txt, col, bg, a, sz=44, scale=1.0):
    rrect(fr, (70, y - 36, 1010, y + 36), 20, bg + (int(220 * a),), col + (int(255 * a),), 3)
    im = text_img(txt, sz, fill=WHITE)
    if im.width > 920: im = im.resize((920, int(im.height * 920 / im.width)), Image.LANCZOS)
    paste(fr, im, W / 2, y, scale, a)

def overlay(fr, t, k):
    lt = t - S[k][0]; dk = dur(k)
    if k == 1:
        round_badge(fr, lt, "ROUND 1 · 초기 자금")
        card(fr, 566, "매매  내 돈 약 7.4억 (취득세 포함) + 대출 6억", LDC, (50, 35, 8), clamp01((lt - 0.3) / 0.15), 42)
        card(fr, 651, "이자 연 약 2,930만 · 주담대 금리 4.88%", LDC, (50, 35, 8), clamp01((lt - dk * 0.3) / 0.15), 44)
        for i, (tc, tx) in enumerate(zip(T_C, ["현금 7.4억!", "이자 연 3천!", "14년 만 최고 금리!"])):
            dmg(fr, t, tc + 0.03, tx, JX + 40, 770 + i * 90, RED, 60 + i * 4, rise=0)
        note(fr, "※ 규제지역 15억 이하 주담대 최대 6억(DSR 40% 별도) · 취득세 약 3.3%\\n※ 주담대 금리 4.88%: 한국은행 2026년 9월 신규취급 (2012년 4월 이후 최고)", clamp01((lt - 0.3) / 0.3))
    elif k == 2:
        round_badge(fr, lt, "ROUND 2 · 실제 기록")
        card(fr, 566, "2026년 1~10월 서울 아파트 +8.9% → 13억 집 약 +1.16억", LDC, (50, 35, 8), clamp01((lt - 0.3) / 0.15), 40)
        card(fr, 651, "2022년 서울 아파트 -4.9% → 13억 집 약 -6,400만", (90, 140, 230), (10, 25, 60), clamp01((lt - dk * 0.62) / 0.15), 40)
        dmg(fr, t, T_UP + 0.05, "+1억 상승!", WX - 30, 830, (255, 210, 80), 84, rise=40)
        note(fr, "※ 한국부동산원 서울 아파트 매매가격 변동률 (2022년: 직방의 부동산원 통계 분석)", clamp01((lt - 0.3) / 0.3))
    elif k == 3:
        round_badge(fr, lt, "ROUND 3 · 전세의 약점")
        card(fr, 566, "서울 아파트 전셋값 39개월 연속 상승 (평균 약 7.29억)", EXC, (10, 30, 60), clamp01((lt - 0.2) / 0.15), 40)
        card(fr, 651, "올해 전세 상승률 8.35% > 매매 8.31% (10월 초)", EXC, (10, 30, 60), clamp01((lt - dk * 0.3) / 0.15), 42)
        dmg(fr, t, T_JS + 0.05, "전셋값 폭등!", JX + 60, 830, (255, 210, 80), 80, rise=40)
        note(fr, "※ KB 2026년 10월 / 한국부동산원 주간 누적 · 전세보증보험 가입은 필수!", clamp01((lt - 0.3) / 0.3))
    elif k == 4:
        a = clamp01(lt / 0.15)
        rrect(fr, (70, 418, 1010, 470), 16, FORE + (int(235 * a),))
        paste(fr, text_img("ROUND 4 · 앞으로의 전망   ⚠ 예측", 40, fill=WHITE, shadow=False), W / 2, 444, 1, a)
        a1 = clamp01((lt - 0.2) / 0.15)
        paste(fr, text_img("손익분기: 집값 연 약 3.4%", 74, glow=(255, 190, 80)), W / 2, 545, pop(lt, 0.2), a1)
        paste(fr, text_img("이상 오르면 → 매매 승   |   못 오르면 → 전세 승", 40, fill=WHITE, stroke=3, stroke_fill=INK), W / 2, 625, 1, clamp01((lt - dk * 0.3) / 0.15))
        a3 = clamp01((lt - dk * 0.5) / 0.15)
        paste(fr, text_img("↑ 2027 서울 입주 적정치의 1/3   ↓ 고금리·대출규제·상승폭 둔화", 36, fill=(230, 210, 255), stroke=3, stroke_fill=INK), W / 2, 690, 1, a3)
        if t > T_FC:
            paste(fr, text_img("예측은 예측일 뿐!", 110, fill=WHITE, stroke=9, stroke_fill=FORE, glow=FORE), W / 2, 860,
                  pop(t, T_FC) * (1 + 0.03 * math.sin(t * 12)), 1, rot=-5)
        note(fr, "※ 5년 기준: 13억 매매(대출 6억·4.88%·취득세 3.3%·보유세 연 250만·매도비 0.5%)\\n※ vs 6.5억 전세 + 남는 돈과 아낀 이자를 예금 3.5%로 운용", clamp01((lt - 0.3) / 0.3))
    elif k == 5:
        e = ease_out(lt / 0.3)
        rrect(fr, (50, 400 + (1 - e) * 60, 1030, 990), 36, (10, 10, 14, int(238 * e)), GOLD[1] + (int(255 * e),), 5)
        badge(fr, "심판 판정: 박빙!", W / 2, 465, 44, (160, 20, 30), WHITE, e)
        rows = [("오래 살 집 · 상승 기대", "매매", LDC, 0.3), ("금리 부담 · 이사 유연성", "전세", EXC, dk * 0.5),
                ("손익분기 (5년)", "집값 연 3.4%", GOLD[1], dk * 0.15), ("필수 체크", "대출한도·전세보증보험", (200, 80, 80), dk * 0.75)]
        rows = [rows[0], rows[1], rows[2], rows[3]]
        for i, (a_, b_, col, t0) in enumerate(rows):
            if lt < t0: continue
            y = 560 + i * 100
            rrect(fr, (80, y - 42, 1000, y + 42), 22, col + (60,), col + (255,), 3)
            im1 = text_img(a_, 40, fill=WHITE)
            fr.alpha_composite(im1, (100, int(y - im1.height / 2)))
            im2 = text_img(b_, 48 if len(b_) < 8 else 38, fill=WHITE, stroke=4, stroke_fill=INK)
            paste(fr, im2, 990 - im2.width / 2, y, pop(lt, t0), 1)
        note(fr, "※ 단순 시뮬레이션이며 금리·전세가율·보유 기간에 따라 결과가 달라져요 · 투자 권유 아님", clamp01((lt - 0.5) / 0.3))
    elif k == 6:
        paste(fr, text_img("당신의 선택은?", 130, glow=(255, 190, 80)), W / 2, 500, pop(lt, 0), 1)
        for i, (num, x, col) in enumerate((("1", JX, LDC), ("2", WX, EXC))):
            t0 = 0.4 + i * 0.25
            if lt > t0:
                star_burst(fr, x, 680, 100, col, 1, n=10, rot=lt * 1.5 * (1 if i else -1))
                paste(fr, text_img(num, 130, fill=WHITE, stroke=7, stroke_fill=INK), x, 675, pop(lt, t0) * (1 + 0.07 * math.sin(lt * 9 + i * 3)), 1)
                paste(fr, emoji("🏠" if i == 0 else "🔑", 96), x + 120, 620, pop(lt, t0 + 0.15), 1, rot=12 * math.sin(lt * 6 + i))
        if lt > 0.9:
            badge(fr, "번호 + 이유 댓글로!", W / 2, 820, 58, (160, 20, 30), WHITE, 1)

''')
# audio events
rep('add(sfx, whistle, T_R1 - 0.55, 0.35); add(sfx, whistle, T_R2 - 0.55, 0.35)', 'add(sfx, whistle, T_DN - 0.55, 0.35); add(sfx, whistle, T_BZ - 0.55, 0.35); add(sfx, boing, T_FC, 0.4)')
rep('add(sfx, crowd, T_FREE + 0.1, 0.3)', 'add(sfx, crowd, T_UP + 0.1, 0.3)')
rep('add(sfx, crowd, T_OLD + 0.1, 0.3)', 'add(sfx, crowd, T_JS + 0.1, 0.3)')
s = s.replace('mix13.wav', 'mix14.wav').replace('reel13.mp4', 'reel14.mp4').replace('p13_{s}', 'p14_{s}')
for bad in ('T_FREE', 'T_OLD', 'T_R1', 'T_R2', '"land"', '"exec"'):
    assert bad not in s, (bad, [l for l in s.split('\n') if bad in l][:3])
open('render14.py', 'w').write(s)
