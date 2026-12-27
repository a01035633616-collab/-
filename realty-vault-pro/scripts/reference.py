"""앱 엔진과 별도로 작성한 검산용 계산기.

앱 코드를 참조하지 않고 정의식만으로 다시 계산해 tests/reference.json을 만듭니다.
tests/reference.test.ts가 이 값과 앱 엔진의 결과를 비교합니다.
실행: python3 scripts/reference.py
"""
import json
from fractions import Fraction as F
from pathlib import Path

PY = 400 / 121


def irr(cf):
    """뉴턴법 (앱은 구간 탐색 + 이분법)"""
    r = 0.05
    for _ in range(500):
        v = sum(c / (1 + r) ** t for t, c in enumerate(cf))
        d = sum(-t * c / (1 + r) ** (t + 1) for t, c in enumerate(cf))
        step = v / d
        r -= step
        if abs(step) < 1e-14:
            break
    return r


def balance(P, rate, kind, n, grace, term, refi, amort, m):
    """m개월 뒤 대출 잔액: 가능한 곳은 닫힌 식을 씀"""
    if kind == "bullet":
        return P
    if kind == "partial":
        return max(0.0, P - P * amort / 1200 * max(0, m - grace))
    if kind == "linear":
        return max(0.0, P - P / n * max(0, m - grace))
    def ann(P0, i, N, k):
        if k >= N:
            return 0.0
        return P0 * (1 - k / N) if i == 0 else P0 * ((1 + i) ** N - (1 + i) ** k) / ((1 + i) ** N - 1)
    i1, i2 = rate / 1200, refi / 1200
    if not term or m <= term:
        return ann(P, i1, n, max(0, m - grace))
    at = ann(P, i1, n, max(0, term - grace))
    paid = max(0, term - grace)
    return ann(at, i2, n - paid, m - max(term, grace) if m > max(term, grace) else 0)


def cre(d):
    N = d["holdYears"]; py = d["leasableArea"] / PY
    inc = {"vacRent": d["rentPerPy"] * py * 12, "vacMgmt": d["mgmtFeePerPy"] * py * 12, "vacOther": d["otherIncome"]}
    noi = []
    for y in range(N + 1):
        got = sum(v * ((1 - d["vacancyPct"] / 100) if d[k] else 1) for k, v in inc.items()) * (1 + d["rentGrowthPct"] / 100) ** y
        noi.append(got - d["opex"] * (1 + d["opexGrowthPct"] / 100) ** y)
    n, g, term = round(d["amortYears"] * 12), round(d["graceYears"] * 12), round(d["loanTermYears"] * 12)
    B = [balance(d["loanAmount"], d["loanRatePct"], d["repayment"], n, g, term, d["refiRatePct"], d["annualAmortPct"], m) for m in range(N * 12 + 1)]
    rate = lambda m: d["refiRatePct"] if term and m > term else d["loanRatePct"]
    interest = [sum(B[m - 1] * rate(m) / 1200 for m in range(12 * y + 1, 12 * y + 13)) for y in range(N)]
    prin = [B[12 * y] - B[12 * y + 12] for y in range(N)]
    base = d["purchasePrice"] * (1 + d["acquisitionCostPct"] / 100) + d["initialCapex"]
    eq = base + d["loanAmount"] * d["loanFeePct"] / 100 - d["loanAmount"] - d["deposit"]
    price = (noi[N] if d["exitBasis"] == "forward" else noi[N - 1]) / (d["exitCapPct"] / 100)
    net = price * (1 - d["sellingCostPct"] / 100)
    un = [-base] + [noi[y] - d["annualCapex"] for y in range(N)]; un[N] += net
    lv = [-eq] + [noi[y] - d["annualCapex"] - interest[y] - prin[y] for y in range(N)]; lv[N] += net - B[-1] - d["deposit"]
    pv = lambda r, cf: sum(c / (1 + r / 100) ** t for t, c in enumerate(cf))
    return dict(noi1=noi[0], equity=eq, exitPrice=price, payoff=B[-1], interest=interest, unleveredIrr=irr(un), leveredIrr=irr(lv), assetNpv=pv(d["assetDiscountPct"], un), equityNpv=pv(d["equityDiscountPct"], lv))


def dev(d):
    """대출별 장부를 사전으로 관리하고 유리수로 합계를 맞춤"""
    pre, bld, lag = d["preMonths"], d["buildMonths"], d["closingLag"]
    end, last = pre + bld, pre + bld + lag
    q = lambda x: F(x).limit_denominator(10 ** 9)
    py = lambda a: q(a / PY)
    presale = d["revenueMode"] == "presale"
    sales = py(d["salesArea"]) * q(d["salesPricePerPy"]) * q(d["sellThroughPct"]) / 100 if presale else q(d["stabilizedNoi"]) * 100 / q(d["exitCapPct"])
    build = py(d["gfaAbove"]) * q(d["constructionPerPy"]) + py(d["gfaBelow"]) * q(d["belowPerPy"] or d["constructionPerPy"])
    cont = (build + sum(q(d[k]) for k in ("designCost", "permitCost", "otherCost", "demolitionCost", "supervisionCost"))) * q(d["contingencyPct"]) / 100
    mkt = sales * q(d["marketingPct"]) / 100
    inflow = [F(0)] * (last + 1); out = [F(0)] * (last + 1)
    out[0] += q(d["landPrice"]) * (100 + q(d["landTaxPct"]) + q(d["landExtraPct"])) / 100
    early = sum(q(d[k]) for k in ("designCost", "permitCost", "demolitionCost", "levyCost"))
    for m in range(1, pre + 1): out[m] += early / pre
    if pre == 0: out[0] += early
    late = q(d["otherCost"]) + cont + q(d["supervisionCost"]) + q(d["trustCost"])
    S = lambda t: 3 * t ** 2 - 2 * t ** 3 if d["curve"] == "s" else t
    for k in range(1, bld + 1): out[pre + k] += build * (S(F(k, bld)) - S(F(k - 1, bld))) + late / bld
    if presale:
        per = sales / d["salesMonths"]
        for k in range(1, d["salesMonths"] + 1):
            m = pre + d["salesStart"] + k
            out[m] += mkt / d["salesMonths"]
            inflow[m] += per * q(d["contractPct"]) / 100
            gap = max(0, end - m - 1); cnt = min(d["middleCount"], gap)
            for c in range(1, cnt + 1): inflow[m + (2 * c * gap + cnt) // (2 * cnt)] += per * q(d["middlePct"]) / 100 / cnt
            if not cnt: inflow[end] += per * q(d["middlePct"]) / 100
            inflow[last] += per * (100 - q(d["contractPct"]) - q(d["middlePct"])) / 100
    else:
        inflow[last] += sales
        for k in range(1, bld + 1): out[pre + k] += mkt / bld
    loans = {"bridge": (d["bridgeLimit"], d["bridgeRatePct"]), "junior": (d["juniorLimit"], d["juniorRatePct"]), "mezz": (d["mezzLimit"], d["mezzRatePct"]), "senior": (d["loanLimit"], d["loanRatePct"])}
    bal = {k: 0.0 for k in loans}
    br = d["bridgeLimit"] > 0
    pf_fee = (d["loanLimit"] * d["loanFeePct"] + (d["mezzLimit"] + d["juniorLimit"]) * d["subFeePct"]) / 100
    left, cash, fin, peak, short, cf = float(d["equity"]), 0.0, 0.0, 0.0, 0.0, []
    for m in range(last + 1):
        cost = sum(bal[k] * loans[k][1] / 1200 for k in loans)
        if m == 0: cost += d["bridgeLimit"] * d["bridgeFeePct"] / 100 if br else pf_fee
        if br and m == pre: cost += pf_fee
        fin += cost
        cash += float(inflow[m] - out[m]) - cost
        if br and m == pre: cash -= bal["bridge"]; bal["bridge"] = 0.0
        paid = 0.0
        if cash < 0:
            paid = min(left, -cash); left -= paid; cash += paid
            for k in (["bridge"] if br and m < pre else ["junior", "mezz", "senior"]):
                x = min(-cash, loans[k][0] - bal[k]); bal[k] += x; cash += x
            if cash < -1e-3: short -= cash; paid -= cash
            cash = 0.0
        else:
            for k in ["bridge", "senior", "mezz", "junior"]:
                x = min(cash, bal[k]); bal[k] -= x; cash -= x
        peak = max(peak, sum(bal.values())); cf.append(-paid)
    cf[-1] += cash - sum(bal.values())
    total = float(sum(out)) + fin
    return dict(revenue=float(sales), totalCost=total, finance=fin, profit=float(sales) - total, peakLoan=peak, shortfall=short, equityIrr=(1 + irr(cf)) ** 12 - 1 if cf[-1] > 0 else None)


C = dict(purchasePrice=500e8, acquisitionCostPct=5.6, initialCapex=10e8, leasableArea=3000 * PY, rentPerPy=75000, mgmtFeePerPy=33000, otherIncome=1.2e8, deposit=22e8, vacancyPct=5, vacRent=True, vacMgmt=True, vacOther=True, opex=11e8, opexGrowthPct=2.5, annualCapex=1e8, rentGrowthPct=3, loanAmount=280e8, loanRatePct=4.5, loanFeePct=1, repayment="bullet", amortYears=20, graceYears=0, annualAmortPct=2, loanTermYears=0, refiRatePct=5, holdYears=5, exitCapPct=5, exitBasis="forward", sellingCostPct=1, assetDiscountPct=6.5, equityDiscountPct=9)
D = dict(type="apartment", siteArea=1000 * PY, landPrice=300e8, landTaxPct=4.6, zone="제3종일반주거지역", bcrPct=50, farPct=250, gfaAbove=2500 * PY, gfaBelow=1500 * PY, salesArea=2500 * PY, salesPricePerPy=3200e4, revenueMode="presale", stabilizedNoi=0, exitCapPct=5, constructionPerPy=850e4, designCost=12e8, permitCost=10e8, marketingPct=3, otherCost=15e8, contingencyPct=3, financeMode="auto", manualFinanceCost=60e8, equity=120e8, loanLimit=450e8, loanRatePct=7, loanFeePct=2, preMonths=6, buildMonths=30, salesStart=2, salesMonths=10, sellThroughPct=100, contractPct=10, middlePct=60, landExtraPct=0, belowPerPy=0, demolitionCost=0, supervisionCost=0, levyCost=0, trustCost=0, bridgeLimit=0, bridgeRatePct=10, bridgeFeePct=2, mezzLimit=0, mezzRatePct=10, juniorLimit=0, juniorRatePct=14, subFeePct=2, curve="even", middleCount=6, closingLag=0)
EXTRA = dict(landExtraPct=1.2, belowPerPy=1050e4, demolitionCost=3e8, supervisionCost=9e8, levyCost=6e8, trustCost=5e8)
STACK = dict(bridgeLimit=250e8, mezzLimit=60e8, juniorLimit=40e8, loanLimit=350e8)
cre_cases = {
    "기본": {}, "원리금균등+거치": dict(repayment="annuity", graceYears=1, holdYears=7), "원금균등+당해 NOI": dict(repayment="linear", exitBasis="trailing"), "일부상환": dict(repayment="partial", annualAmortPct=3),
    "관리비 공실 미적용": dict(vacMgmt=False, vacOther=False, vacancyPct=12), "3년 만기 재대출(원리금균등)": dict(repayment="annuity", loanTermYears=3, refiRatePct=6.5), "3년 만기 재대출(만기일시)": dict(loanTermYears=3, refiRatePct=6.5), "무차입": dict(loanAmount=0, deposit=0),
}
dev_cases = {
    "기본": {}, "간접비": EXTRA, "브릿지+선중후순위": STACK, "모두": {**EXTRA, **STACK, "curve": "s", "middleCount": 4, "closingLag": 2}, "자금 부족": {**STACK, "loanLimit": 80e8, "sellThroughPct": 60},
    "통매각": dict(revenueMode="exit", stabilizedNoi=45e8, loanLimit=700e8, bridgeLimit=230e8, closingLag=6, curve="s"),
}
out = {"cre": [{"name": k, "input": {**C, **v}, "want": cre({**C, **v})} for k, v in cre_cases.items()], "dev": [{"name": k, "input": {**D, **v}, "want": dev({**D, **v})} for k, v in dev_cases.items()]}
Path(__file__).parent.parent.joinpath("tests/reference.json").write_text(json.dumps(out, ensure_ascii=False, indent=1) + "\n")
print(len(out["cre"]), len(out["dev"]))
