import { irr, loanSchedule, npv, solve, type LoanYear, type RepaymentType } from "./finance";
import { fmtPct, toPyeong } from "../units";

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
  holdYears: number;
  exitCapPct: number;
  exitBasis: "forward" | "trailing";
  sellingCostPct: number;
  /** 자산(무차입) 할인율 */
  assetDiscountPct: number;
  /** 자기자본 요구수익률 */
  equityDiscountPct: number;
}

export const CRE_DEFAULT: CreInput = {
  purchasePrice: 500e8, acquisitionCostPct: 5.6, initialCapex: 10e8,
  leasableArea: 9917.355371900827, rentPerPy: 75000, mgmtFeePerPy: 33000, otherIncome: 1.2e8, deposit: 22e8,
  vacancyPct: 5, opex: 11e8, opexGrowthPct: 2.5, annualCapex: 1e8, rentGrowthPct: 3,
  loanAmount: 280e8, loanRatePct: 4.5, loanFeePct: 1, repayment: "bullet", amortYears: 20, graceYears: 0,
  holdYears: 5, exitCapPct: 5, exitBasis: "forward", sellingCostPct: 1, assetDiscountPct: 6.5, equityDiscountPct: 9,
};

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
  for (const k of ["initialCapex", "mgmtFeePerPy", "otherIncome", "deposit", "opex", "annualCapex", "loanAmount", "loanRatePct", "loanFeePct", "acquisitionCostPct", "sellingCostPct", "graceYears", "rentPerPy"] as const)
    set(k, (i[k] as number) < 0, "0 이상이어야 합니다.");
  set("purchasePrice", i.purchasePrice <= 0, "매입가격은 0보다 커야 합니다.");
  set("leasableArea", i.leasableArea <= 0, "임대면적은 0보다 커야 합니다.");
  set("vacancyPct", i.vacancyPct < 0 || i.vacancyPct > 100, "0~100% 범위로 입력하세요.");
  set("exitCapPct", i.exitCapPct <= 0 || i.exitCapPct > 50, "0% 초과 50% 이하로 입력하세요.");
  set("holdYears", !Number.isInteger(i.holdYears) || i.holdYears < 1 || i.holdYears > 30, "1~30 사이의 정수로 입력하세요.");
  set("amortYears", i.repayment !== "bullet" && (i.amortYears <= 0 || i.amortYears > 50), "0년 초과 50년 이하로 입력하세요.");
  set("loanRatePct", i.loanRatePct > 50, "50% 이하로 입력하세요.");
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
  const gpi = ((i.rentPerPy + i.mgmtFeePerPy) * toPyeong(i.leasableArea) * 12 + i.otherIncome) * g;
  const vacancyLoss = (gpi * i.vacancyPct) / 100;
  const egi = gpi - vacancyLoss;
  const opex = i.opex * Math.pow(1 + i.opexGrowthPct / 100, y - 1);
  return { gpi, vacancyLoss, egi, opex, noi: egi - opex };
}

export function analyzeCre(i: CreInput): CreResult {
  const acquisitionCost = (i.purchasePrice * i.acquisitionCostPct) / 100;
  const loanFee = (i.loanAmount * i.loanFeePct) / 100;
  const baseCost = i.purchasePrice + acquisitionCost + i.initialCapex;
  const totalUses = baseCost + loanFee;
  const equity = totalUses - i.loanAmount - i.deposit;
  const loan = loanSchedule({
    principal: i.loanAmount, annualRate: i.loanRatePct / 100, type: i.repayment,
    years: i.holdYears, amortYears: i.amortYears, graceYears: i.graceYears,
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
  const occ = 1 - i.vacancyPct / 100;
  const beRent = occ > 0 ? (fixed / occ - i.otherIncome) / (py * 12) - i.mgmtFeePerPy : null;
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
      occupancy: first.gpi > 0 ? fixed / first.gpi : null,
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
  if (i.loanAmount > 0 && i.repayment === "bullet") add("low", "만기 상환 위험", "만기일시상환 구조로 원금이 줄지 않습니다. 매각 지연 시 대출 연장 조건을 확인하세요.");
  if (r.equityNpv < 0) add("mid", "요구수익률 미달", `자기자본 요구수익률 ${i.equityDiscountPct}% 기준 NPV가 음수입니다.`);
  const order = { high: 0, mid: 1, low: 2 };
  return out.sort((a, b) => order[a.level] - order[b.level]);
}

export interface Grid { rowLabel: string; colLabel: string; rows: number[]; cols: number[]; values: (number | null)[][] }

/** 매각 Cap Rate × 임대료 상승률 → 자기자본 IRR */
export function creSensitivity(i: CreInput): Grid {
  const rows = [-1, -0.5, 0, 0.5, 1].map((d) => +(i.exitCapPct + d).toFixed(4)).filter((v) => v > 0);
  const cols = [-2, -1, 0, 1, 2].map((d) => +(i.rentGrowthPct + d).toFixed(4));
  return {
    rowLabel: "매각 Cap Rate(%)", colLabel: "임대료 상승률(%)", rows, cols,
    values: rows.map((exitCapPct) => cols.map((rentGrowthPct) => analyzeCre({ ...i, exitCapPct, rentGrowthPct }).leveredIrr)),
  };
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
