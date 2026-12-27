import { describe, expect, it } from "vitest";
import { irr, loanSchedule, npv, pmt, solve } from "@/lib/engine/finance";
import { analyzeCre, CRE_DEFAULT, creSensitivity, creTornado, priceForTargetIrr, validateCre } from "@/lib/engine/cre";
import { analyzeDev, DEV_PRESETS, devSensitivity, validateDev, type DevType } from "@/lib/engine/dev";
import { METRICS, runMetric } from "@/lib/engine/metrics";
import { LAND_CRITERIA, scoreLand, USER_SOURCE, type Fact } from "@/lib/engine/land";
import { fmtMoney, parseNum, toPyeong, toSqm } from "@/lib/units";

describe("재무 함수", () => {
  it("NPV: 손계산 −1000 + 500/1.1 + 600/1.21 = −49.5868", () => expect(npv(0.1, [-1000, 500, 600])).toBeCloseTo(-49.5868, 4));
  it("IRR: 해석해가 있는 경우", () => {
    expect(irr([-100, 110]).rate).toBeCloseTo(0.1, 10);
    expect(irr([-100, 0, 121]).rate).toBeCloseTo(0.1, 10);
    expect(irr([-100, 5, 5, 105]).rate).toBeCloseTo(0.05, 10);
  });
  it("IRR: Excel 문서 예제 (−70000,12000,15000,18000,21000,26000 → 8.66%)", () => expect(irr([-70000, 12000, 15000, 18000, 21000, 26000]).rate).toBeCloseTo(0.0866, 4));
  it("IRR: 손실·해 없음·복수해", () => {
    expect(irr([-100, 50]).rate).toBeCloseTo(-0.5, 8);
    expect(irr([100, 50]).rate).toBeNull();
    const multi = irr([-100, 230, -132]);
    expect(multi.rate).toBeCloseTo(0.1, 8);
    expect(multi.note).toContain("2개");
  });
  it("원리금균등: 1억·6%·30년 월 599,551원", () => expect(pmt(0.06 / 12, 360, 1e8)).toBeCloseTo(599550.525, 2));
  it("금리 0% 상환", () => expect(pmt(0, 10, 1000)).toBe(100));
  it("상환표: 잔액 0 수렴, 원금합 일치", () => {
    for (const type of ["annuity", "linear"] as const) {
      const s = loanSchedule({ principal: 1e8, annualRate: 0.05, type, years: 12, amortYears: 10, graceYears: 1 });
      expect(s[0].principal).toBe(0);
      expect(s[11].closing).toBe(0);
      expect(s[11].payment).toBe(0);
      expect(s.reduce((a, y) => a + y.principal, 0)).toBeCloseTo(1e8, 2);
      s.forEach((y) => expect(y.opening - y.principal).toBeCloseTo(y.closing, 4));
    }
  });
  it("만기일시: 이자 = 원금×금리", () => expect(loanSchedule({ principal: 280e8, annualRate: 0.045, type: "bullet", years: 1, amortYears: 0, graceYears: 0 })[0].interest).toBeCloseTo(12.6e8, 2));
  it("solve", () => { expect(solve((x) => x * x - 2, 0, 2)).toBeCloseTo(Math.SQRT2, 10); expect(solve((x) => x * x + 1, 0, 2)).toBeNull(); });
});

describe("단위", () => {
  it("평↔㎡", () => { expect(toSqm(1)).toBeCloseTo(3.305785, 6); expect(toPyeong(toSqm(123.4))).toBeCloseTo(123.4, 10); });
  it("금액 표기", () => { expect(fmtMoney(5e10)).toBe("500억원"); expect(fmtMoney(35000000)).toBe("3,500만원"); expect(fmtMoney(NaN)).toBe("—"); });
  it("숫자 파싱", () => { expect(parseNum("1,234.5")).toBe(1234.5); expect(parseNum("")).toBeNaN(); expect(parseNum("12a")).toBeNaN(); expect(parseNum("-3")).toBe(-3); });
});

describe("상업용 투자분석", () => {
  // 손으로 검산 가능한 단순 사례
  const simple = { ...CRE_DEFAULT, purchasePrice: 1000, acquisitionCostPct: 0, initialCapex: 0, leasableArea: toSqm(10), rentPerPy: 1, mgmtFeePerPy: 0, otherIncome: 0, deposit: 0, vacancyPct: 10, opex: 28, opexGrowthPct: 0, annualCapex: 0, rentGrowthPct: 0, loanAmount: 500, loanRatePct: 6, loanFeePct: 0, repayment: "bullet" as const, holdYears: 3, exitCapPct: 8, sellingCostPct: 0, assetDiscountPct: 8, equityDiscountPct: 10 };
  it("GPI 120 → EGI 108 → NOI 80 → Cap 8%, DSCR 2.67, DY 16%", () => {
    const r = analyzeCre(simple);
    expect(r.years[0].gpi).toBeCloseTo(120); expect(r.years[0].egi).toBeCloseTo(108); expect(r.years[0].noi).toBeCloseTo(80);
    expect(r.goingInCap).toBeCloseTo(0.08); expect(r.dscr).toBeCloseTo(80 / 30, 6); expect(r.debtYield).toBeCloseTo(0.16);
    expect(r.exit.grossPrice).toBeCloseTo(1000); expect(r.unleveredIrr).toBeCloseTo(0.08, 8); expect(r.assetNpv).toBeCloseTo(0, 6);
    expect(r.leveredIrr).toBeCloseTo(0.1, 8); expect(r.equityNpv).toBeCloseTo(0, 6); expect(r.avgCoc).toBeCloseTo(0.1); expect(r.equityMultiple).toBeCloseTo(1.3);
    expect(r.roi).toBeCloseTo(0.24); expect(r.roe).toBeCloseTo(0.3);
    expect(r.breakEven.occupancy).toBeCloseTo(58 / 120, 8); expect(r.breakEven.exitPrice).toBeCloseTo(850, 6);
  });
  it("손익분기 임대료를 대입하면 1년차 현금흐름이 0", () => {
    const i = { ...CRE_DEFAULT, annualCapex: 0 };
    const r = analyzeCre(i);
    expect(analyzeCre({ ...i, rentPerPy: r.breakEven.rentPerPy! }).years[0].btcf).toBeCloseTo(0, 0);
  });
  it("손익분기 매각가에서 자기자본 이익이 0", () => {
    const r = analyzeCre(CRE_DEFAULT);
    const back = analyzeCre({ ...CRE_DEFAULT, exitCapPct: r.breakEven.exitCap! * 100 });
    expect(back.roe).toBeCloseTo(0, 8);
  });
  it("자금 조달 = 사용, IRR에서 NPV = 0", () => {
    const r = analyzeCre(CRE_DEFAULT);
    expect(r.equity + CRE_DEFAULT.loanAmount + CRE_DEFAULT.deposit).toBeCloseTo(r.totalUses, 2);
    expect(npv(r.leveredIrr!, r.leveredFlows) / r.equity).toBeCloseTo(0, 8);
  });
  it("목표 IRR 매입가 역산", () => {
    const px = priceForTargetIrr(CRE_DEFAULT, 9)!;
    const ltv = CRE_DEFAULT.loanAmount / CRE_DEFAULT.purchasePrice;
    expect(analyzeCre({ ...CRE_DEFAULT, purchasePrice: px, loanAmount: px * ltv }).leveredIrr).toBeCloseTo(0.09, 6);
  });
  it("민감도: 매각 Cap↑이면 IRR↓, 상승률↑이면 IRR↑, 중앙값 = 기본", () => {
    const g = creSensitivity(CRE_DEFAULT);
    for (let c = 0; c < 5; c++) for (let r = 1; r < 5; r++) expect(g.values[r][c]!).toBeLessThan(g.values[r - 1][c]!);
    for (const row of g.values) for (let c = 1; c < 5; c++) expect(row[c]!).toBeGreaterThan(row[c - 1]!);
    expect(g.values[2][2]).toBeCloseTo(analyzeCre(CRE_DEFAULT).leveredIrr!, 10);
    creTornado(CRE_DEFAULT).forEach((t) => expect(t.low!).toBeLessThan(t.high!));
  });
  it("무차입도 계산", () => { const r = analyzeCre({ ...CRE_DEFAULT, loanAmount: 0 }); expect(r.dscr).toBeNull(); expect(r.debtYield).toBeNull(); expect(r.leveredIrr).not.toBeNull(); });
  it("입력 오류 감지", () => {
    expect(validateCre(CRE_DEFAULT)).toEqual({});
    expect(validateCre({ ...CRE_DEFAULT, vacancyPct: 120 }).vacancyPct).toBeTruthy();
    expect(validateCre({ ...CRE_DEFAULT, purchasePrice: NaN }).purchasePrice).toBeTruthy();
    expect(validateCre({ ...CRE_DEFAULT, exitCapPct: 0 }).exitCapPct).toBeTruthy();
    expect(validateCre({ ...CRE_DEFAULT, loanAmount: 900e8 }).loanAmount).toBeTruthy();
    expect(validateCre({ ...CRE_DEFAULT, holdYears: 2.5 }).holdYears).toBeTruthy();
  });
});

describe("개발사업 수지분석", () => {
  const types = Object.keys(DEV_PRESETS) as DevType[];
  it.each(types)("%s: 예시값 유효, 회계 항등식 성립", (t) => {
    const i = DEV_PRESETS[t];
    expect(validateDev(i)).toEqual({});
    const r = analyzeDev(i);
    expect(r.warnings).toEqual([]);
    const sum = (f: (m: (typeof r.months)[number]) => number) => r.months.reduce((a, m) => a + f(m), 0);
    expect(sum((m) => m.revenue) / r.revenue).toBeCloseTo(1, 10);
    expect(sum((m) => m.land + m.construction + m.soft + m.finance) / r.totalCost).toBeCloseTo(1, 10);
    const end = r.months.at(-1)!;
    // 기말현금 − 미상환대출 − 투입자기자본 = 사업이익
    expect((end.cash - end.loanBalance - r.funding.equity - r.funding.shortfall) / 1e8).toBeCloseTo(r.profit / 1e8, 6);
    expect(r.funding.equity + r.funding.loan + r.funding.receipts + r.funding.shortfall).toBeCloseTo(r.totalCost, 0);
    r.months.forEach((m) => { expect(m.loanBalance).toBeLessThanOrEqual(i.loanLimit + 1); expect(m.cash).toBeGreaterThanOrEqual(0); });
    expect(r.profit).toBeGreaterThan(0);
  });
  it("손익분기 분양가·분양률에서 사업이익 0", () => {
    const i = DEV_PRESETS.apartment; const r = analyzeDev(i);
    expect(analyzeDev({ ...i, salesPricePerPy: r.breakEvenPricePerPy! }).profit / 1e8).toBeCloseTo(0, 5);
    expect(analyzeDev({ ...i, sellThroughPct: r.breakEvenSellThrough! * 100 }).profit / 1e8).toBeCloseTo(0, 5);
  });
  it("손계산: 금융비 직접입력 단순 사례", () => {
    const r = analyzeDev({ ...DEV_PRESETS.apartment, landPrice: 100, landTaxPct: 0, gfaAbove: toSqm(10), gfaBelow: 0, salesArea: toSqm(10), siteArea: toSqm(10), constructionPerPy: 10, salesPricePerPy: 30, designCost: 5, permitCost: 5, otherCost: 10, contingencyPct: 0, marketingPct: 10, financeMode: "manual", manualFinanceCost: 10, equity: 100, loanLimit: 200 });
    // 매출 300, 비용 100+100+5+5+10+30+10 = 260
    expect(r.revenue).toBeCloseTo(300); expect(r.totalCost).toBeCloseTo(260); expect(r.profit).toBeCloseTo(40); expect(r.marginOnRevenue).toBeCloseTo(40 / 300);
    expect(r.roe).toBeCloseTo(0.4);
  });
  it("PF 한도가 없으면 부족자금 표시", () => { const r = analyzeDev({ ...DEV_PRESETS.apartment, loanLimit: 0 }); expect(r.funding.shortfall).toBeGreaterThan(0); expect(r.risks[0].level).toBe("high"); });
  it("용적률 초과 경고와 입력 검증", () => {
    expect(analyzeDev({ ...DEV_PRESETS.apartment, farPct: 200 }).warnings.length).toBe(1);
    expect(validateDev({ ...DEV_PRESETS.apartment, contractPct: 50 }).middlePct).toBeTruthy();
    expect(validateDev({ ...DEV_PRESETS.apartment, salesMonths: 40 }).salesStart).toBeTruthy();
  });
  it("민감도 방향", () => { const g = devSensitivity(DEV_PRESETS.office); for (const row of g.values) for (let c = 1; c < 5; c++) expect(row[c]!).toBeGreaterThan(row[c - 1]!); for (let r = 1; r < 5; r++) expect(g.values[r][2]!).toBeLessThan(g.values[r - 1][2]!); });
});

describe("지표 계산기", () => {
  const run = (id: string, over: Record<string, number> = {}) => {
    const mt = METRICS.find((x) => x.id === id)!;
    return runMetric(mt, { ...Object.fromEntries(mt.fields.map((f) => [f.key, f.def])), ...over });
  };
  const val = (id: string, over = {}) => { const r = run(id, over); if ("error" in r) throw new Error(r.error); return r.out.value!; };
  it("요구 지표 14종 모두 기본값으로 계산", () => { expect(METRICS.map((x) => x.id)).toHaveLength(14); METRICS.forEach((x) => expect(Number.isFinite(val(x.id))).toBe(true)); });
  it("값 검산", () => {
    expect(val("gpi")).toBeCloseTo((80000 + 35000) * 1000 * 12 + 0.5e8, 0);
    expect(val("egi", { gpi: 1000, vac: 10, bad: 10 })).toBeCloseTo(810);
    expect(val("noi")).toBeCloseTo(9.3e8, 0);
    expect(val("cap")).toBeCloseTo(0.048); expect(val("ltv")).toBeCloseTo(0.62); expect(val("ltc")).toBeCloseTo(700 / 1050);
    expect(val("dscr")).toBeCloseTo(24 / 15.6); expect(val("dy")).toBeCloseTo(24 / 280); expect(val("coc")).toBeCloseTo(0.04);
    expect(val("roi")).toBeCloseTo(160 / 540); expect(val("price")).toBeCloseTo(470e8, 0);
    expect(val("npv", { inv: 1000, r: 10, n: 2, cf1: 500, cf2: 600 })).toBeCloseTo(-49.5868, 4);
    expect(val("irr", { inv: 100, n: 1, cf1: 110 })).toBeCloseTo(0.1, 8);
    // 성장 0·할인율=Cap이면 가치 = NOI/Cap
    expect(val("dcf", { noi: 50, g: 0, r: 5, cap: 5, sc: 0, n: 7 })).toBeCloseTo(1000, 6);
  });
  it("오류 처리", () => {
    expect(run("cap", { price: 0 })).toHaveProperty("error"); expect(run("cap", { noi: NaN })).toHaveProperty("error");
    expect(run("npv", { n: 9 })).toHaveProperty("error"); expect(run("npv", { n: 2, cf5: NaN })).toHaveProperty("out"); expect(run("dscr", { int: 0, prin: 0 })).toHaveProperty("error");
  });
});

describe("토지 잠재력 모형", () => {
  const f = <T,>(value: T): Fact<T> => ({ value, status: "manual", source: "test", asOf: "2026-01-01" });
  const good = { address: "a", zone: f("일반상업지역"), greenbelt: f(false), stationDistance: f(200), roadWidth: f(25), buildingAge: f(35), regulations: f<string[]>([]) };
  it("자료가 부족하면 점수를 내지 않음", () => { const r = scoreLand({ address: "a", stationDistance: f(100) }); expect(r.score).toBeNull(); expect(r.grade).toBe("판단 보류"); });
  it("개발제한구역은 20점 상한", () => expect(scoreLand({ ...good, greenbelt: f(true) }).score).toBeLessThanOrEqual(20));
  it("미확인 계획은 점수를 올리지 않음", () => {
    const none = scoreLand({ ...good, plans: f([]) }).score!;
    const rumor = scoreLand({ ...good, plans: f([{ name: "x", status: "unverified" as const, source: "", date: "" }]) });
    expect(rumor.score).toBe(scoreLand(good).score); // 등록하지 않은 것과 같다
    expect(rumor.uncertainties.join()).toContain("[추론] x");
    expect(scoreLand({ ...good, plans: f([{ name: "x", status: "confirmed" as const, source: "", date: "" }]) }).score!).toBeGreaterThan(none);
  });
  it("배점 합계는 100이고 모든 항목에 근거가 있다", () => { expect(LAND_CRITERIA.reduce((a, c) => a + c.weight, 0)).toBe(100); LAND_CRITERIA.forEach((c) => expect(c.why.length).toBeGreaterThan(10)); expect(scoreLand(good).factors.map((x) => x.key)).toEqual(LAND_CRITERIA.map((c) => c.key)); });
  it("출처 없는 행정 신호는 점수를 바꾸지 않고, 출처를 적으면 반영한다", () => {
    const base = scoreLand(good).score!, bare = scoreLand({ ...good, studies: { ...f("budget"), source: USER_SOURCE } }), src = scoreLand({ ...good, studies: f("budget") });
    expect(bare.score).toBe(base); expect(bare.uncertainties.join()).toContain("출처가 없어"); expect(src.factors.find((x) => x.key === "studies")!.score).toBe(90);
  });
  it("세 구분의 점수를 따로 내고, 자료가 적은 구분은 보류한다", () => { const g = scoreLand(good).groups; expect(g.map((x) => x.id)).toEqual(["physical", "admin", "limit"]); expect(g[0].score).toBeGreaterThan(80); expect(g[1].score).toBeNull(); });
  it("점수는 범위 안에 있음", () => { const r = scoreLand(good); expect(r.score!).toBeGreaterThanOrEqual(r.range[0]); expect(r.score!).toBeLessThanOrEqual(r.range[1]); });
});
