import { describe, expect, it } from "vitest";
import { analyzeCre, CRE_DEFAULT, creScenarios, creSensitivity, creTrace, priceForAssetReturn, priceForTargetIrr, validateCre, type CreInput } from "@/lib/engine/cre";
import { analyzeDev, buildable, DEV_PRESETS, devStress, devTrace, normalizeDev, validateDev, type DevInput } from "@/lib/engine/dev";
import ref from "./reference.json";

const near = (got: number | null, want: number | null, label: string) => (want == null ? expect(got, label).toBeNull() : expect(Math.abs(got! - want), `${label}: ${got} / ${want}`).toBeLessThanOrEqual(Math.max(Math.abs(want) * 1e-7, 1e-7)));

describe("파이썬으로 따로 만든 계산과 일치 (scripts/reference.py)", () => {
  it.each(ref.cre.map((c) => [c.name, c] as const))("투자분석: %s", (_, c) => {
    const i = c.input as CreInput, r = analyzeCre(i), w = c.want;
    expect(validateCre(i)).toEqual({});
    near(r.years[0].noi, w.noi1, "NOI"); near(r.equity, w.equity, "자기자본"); near(r.exit.grossPrice, w.exitPrice, "매각가"); near(r.exit.loanPayoff, w.payoff, "상환 잔액");
    near(r.unleveredIrr, w.unleveredIrr, "무차입 IRR"); near(r.leveredIrr, w.leveredIrr, "차입 IRR"); near(r.assetNpv, w.assetNpv, "자산 NPV"); near(r.equityNpv, w.equityNpv, "자기자본 NPV");
    w.interest.forEach((x, k) => near(r.years[k].interest, x, `이자 ${k + 1}년`));
  });
  it.each(ref.dev.map((c) => [c.name, c] as const))("수지분석: %s", (_, c) => {
    const i = c.input as DevInput, r = analyzeDev(i), w = c.want;
    expect(validateDev(i)).toEqual({});
    near(r.revenue, w.revenue, "매출"); near(r.totalCost, w.totalCost, "총사업비"); near(r.financeCost, w.finance, "금융비"); near(r.profit, w.profit, "이익"); near(r.peakLoan, w.peakLoan, "최대 잔액"); near(r.funding.shortfall, w.shortfall, "부족액"); near(r.equityIrr, w.equityIrr, "IRR");
    expect(r.funding.equity + r.funding.loan + r.funding.receipts + r.funding.shortfall).toBeCloseTo(r.totalCost, 0);
    expect(Object.values(r.interestBy).reduce((a, b) => a + b, 0)).toBeCloseTo(r.costs.interest, 2);
  });
});

describe("투자분석 추가 기능", () => {
  it("예전 프로젝트(새 항목 없음)도 같은 결과", () => {
    const { vacRent: _a, vacMgmt: _b, vacOther: _c, annualAmortPct: _d, loanTermYears: _e, refiRatePct: _f, ...old } = CRE_DEFAULT;
    expect(analyzeCre(old as CreInput)).toEqual(analyzeCre(CRE_DEFAULT));
  });
  it("손익분기 점유율: 그 점유율에서 NOI = 원리금 (항목별 공실 적용 포함)", () => {
    for (const p of [{}, { vacMgmt: false }, { vacOther: false, vacMgmt: false }]) { const i = { ...CRE_DEFAULT, ...p }, r = analyzeCre(i), y = analyzeCre({ ...i, vacancyPct: (1 - r.breakEven.occupancy!) * 100 }).years[0]; expect((y.noi - y.debtService) / 1e8).toBeCloseTo(0, 5); }
  });
  it("손익분기 매입가격: 그 가격에서 요구수익률과 같아진다", () => {
    const p = priceForAssetReturn(CRE_DEFAULT)!; expect(analyzeCre({ ...CRE_DEFAULT, purchasePrice: p, loanAmount: 0 }).unleveredIrr).toBeCloseTo(CRE_DEFAULT.assetDiscountPct / 100, 6);
    const z = priceForTargetIrr(CRE_DEFAULT, 0)!, ltv = CRE_DEFAULT.loanAmount / CRE_DEFAULT.purchasePrice; expect(analyzeCre({ ...CRE_DEFAULT, purchasePrice: z, loanAmount: z * ltv }).equityMultiple).toBeCloseTo(1, 6);
  });
  it("시나리오는 낙관 > 기준 > 비관", () => { const [u, b, d] = creScenarios(CRE_DEFAULT).map((x) => x.result.leveredIrr!); expect(u).toBeGreaterThan(b); expect(b).toBeGreaterThan(d); });
  it("모든 변수 조합의 민감도에서 기준 칸이 현재 IRR", () => {
    const vars = ["exitCap", "rate", "vacancy", "rent", "growth"] as const;
    for (const i of [CRE_DEFAULT, { ...CRE_DEFAULT, vacancyPct: 1, loanRatePct: 0.4 }]) for (const a of vars) for (const b of vars) if (a !== b) { const g = creSensitivity(i, a, b); expect(g.values[g.base![0]][g.base![1]]).toBeCloseTo(analyzeCre(i).leveredIrr!, 10); }
  });
  it("계산 불가 입력은 오류나 안내로 처리한다", () => {
    expect(validateCre({ ...CRE_DEFAULT, vacancyPct: NaN }).vacancyPct).toBeTruthy(); expect(validateCre({ ...CRE_DEFAULT, annualAmortPct: -1 }).annualAmortPct).toBeTruthy();
    const r = analyzeCre({ ...CRE_DEFAULT, rentPerPy: 0, mgmtFeePerPy: 0, otherIncome: 0 }); expect(r.leveredIrr).toBeNull(); expect(r.irrNote).toBeTruthy(); expect(r.breakEven.occupancy).toBeNull();
    expect(JSON.stringify(creTrace(CRE_DEFAULT, r))).not.toMatch(/NaN|undefined/);
  });
});

describe("수지분석 추가 기능", () => {
  it("위험 시뮬레이션은 모두 이익을 줄이거나 그대로 두고, 동시 발생에서 부족액이 늘어난다", () => {
    for (const p of Object.values(DEV_PRESETS)) { const s = devStress(p); expect(s[0].dProfit).toBe(0); s.slice(1).forEach((x) => { expect(x.dProfit, `${p.type} ${x.name}`).toBeLessThanOrEqual(1); expect(Number.isFinite(x.shortfall)).toBe(true); }); }
    expect(devStress(DEV_PRESETS.apartment).at(-1)!.dProfit).toBeLessThan(0);
  });
  it("브릿지론은 착공 때 모두 갚고, 후순위를 먼저 쓰고 선순위를 먼저 갚는다", () => {
    const i = normalizeDev({ ...DEV_PRESETS.apartment, bridgeLimit: 250e8, mezzLimit: 60e8, juniorLimit: 40e8, loanLimit: 350e8 }), r = analyzeDev(i);
    expect(r.peakBridge).toBeGreaterThan(0); r.months.forEach((m) => { if (m.month >= i.preMonths) expect(m.bridge).toBe(0); else expect(m.senior + m.mezz + m.junior).toBe(0); if (m.senior > 0) { expect(m.mezz).toBeCloseTo(60e8, 0); expect(m.junior).toBeCloseTo(40e8, 0); } });
  });
  it("브릿지론은 준비기간이 없으면 오류", () => expect(validateDev({ ...DEV_PRESETS.apartment, preMonths: 0, bridgeLimit: 1e8 }).bridgeLimit).toBeTruthy());
  it("건축 가능 규모와 계산 근거에 잘못된 값이 없다", () => { for (const p of Object.values(DEV_PRESETS)) { expect(buildable(p).maxAbove).toBeCloseTo((p.siteArea * p.farPct) / 100); expect(JSON.stringify(devTrace(p, analyzeDev(p)))).not.toMatch(/NaN|undefined|null/); } });
});
