import { irr, loanSchedule, npv, solve, type LoanYear, type RepaymentType } from "./finance";
import { fmtEok, fmtMoney, fmtNum, fmtPct, fmtX, toPyeong } from "../units";

/** 금액은 원, 면적은 ㎡, 비율은 % 숫자(5 = 5%) */
export interface CreInput {
  purchasePrice: number;
  acquisitionCostPct: number;
  initialCapex: number;
  leasableArea: number;
  /** 원/평·월 */
  rentPerPy: number;
  /** 원/평·월 */
  mgmtFeePerPy: number;
  /** 원/년 */
  otherIncome: number;
  /** 임차보증금 총액: 매입 시 승계하고 매각 시 인계 */
  deposit: number;
  vacancyPct: number;
  /** 공실률을 적용할 수입 항목 */
  vacRent: boolean;
  vacMgmt: boolean;
  vacOther: boolean;
  /** 원/년 (1년차) */
  opex: number;
  opexGrowthPct: number;
  /** 원/년 */
  annualCapex: number;
  rentGrowthPct: number;
  loanAmount: number;
  loanRatePct: number;
  loanFeePct: number;
  repayment: RepaymentType;
  amortYears: number;
  graceYears: number;
  /** 일부상환: 최초 원금 대비 연간 상환율 */
  annualAmortPct: number;
  /** 대출 만기(년). 0이면 보유기간과 같음 */
  loanTermYears: number;
  /** 만기 뒤 재대출 금리 */
  refiRatePct: number;
  holdYears: number;
  exitCapPct: number;
  exitBasis: "forward" | "trailing";
  sellingCostPct: number;
  /** 자산(무차입) 할인율 */
  assetDiscountPct: number;
  /** 자기자본 요구수익률 */
  equityDiscountPct: number;
  /** 낙관·비관 시나리오에서 기준 가정에 더하는 변화 */
  scenarios?: { up: ScenarioDelta; down: ScenarioDelta };
}
export interface ScenarioDelta { rent: number; vacancy: number; opex: number; rate: number; cap: number; growth: number }
export const SCENARIO_DEFAULT: { up: ScenarioDelta; down: ScenarioDelta } = {
  up: { rent: 3, vacancy: -2, opex: -3, rate: -0.5, cap: -0.25, growth: 0.5 },
  down: { rent: -5, vacancy: 5, opex: 5, rate: 1, cap: 0.5, growth: -1 },
};

export const CRE_DEFAULT: CreInput = {
  purchasePrice: 500e8, acquisitionCostPct: 5.6, initialCapex: 10e8,
  leasableArea: 9917.355371900827, rentPerPy: 75000, mgmtFeePerPy: 33000, otherIncome: 1.2e8, deposit: 22e8,
  vacancyPct: 5, vacRent: true, vacMgmt: true, vacOther: true, opex: 11e8, opexGrowthPct: 2.5, annualCapex: 1e8, rentGrowthPct: 3,
  loanAmount: 280e8, loanRatePct: 4.5, loanFeePct: 1, repayment: "bullet", amortYears: 20, graceYears: 0, annualAmortPct: 2, loanTermYears: 0, refiRatePct: 5,
  holdYears: 5, exitCapPct: 5, exitBasis: "forward", sellingCostPct: 1, assetDiscountPct: 6.5, equityDiscountPct: 9,
};
/** 예전 버전에서 저장한 프로젝트에 새 항목의 기본값을 채웁니다. 기본값은 예전 계산과 같은 결과를 냅니다. */
export const normalizeCre = (d: Partial<CreInput>): CreInput => ({ ...CRE_DEFAULT, ...d });

export interface CreYear {
  year: number;
  gpi: number;
  vacancyLoss: number;
  egi: number;
  opex: number;
  noi: number;
  capex: number;
  /** CAPEX 차감 후, 대출 상환 전 */
  ncf: number;
  interest: number;
  principal: number;
  debtService: number;
  btcf: number;
  dscr: number | null;
  coc: number | null;
}
export interface Risk { level: "high" | "mid" | "low"; title: string; detail: string }

export interface CreResult {
  acquisitionCost: number;
  loanFee: number;
  totalUses: number;
  equity: number;
  years: CreYear[];
  /** 보유기간 다음 해의 NOI */
  forwardNoi: number;
  loan: LoanYear[];
  goingInCap: number;
  ltv: number;
  ltc: number;
  dscr: number | null;
  debtYield: number | null;
  exit: { noiBasis: number; grossPrice: number; sellingCost: number; loanPayoff: number; depositReturn: number; netToEquity: number };
  unleveredFlows: number[];
  leveredFlows: number[];
  unleveredIrr: number | null;
  leveredIrr: number | null;
  irrNote?: string;
  assetNpv: number;
  equityNpv: number;
  /** 총투자수익률: (운영 NCF 합 + 순매각가 − 총투자비)/총투자비, 무차입 기준 */
  roi: number;
  roe: number;
  avgCoc: number;
  equityMultiple: number;
  breakEven: { occupancy: number | null; rentPerPy: number | null; exitPrice: number; exitCap: number | null };
  /** 자기자본 총이익 중 매각이 차지하는 비중 */
  exitShare: number | null;
  risks: Risk[];
}

type Errors<T> = Partial<Record<keyof T, string>>;

export function validateCre(i: CreInput): Errors<CreInput> {
  const e: Errors<CreInput> = {};
  (Object.keys(CRE_DEFAULT) as (keyof CreInput)[]).forEach((k) => {
    if (typeof CRE_DEFAULT[k] === "number" && !Number.isFinite(i[k] as number)) e[k] = "숫자를 입력하세요.";
  });
  const set = (k: keyof CreInput, bad: boolean, msg: string) => { if (!e[k] && bad) e[k] = msg; };
  for (const k of ["initialCapex", "mgmtFeePerPy", "otherIncome", "deposit", "opex", "annualCapex", "loanAmount", "loanRatePct", "loanFeePct", "acquisitionCostPct", "sellingCostPct", "graceYears", "rentPerPy", "annualAmortPct", "loanTermYears", "refiRatePct"] as const)
    set(k, (i[k] as number) < 0, "0 이상이어야 합니다.");
  set("purchasePrice", i.purchasePrice <= 0, "매입가격은 0보다 커야 합니다.");
  set("leasableArea", i.leasableArea <= 0, "임대면적은 0보다 커야 합니다.");
  set("vacancyPct", i.vacancyPct < 0 || i.vacancyPct > 100, "0~100% 범위로 입력하세요.");
  set("exitCapPct", i.exitCapPct <= 0 || i.exitCapPct > 50, "0% 초과 50% 이하로 입력하세요.");
  set("holdYears", !Number.isInteger(i.holdYears) || i.holdYears < 1 || i.holdYears > 30, "1~30 사이의 정수로 입력하세요.");
  set("amortYears", (i.repayment === "annuity" || i.repayment === "linear") && (i.amortYears <= 0 || i.amortYears > 50), "0년 초과 50년 이하로 입력하세요.");
  set("loanRatePct", i.loanRatePct > 50, "50% 이하로 입력하세요.");
  set("refiRatePct", i.refiRatePct > 50, "50% 이하로 입력하세요.");
  set("annualAmortPct", i.annualAmortPct > 100, "100% 이하로 입력하세요.");
  if (i.scenarios && [i.scenarios.up, i.scenarios.down].some((s) => Object.values(s).some((v) => !Number.isFinite(v)))) e.scenarios = "시나리오에 숫자가 아닌 값이 있습니다.";
  set("sellingCostPct", i.sellingCostPct >= 100, "100% 미만으로 입력하세요.");
  for (const k of ["rentGrowthPct", "opexGrowthPct"] as const) set(k, i[k] <= -100 || i[k] > 100, "−100% 초과 100% 이하로 입력하세요.");
  for (const k of ["assetDiscountPct", "equityDiscountPct"] as const) set(k, i[k] <= -100 || i[k] > 100, "100% 이하로 입력하세요.");
  if (!e.loanAmount && !e.purchasePrice) {
    const uses = i.purchasePrice * (1 + i.acquisitionCostPct / 100) + i.initialCapex + (i.loanAmount * i.loanFeePct) / 100;
    set("loanAmount", i.loanAmount + i.deposit >= uses, "대출금 + 승계보증금이 총투자비 이상이라 자기자본이 0 이하입니다.");
  }
  return e;
}

function yearNoi(i: CreInput, y: number) {
  const g = Math.pow(1 + i.rentGrowthPct / 100, y - 1);
  const py = toPyeong(i.leasableArea) * 12;
  const gpi = ((i.rentPerPy + i.mgmtFeePerPy) * py + i.otherIncome) * g;
  const exposed = ((i.vacRent ? i.rentPerPy : 0) + (i.vacMgmt ? i.mgmtFeePerPy : 0)) * py + (i.vacOther ? i.otherIncome : 0);
  const vacancyLoss = (exposed * g * i.vacancyPct) / 100;
  const egi = gpi - vacancyLoss;
  const opex = i.opex * Math.pow(1 + i.opexGrowthPct / 100, y - 1);
  return { gpi, vacancyLoss, egi, opex, noi: egi - opex };
}

export function analyzeCre(raw: CreInput): CreResult {
  const i = normalizeCre(raw);
  const acquisitionCost = (i.purchasePrice * i.acquisitionCostPct) / 100;
  const loanFee = (i.loanAmount * i.loanFeePct) / 100;
  const baseCost = i.purchasePrice + acquisitionCost + i.initialCapex;
  const totalUses = baseCost + loanFee;
  const equity = totalUses - i.loanAmount - i.deposit;
  const loan = loanSchedule({
    principal: i.loanAmount, annualRate: i.loanRatePct / 100, type: i.repayment,
    years: i.holdYears, amortYears: i.amortYears, graceYears: i.graceYears,
    annualAmortPct: i.annualAmortPct, termMonths: Math.round(i.loanTermYears * 12), refiRate: i.refiRatePct / 100,
  });
  const years: CreYear[] = loan.map((l) => {
    const n = yearNoi(i, l.year);
    const ncf = n.noi - i.annualCapex;
    const btcf = ncf - l.payment;
    return {
      year: l.year, ...n, capex: i.annualCapex, ncf, interest: l.interest, principal: l.principal, debtService: l.payment, btcf,
      dscr: l.payment > 0 ? n.noi / l.payment : null, coc: equity > 0 ? btcf / equity : null,
    };
  });
  const first = years[0];
  const last = years[years.length - 1];
  const forwardNoi = yearNoi(i, i.holdYears + 1).noi;
  const noiBasis = i.exitBasis === "forward" ? forwardNoi : last.noi;
  const grossPrice = Math.max(0, noiBasis / (i.exitCapPct / 100));
  const sellingCost = (grossPrice * i.sellingCostPct) / 100;
  const loanPayoff = loan[loan.length - 1].closing;
  const netToEquity = grossPrice - sellingCost - loanPayoff - i.deposit;

  // 무차입 현금흐름은 대출수수료·보증금 레버리지를 제외한 자산 자체의 성과입니다.
  const unleveredFlows = [-baseCost, ...years.map((y) => y.ncf)];
  unleveredFlows[i.holdYears] += grossPrice - sellingCost;
  const leveredFlows = [-equity, ...years.map((y) => y.btcf)];
  leveredFlows[i.holdYears] += netToEquity;
  const u = irr(unleveredFlows);
  const l = irr(leveredFlows);

  const sumNcf = years.reduce((s, y) => s + y.ncf, 0);
  const sumBtcf = years.reduce((s, y) => s + y.btcf, 0);
  const profit = sumBtcf + netToEquity - equity;

  // 손익분기: 1년차 운영비 + 대출 원리금을 임대수입으로 충당하는 지점
  const fixed = first.opex + first.debtService;
  const py = toPyeong(i.leasableArea);
  const keep = (on: boolean) => (on ? 1 - i.vacancyPct / 100 : 1);
  const beRent = keep(i.vacRent) > 0 ? ((fixed - i.otherIncome * keep(i.vacOther)) / (py * 12) - i.mgmtFeePerPy * keep(i.vacMgmt)) / keep(i.vacRent) : null;
  // 공실이 적용되는 수입만 점유율에 따라 변합니다.
  const exposed = ((i.vacRent ? i.rentPerPy : 0) + (i.vacMgmt ? i.mgmtFeePerPy : 0)) * py * 12 + (i.vacOther ? i.otherIncome : 0);
  // 자기자본 원금을 회수하는 최소 매각가 (누적 배당 + 순매각대금 = 투입 자기자본)
  const beExit = Math.max(0, (equity - sumBtcf + loanPayoff + i.deposit) / (1 - i.sellingCostPct / 100));

  const result: CreResult = {
    acquisitionCost, loanFee, totalUses, equity, years, forwardNoi, loan,
    goingInCap: first.noi / i.purchasePrice,
    ltv: i.loanAmount / i.purchasePrice,
    ltc: i.loanAmount / totalUses,
    dscr: first.dscr,
    debtYield: i.loanAmount > 0 ? first.noi / i.loanAmount : null,
    exit: { noiBasis, grossPrice, sellingCost, loanPayoff, depositReturn: i.deposit, netToEquity },
    unleveredFlows, leveredFlows, unleveredIrr: u.rate, leveredIrr: l.rate, irrNote: l.note ?? u.note,
    assetNpv: npv(i.assetDiscountPct / 100, unleveredFlows),
    equityNpv: npv(i.equityDiscountPct / 100, leveredFlows),
    roi: (sumNcf + grossPrice - sellingCost - baseCost) / baseCost,
    roe: profit / equity,
    avgCoc: sumBtcf / years.length / equity,
    equityMultiple: (sumBtcf + netToEquity) / equity,
    breakEven: {
      occupancy: exposed > 0 ? Math.max(0, (fixed - (first.gpi - exposed)) / exposed) : null,
      rentPerPy: beRent == null ? null : Math.max(0, beRent),
      exitPrice: beExit,
      exitCap: beExit > 0 && noiBasis > 0 ? noiBasis / beExit : null,
    },
    exitShare: profit > 0 ? (netToEquity - equity) / profit : null,
    risks: [],
  };
  result.risks = creRisks(i, result);
  return result;
}

function creRisks(i: CreInput, r: CreResult): Risk[] {
  const out: Risk[] = [];
  const add = (level: Risk["level"], title: string, detail: string) => out.push({ level, title, detail });
  const f = r.years[0];
  if (f.noi <= 0) add("high", "NOI가 0 이하", "1년차 운영수입으로 운영비를 감당하지 못합니다. 임대료·공실률·운영비 가정을 다시 확인하세요.");
  const minDscr = Math.min(...r.years.map((y) => y.dscr ?? Infinity));
  if (minDscr < 1) add("high", "원리금 상환 부족", `보유기간 중 최저 DSCR이 ${minDscr.toFixed(2)}배로, NOI만으로 원리금을 낼 수 없는 해가 있습니다.`);
  else if (minDscr < 1.25) add("mid", "DSCR 여유 부족", `최저 DSCR ${minDscr.toFixed(2)}배입니다. 통상 대주가 요구하는 1.2~1.3배 수준과 비교해 여유가 작습니다.`);
  if (r.ltv > 0.7) add("high", "높은 LTV", `LTV ${fmtPct(r.ltv, 1)}입니다. 자산가치가 조금만 하락해도 자기자본 손실이 커집니다.`);
  else if (r.ltv > 0.6) add("mid", "LTV 주의", `LTV ${fmtPct(r.ltv, 1)}입니다. 선순위 대출만으로 조달이 가능한지 확인하세요.`);
  if (i.loanAmount > 0 && r.goingInCap < i.loanRatePct / 100)
    add("high", "역레버리지", `매입 Cap Rate ${fmtPct(r.goingInCap)}가 대출금리 ${i.loanRatePct}%보다 낮아, 차입할수록 운영 단계 수익률이 떨어집니다.`);
  if (r.debtYield != null && r.debtYield < 0.08) add("mid", "Debt Yield 8% 미만", `Debt Yield ${fmtPct(r.debtYield)}입니다. 만기 시점의 재대출(리파이낸싱) 여력이 제한될 수 있습니다.`);
  if (i.exitCapPct / 100 < r.goingInCap) add("mid", "낙관적인 매각 Cap Rate", `매각 Cap Rate(${i.exitCapPct}%)가 매입 Cap Rate(${fmtPct(r.goingInCap)})보다 낮습니다. 시장금리 하락이나 가치 개선 근거가 필요합니다.`);
  if (r.exitShare != null && r.exitShare > 0.6) add("mid", "매각차익 의존", `자기자본 총이익의 ${fmtPct(r.exitShare, 0)}가 매각에서 발생합니다. 매각가 하락에 민감한 구조입니다.`);
  if (i.vacancyPct < 3) add("low", "낮은 공실률 가정", `공실률 ${i.vacancyPct}%는 임차인 교체 기간(다운타임)이 반영되지 않았을 수 있습니다.`);
  if (i.rentGrowthPct > i.opexGrowthPct + 2) add("low", "임대료 상승률 가정", "임대료 상승률이 운영비 상승률보다 2%p 넘게 높습니다. 임대차 계약의 인상 조항으로 뒷받침되는지 확인하세요.");
  if (i.loanAmount > 0 && (i.repayment === "bullet" || i.repayment === "partial")) add("low", "만기 상환 위험", "만기에 큰 원금을 한 번에 갚아야 합니다. 매각이 늦어질 때의 대출 연장 조건을 확인하세요.");
  const term = i.loanTermYears;
  if (i.loanAmount > 0 && term > 0 && term < i.holdYears) {
    const k = Math.min(r.years.length - 1, Math.floor(term)), bal = r.loan[Math.max(0, Math.ceil(term) - 1)].closing;
    add("mid", "보유 중 대출 만기", `${term}년 뒤 대출 만기가 와서 약 ${fmtMoney(bal)}을 금리 ${i.refiRatePct}%로 다시 빌린다고 가정했습니다. 그때의 Debt Yield는 ${bal > 0 ? fmtPct(r.years[k].noi / bal) : "—"}입니다. 재대출이 거절되면 매각하거나 자기자본을 더 넣어야 합니다.`);
  }
  if (i.mgmtFeePerPy > 0 && !i.vacMgmt && i.vacancyPct > 0) add("low", "관리비 공실 미반영", "공실 면적에서도 관리비를 받는다고 가정했습니다. 실제 관리비 부과 방식을 확인하세요.");
  if (r.equityNpv < 0) add("mid", "요구수익률 미달", `자기자본 요구수익률 ${i.equityDiscountPct}% 기준 NPV가 음수입니다.`);
  const order = { high: 0, mid: 1, low: 2 };
  return out.sort((a, b) => order[a.level] - order[b.level]);
}

export interface Grid { rowLabel: string; colLabel: string; rows: number[]; cols: number[]; values: (number | null)[][]; /** 현재 가정이 있는 [행, 열] */ base?: [number, number] }

/** 민감도 변수. add는 기준값에 더하는 변화이고 비율 변수는 기준값에 곱합니다. */
export const CRE_VARS = {
  exitCap: { name: "매각 Cap Rate", unit: "%", steps: [-1, -0.5, 0, 0.5, 1], at: (i: CreInput, d: number) => i.exitCapPct + d, set: (d: number, i: CreInput) => ({ exitCapPct: i.exitCapPct + d }) },
  rate: { name: "대출금리", unit: "%", steps: [-1, -0.5, 0, 0.5, 1], at: (i: CreInput, d: number) => i.loanRatePct + d, set: (d: number, i: CreInput) => ({ loanRatePct: i.loanRatePct + d, refiRatePct: Math.max(0, i.refiRatePct + d) }) },
  vacancy: { name: "공실률", unit: "%", steps: [-5, -2.5, 0, 5, 10], at: (i: CreInput, d: number) => i.vacancyPct + d, set: (d: number, i: CreInput) => ({ vacancyPct: i.vacancyPct + d }) },
  rent: { name: "임대료 변동", unit: "%", steps: [-10, -5, 0, 5, 10], at: (_: CreInput, d: number) => d, set: (d: number, i: CreInput) => ({ rentPerPy: i.rentPerPy * (1 + d / 100) }) },
  growth: { name: "임대료 상승률", unit: "%", steps: [-2, -1, 0, 1, 2], at: (i: CreInput, d: number) => i.rentGrowthPct + d, set: (d: number, i: CreInput) => ({ rentGrowthPct: i.rentGrowthPct + d }) },
} as const;
export type CreVar = keyof typeof CRE_VARS;

/** 두 변수를 함께 바꿨을 때의 자기자본 IRR. 음수 금리처럼 있을 수 없는 값은 뺍니다. */
export function creSensitivity(i: CreInput, row: CreVar = "exitCap", col: CreVar = "growth"): Grid {
  const ok = (k: CreVar) => CRE_VARS[k].steps.filter((d) => { const v = CRE_VARS[k].at(i, d); return k === "exitCap" ? v > 0 : k === "rate" ? v >= 0 : k === "vacancy" ? v >= 0 && v <= 100 : true; });
  const rs = ok(row), cs = ok(col), show = (k: CreVar, ds: number[]) => ds.map((d) => +CRE_VARS[k].at(i, d).toFixed(4));
  return {
    rowLabel: `${CRE_VARS[row].name}(%)`, colLabel: `${CRE_VARS[col].name}(%)`, rows: show(row, rs), cols: show(col, cs), base: [rs.indexOf(0), cs.indexOf(0)],
    values: rs.map((r) => cs.map((c) => analyzeCre({ ...i, ...CRE_VARS[row].set(r, i), ...CRE_VARS[col].set(c, i) }).leveredIrr)),
  };
}

export type ScenarioId = "up" | "base" | "down";
export const SCENARIO_LABEL: Record<ScenarioId, string> = { up: "낙관", base: "기준", down: "비관" };
export const scenarioInput = (i: CreInput, d: ScenarioDelta): CreInput => ({
  ...i, rentPerPy: i.rentPerPy * (1 + d.rent / 100), vacancyPct: Math.min(100, Math.max(0, i.vacancyPct + d.vacancy)), opex: i.opex * (1 + d.opex / 100),
  loanRatePct: Math.max(0, i.loanRatePct + d.rate), refiRatePct: Math.max(0, i.refiRatePct + d.rate), exitCapPct: Math.max(0.1, i.exitCapPct + d.cap), rentGrowthPct: i.rentGrowthPct + d.growth,
});
export function creScenarios(raw: CreInput): { id: ScenarioId; input: CreInput; result: CreResult }[] {
  const i = normalizeCre(raw), s = i.scenarios ?? SCENARIO_DEFAULT;
  return (["up", "base", "down"] as const).map((id) => { const input = id === "base" ? i : scenarioInput(i, s[id]); return { id, input, result: analyzeCre(input) }; });
}

export interface TornadoRow { name: string; change: string; low: number | null; high: number | null }

/** 변수별 불리/유리 변화에 따른 자기자본 IRR */
export function creTornado(i: CreInput): TornadoRow[] {
  const run = (p: Partial<CreInput>) => analyzeCre({ ...i, ...p }).leveredIrr;
  const rows: TornadoRow[] = [
    { name: "매각 Cap Rate", change: "±0.5%p", low: run({ exitCapPct: i.exitCapPct + 0.5 }), high: i.exitCapPct > 0.5 ? run({ exitCapPct: i.exitCapPct - 0.5 }) : null },
    { name: "임대료", change: "±5%", low: run({ rentPerPy: i.rentPerPy * 0.95 }), high: run({ rentPerPy: i.rentPerPy * 1.05 }) },
    { name: "공실률", change: "±5%p", low: run({ vacancyPct: Math.min(100, i.vacancyPct + 5) }), high: run({ vacancyPct: Math.max(0, i.vacancyPct - 5) }) },
    { name: "운영비", change: "±10%", low: run({ opex: i.opex * 1.1 }), high: run({ opex: i.opex * 0.9 }) },
    { name: "대출금리", change: "±1%p", low: run({ loanRatePct: i.loanRatePct + 1 }), high: run({ loanRatePct: Math.max(0, i.loanRatePct - 1) }) },
  ];
  const span = (r: TornadoRow) => Math.abs((r.high ?? 0) - (r.low ?? 0));
  return rows.sort((a, b) => span(b) - span(a));
}

/** 목표 자기자본 IRR을 만족하는 매입가격 (LTV 고정) */
export function priceForTargetIrr(i: CreInput, targetIrrPct: number): number | null {
  const ltv = i.loanAmount / i.purchasePrice;
  const f = (price: number) => {
    const c = { ...i, purchasePrice: price, loanAmount: price * ltv };
    const r = analyzeCre(c);
    return r.equity > 0 ? npv(targetIrrPct / 100, r.leveredFlows) : NaN;
  };
  return solve(f, i.purchasePrice * 0.2, i.purchasePrice * 4);
}

/** 자산 NPV가 0이 되는 매입가격: 대출과 무관하게 자산 할인율을 만족하는 값 */
export function priceForAssetReturn(i: CreInput): number | null {
  return solve((purchasePrice) => npv(i.assetDiscountPct / 100, analyzeCre({ ...i, purchasePrice, loanAmount: 0 }).unleveredFlows), i.purchasePrice * 0.2, i.purchasePrice * 4);
}

export interface Trace { name: string; formula: string; values: string; result: string; meaning: string }
/** 결과마다 공식, 대입한 값, 결과, 실무적 의미를 만듭니다. 화면과 보고서가 함께 씁니다. */
export function creTrace(raw: CreInput, r: CreResult): Trace[] {
  const i = normalizeCre(raw), y = r.years[0], m = fmtMoney, py = fmtNum(toPyeong(i.leasableArea), 1), N = i.holdYears;
  const exposed = [i.vacRent && "임대료", i.vacMgmt && "관리비", i.vacOther && "기타수입"].filter(Boolean).join("·") || "없음";
  const flow = (f: number[]) => f.map((v, k) => `${k}년 ${fmtEok(v)}`).join(", ") + " (억원)";
  const noi = r.exit.noiBasis;
  return [
    { name: "GPI", formula: "(월 임대료 + 월 관리비) × 임대면적 × 12 + 기타수입", values: `(${fmtNum(i.rentPerPy)} + ${fmtNum(i.mgmtFeePerPy)})원 × ${py}평 × 12 + ${m(i.otherIncome)}`, result: m(y.gpi), meaning: "공실 없이 모두 임대했을 때의 1년차 수입입니다." },
    { name: "공실손실", formula: "공실을 적용하는 수입 × 공실률", values: `적용 항목(${exposed}) × ${fmtNum(i.vacancyPct)}%`, result: m(y.vacancyLoss), meaning: "빈 공간 때문에 받지 못하는 수입입니다. 항목별 적용 여부를 바꿀 수 있습니다." },
    { name: "NOI", formula: "GPI − 공실손실 − 운영비", values: `${m(y.gpi)} − ${m(y.vacancyLoss)} − ${m(y.opex)}`, result: m(y.noi), meaning: "대출과 무관하게 자산 자체가 버는 돈입니다. CAPEX는 빼지 않습니다." },
    { name: "매입 Cap Rate", formula: "1년차 NOI ÷ 매입가격", values: `${m(y.noi)} ÷ ${m(i.purchasePrice)}`, result: fmtPct(r.goingInCap), meaning: "전액 현금으로 샀을 때의 첫해 수익률입니다. 대출금리보다 낮으면 역레버리지가 생깁니다." },
    { name: "총투자비", formula: "매입가격 + 취득 부대비용 + 초기 CAPEX + 대출수수료", values: `${m(i.purchasePrice)} + ${m(r.acquisitionCost)} + ${m(i.initialCapex)} + ${m(r.loanFee)}`, result: m(r.totalUses), meaning: "취득을 마칠 때까지 필요한 돈 전체입니다." },
    { name: "투입 자기자본", formula: "총투자비 − 대출금 − 승계 보증금", values: `${m(r.totalUses)} − ${m(i.loanAmount)} − ${m(i.deposit)}`, result: m(r.equity), meaning: "투자자가 실제로 넣는 돈입니다. 승계 보증금은 매각 때 돌려주거나 넘겨야 할 빚입니다." },
    { name: "LTV", formula: "대출금 ÷ 매입가격", values: `${m(i.loanAmount)} ÷ ${m(i.purchasePrice)}`, result: fmtPct(r.ltv, 1), meaning: "가격이 얼마나 떨어져도 대출 원금이 지켜지는지 보여줍니다." },
    { name: "DSCR", formula: "NOI ÷ 연간 원리금", values: `${m(y.noi)} ÷ ${m(y.debtService)}`, result: fmtX(r.dscr), meaning: "1배 아래면 NOI로 원리금을 낼 수 없습니다. 대주는 보통 1.2~1.3배 이상을 요구합니다." },
    { name: "Debt Yield", formula: "NOI ÷ 대출금", values: `${m(y.noi)} ÷ ${m(i.loanAmount)}`, result: fmtPct(r.debtYield), meaning: "대주가 자산을 넘겨받았을 때의 수익률로, 만기 재대출 여력을 볼 때 씁니다." },
    { name: "세전현금흐름", formula: "NOI − CAPEX − 이자 − 원금상환", values: `${m(y.noi)} − ${m(y.capex)} − ${m(y.interest)} − ${m(y.principal)}`, result: m(y.btcf), meaning: "1년차에 투자자에게 남는 현금입니다." },
    { name: "매각가격", formula: `${i.exitBasis === "forward" ? `${N + 1}년차` : `${N}년차`} NOI ÷ 매각 Cap Rate`, values: `${m(noi)} ÷ ${fmtNum(i.exitCapPct)}%`, result: m(r.exit.grossPrice), meaning: "다음 매수자가 그 NOI를 얼마에 사줄지에 대한 가정입니다. 결과에 미치는 영향이 가장 큽니다." },
    { name: "자기자본 회수액", formula: "매각가격 − 매각비용 − 대출 잔액 − 보증금", values: `${m(r.exit.grossPrice)} − ${m(r.exit.sellingCost)} − ${m(r.exit.loanPayoff)} − ${m(r.exit.depositReturn)}`, result: m(r.exit.netToEquity), meaning: "매각 때 투자자가 가져가는 돈입니다. 보증금은 매수인에게 인계하든 임차인에게 반환하든 같은 금액이 빠집니다." },
    { name: "자산 IRR (무차입)", formula: "무차입 현금흐름의 NPV를 0으로 만드는 할인율", values: flow(r.unleveredFlows), result: fmtPct(r.unleveredIrr), meaning: `대출이 없을 때 자산 자체의 수익률입니다. 자산 할인율 ${fmtNum(i.assetDiscountPct)}%와 비교합니다.` },
    { name: "자산 NPV", formula: `무차입 현금흐름을 ${fmtNum(i.assetDiscountPct)}%로 할인한 합`, values: flow(r.unleveredFlows), result: m(r.assetNpv), meaning: "0보다 크면 자산 할인율보다 더 번다는 뜻입니다." },
    { name: "자기자본 IRR (차입)", formula: "자기자본 현금흐름의 NPV를 0으로 만드는 할인율", values: flow(r.leveredFlows), result: fmtPct(r.leveredIrr), meaning: `대출 효과까지 반영한 투자자의 연 수익률입니다. 자기자본 요구수익률 ${fmtNum(i.equityDiscountPct)}%와 비교합니다.` },
    { name: "자기자본 NPV", formula: `자기자본 현금흐름을 ${fmtNum(i.equityDiscountPct)}%로 할인한 합`, values: flow(r.leveredFlows), result: m(r.equityNpv), meaning: "0보다 크면 투자자의 요구수익률을 넘습니다." },
    { name: "Equity Multiple", formula: "(누적 세전현금흐름 + 자기자본 회수액) ÷ 투입 자기자본", values: `(${m(r.years.reduce((a, b) => a + b.btcf, 0))} + ${m(r.exit.netToEquity)}) ÷ ${m(r.equity)}`, result: fmtX(r.equityMultiple), meaning: "넣은 돈이 총 몇 배로 돌아오는지입니다. 기간을 반영하지 않아 IRR과 함께 봅니다." },
  ];
}
