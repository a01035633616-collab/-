import { irr, solve } from "./finance";
import type { Grid, Risk, TornadoRow } from "./cre";
import { fmtMoney, fmtPct, toPyeong } from "../units";
import { ZONES } from "./zoning";

export type DevType = "apartment" | "officetel" | "mixed" | "office" | "retail" | "logistics";
export const DEV_TYPE_LABEL: Record<DevType, string> = {
  apartment: "공동주택", officetel: "오피스텔", mixed: "주상복합", office: "오피스", retail: "상업시설", logistics: "물류센터",
};

/** 금액은 원, 면적은 ㎡, 단가는 원/평, 비율은 % 숫자 */
export interface DevInput {
  type: DevType;
  siteArea: number;
  landPrice: number;
  landTaxPct: number;
  zone: string;
  bcrPct: number;
  farPct: number;
  /** 지상 연면적 (용적률 산정용) */
  gfaAbove: number;
  gfaBelow: number;
  salesArea: number;
  /** 분양: 원/평, 통매각: 사용하지 않음 */
  salesPricePerPy: number;
  revenueMode: "presale" | "exit";
  /** 통매각 시 안정화 NOI (원/년) */
  stabilizedNoi: number;
  exitCapPct: number;
  constructionPerPy: number;
  designCost: number;
  permitCost: number;
  marketingPct: number;
  otherCost: number;
  contingencyPct: number;
  financeMode: "auto" | "manual";
  manualFinanceCost: number;
  equity: number;
  loanLimit: number;
  loanRatePct: number;
  loanFeePct: number;
  /** 착공 전 준비기간(개월) */
  preMonths: number;
  buildMonths: number;
  /** 착공 후 분양 개시(개월) */
  salesStart: number;
  /** 분양 소진기간(개월) */
  salesMonths: number;
  sellThroughPct: number;
  contractPct: number;
  middlePct: number;
}

const base: Omit<DevInput, "type"> = {
  siteArea: 3305.785123966942, landPrice: 300e8, landTaxPct: 4.6, zone: "제3종일반주거지역", bcrPct: 50, farPct: 250,
  gfaAbove: 8264.462809917355, gfaBelow: 4958.677685950413, salesArea: 8264.462809917355, salesPricePerPy: 3200e4,
  revenueMode: "presale", stabilizedNoi: 0, exitCapPct: 5, constructionPerPy: 850e4, designCost: 12e8, permitCost: 10e8,
  marketingPct: 3, otherCost: 15e8, contingencyPct: 3, financeMode: "auto", manualFinanceCost: 60e8,
  equity: 120e8, loanLimit: 450e8, loanRatePct: 7, loanFeePct: 2, preMonths: 6, buildMonths: 30, salesStart: 2,
  salesMonths: 10, sellThroughPct: 100, contractPct: 10, middlePct: 60,
};
/** 유형별 예시값. 실제 시세가 아닌 연습용 가정입니다. */
export const DEV_PRESETS: Record<DevType, DevInput> = {
  apartment: { ...base, type: "apartment" },
  officetel: { ...base, type: "officetel", zone: "일반상업지역", bcrPct: 60, farPct: 800, gfaAbove: 26446.280991735537, gfaBelow: 9917.355371900827, salesArea: 26446.280991735537, landPrice: 600e8, salesPricePerPy: 2300e4, constructionPerPy: 800e4, designCost: 25e8, permitCost: 20e8, otherCost: 30e8, equity: 250e8, loanLimit: 1100e8, buildMonths: 34 },
  mixed: { ...base, type: "mixed", zone: "준주거지역", bcrPct: 60, farPct: 400, gfaAbove: 13223.140495867769, gfaBelow: 6611.570247933884, salesArea: 13223.140495867769, landPrice: 420e8, salesPricePerPy: 3000e4, constructionPerPy: 880e4, designCost: 18e8, permitCost: 15e8, otherCost: 20e8, equity: 170e8, loanLimit: 700e8, buildMonths: 36 },
  office: { ...base, type: "office", zone: "일반상업지역", bcrPct: 60, farPct: 800, gfaAbove: 26446.280991735537, gfaBelow: 9917.355371900827, salesArea: 33057.85123966942, landPrice: 1000e8, revenueMode: "exit", stabilizedNoi: 118e8, exitCapPct: 4.8, constructionPerPy: 900e4, designCost: 35e8, permitCost: 20e8, marketingPct: 1, otherCost: 35e8, equity: 500e8, loanLimit: 1700e8, loanRatePct: 6, buildMonths: 32 },
  retail: { ...base, type: "retail", zone: "근린상업지역", bcrPct: 60, farPct: 400, gfaAbove: 13223.140495867769, gfaBelow: 3305.785123966942, salesArea: 9917.355371900827, landPrice: 450e8, salesPricePerPy: 4200e4, constructionPerPy: 750e4, designCost: 15e8, permitCost: 12e8, marketingPct: 5, otherCost: 20e8, equity: 180e8, loanLimit: 700e8, buildMonths: 24 },
  logistics: { ...base, type: "logistics", siteArea: 33057.85123966942, zone: "계획관리지역", bcrPct: 40, farPct: 100, gfaAbove: 33057.85123966942, gfaBelow: 6611.570247933884, salesArea: 39669.421487603306, landPrice: 180e8, revenueMode: "exit", stabilizedNoi: 47e8, exitCapPct: 5.8, constructionPerPy: 320e4, designCost: 12e8, permitCost: 15e8, marketingPct: 1, otherCost: 15e8, equity: 150e8, loanLimit: 550e8, loanRatePct: 6.5, buildMonths: 18 },
};

export interface DevMonth {
  month: number;
  revenue: number;
  land: number;
  construction: number;
  soft: number;
  finance: number;
  equityIn: number;
  loanDraw: number;
  loanRepay: number;
  loanBalance: number;
  shortfall: number;
  cash: number;
}

export interface DevResult {
  revenue: number;
  costs: { land: number; landTax: number; construction: number; design: number; permit: number; marketing: number; other: number; contingency: number; interest: number; fee: number };
  financeCost: number;
  totalCost: number;
  profit: number;
  marginOnRevenue: number | null;
  marginOnCost: number;
  roe: number;
  equityIrr: number | null;
  /** 분양: 원/평, 통매각: null */
  breakEvenPricePerPy: number | null;
  breakEvenSellThrough: number | null;
  breakEvenExitValue: number | null;
  funding: { equity: number; loan: number; receipts: number; shortfall: number };
  peakLoan: number;
  endLoan: number;
  months: DevMonth[];
  totalGfa: number;
  footprintMax: number;
  actualFarPct: number;
  warnings: string[];
  risks: Risk[];
}

export function validateDev(i: DevInput): Partial<Record<keyof DevInput, string>> {
  const e: Partial<Record<keyof DevInput, string>> = {};
  (Object.keys(base) as (keyof typeof base)[]).forEach((k) => {
    if (typeof base[k] !== "number") return;
    if (!Number.isFinite(i[k] as number)) e[k] = "숫자를 입력하세요.";
    else if ((i[k] as number) < 0) e[k] = "0 이상이어야 합니다.";
  });
  const set = (k: keyof DevInput, bad: boolean, msg: string) => { if (!e[k] && bad) e[k] = msg; };
  set("siteArea", i.siteArea <= 0, "토지면적은 0보다 커야 합니다.");
  set("salesArea", i.salesArea <= 0, "면적은 0보다 커야 합니다.");
  set("equity", i.equity <= 0, "자기자본은 0보다 커야 합니다.");
  set("bcrPct", i.bcrPct <= 0 || i.bcrPct > 100, "0% 초과 100% 이하로 입력하세요.");
  set("farPct", i.farPct <= 0 || i.farPct > 2000, "0% 초과 2,000% 이하로 입력하세요.");
  set("sellThroughPct", i.sellThroughPct > 100, "100% 이하로 입력하세요.");
  set("middlePct", i.contractPct + i.middlePct > 100, "계약금 + 중도금이 100%를 넘을 수 없습니다.");
  set("contractPct", i.contractPct > 100, "100% 이하로 입력하세요.");
  set("marketingPct", i.marketingPct >= 100, "100% 미만으로 입력하세요.");
  for (const [k, lo, hi] of [["preMonths", 0, 60], ["buildMonths", 1, 84], ["salesStart", 0, 84], ["salesMonths", 1, 84]] as const)
    set(k, !Number.isInteger(i[k]) || i[k] < lo || i[k] > hi, `${lo}~${hi} 사이의 정수로 입력하세요.`);
  if (i.revenueMode === "presale") set("salesStart", i.salesStart + i.salesMonths > i.buildMonths, "분양은 준공 전에 끝나야 합니다. (분양 개시 + 소진기간 ≤ 공사기간)");
  if (i.revenueMode === "exit") set("exitCapPct", i.exitCapPct <= 0, "Cap Rate는 0보다 커야 합니다.");
  if (i.gfaAbove + i.gfaBelow <= 0) set("gfaAbove", true, "연면적은 0보다 커야 합니다.");
  return e;
}

function revenueOf(i: DevInput) {
  return i.revenueMode === "presale"
    ? toPyeong(i.salesArea) * i.salesPricePerPy * (i.sellThroughPct / 100)
    : i.stabilizedNoi / (i.exitCapPct / 100);
}

/**
 * 월별 자금수지 엔진.
 * 순서: 비용(이자 포함) 발생 → 분양수입 → 보유현금 → 자기자본 → PF대출 → 부족분(추가 자기자본).
 * 이자는 전월 말 잔액에 부과하므로 순환참조가 없습니다. 잉여현금은 PF대출을 우선 상환합니다.
 */
function simulate(i: DevInput) {
  const revenue = revenueOf(i);
  const landTax = (i.landPrice * i.landTaxPct) / 100;
  const construction = toPyeong(i.gfaAbove + i.gfaBelow) * i.constructionPerPy;
  const marketing = (revenue * i.marketingPct) / 100;
  const contingency = ((construction + i.designCost + i.permitCost + i.otherCost) * i.contingencyPct) / 100;
  const fee = i.financeMode === "auto" ? (i.loanLimit * i.loanFeePct) / 100 : 0;
  const start = i.preMonths; // 착공 월
  const end = i.preMonths + i.buildMonths; // 준공 월
  const N = end;
  const rev = new Array<number>(N + 1).fill(0);
  if (i.revenueMode === "exit") rev[end] = revenue;
  else {
    const s0 = start + i.salesStart;
    for (let k = 0; k < i.salesMonths; k++) {
      const m = s0 + k + 1;
      const unit = revenue / i.salesMonths;
      rev[m] += (unit * i.contractPct) / 100;
      // 중도금: 계약 다음 달부터 준공 직전까지 6회 이내 균등 납부
      const slots = Math.max(0, end - m - 1);
      const cnt = Math.min(6, slots);
      const mid = (unit * i.middlePct) / 100;
      if (cnt === 0) rev[end] += mid;
      else for (let c = 1; c <= cnt; c++) rev[m + Math.round((c * slots) / cnt)] += mid / cnt;
      rev[end] += (unit * (100 - i.contractPct - i.middlePct)) / 100;
    }
  }
  const mStart = i.revenueMode === "exit" ? start : start + i.salesStart;
  const mLen = i.revenueMode === "exit" ? i.buildMonths : i.salesMonths;
  const months: DevMonth[] = [];
  let bal = 0;
  let cash = 0;
  let eqUsed = 0;
  let interest = 0;
  let peak = 0;
  let short = 0;
  const flows: number[] = [];
  for (let m = 0; m <= N; m++) {
    const land = m === 0 ? i.landPrice + landTax : 0;
    const inBuild = m > start && m <= end;
    const cons = inBuild ? construction / i.buildMonths : 0;
    let soft = 0;
    const preCost = i.designCost + i.permitCost;
    if (i.preMonths === 0) soft += m === 0 ? preCost : 0;
    else if (m >= 1 && m <= start) soft += preCost / i.preMonths;
    if (m > mStart && m <= mStart + mLen) soft += marketing / mLen;
    if (inBuild) soft += (i.otherCost + contingency) / i.buildMonths;
    let int = 0;
    if (i.financeMode === "auto") int = (bal * i.loanRatePct) / 100 / 12;
    const manual = i.financeMode === "manual" && m > 0 ? i.manualFinanceCost / N : 0;
    interest += int + manual;
    const finance = int + manual + (m === 0 ? fee : 0);
    const net = rev[m] - land - cons - soft - finance;
    let equityIn = 0;
    let draw = 0;
    let repay = 0;
    let sf = 0;
    cash += net;
    if (cash < 0) {
      let need = -cash;
      equityIn = Math.min(need, i.equity - eqUsed); need -= equityIn; eqUsed += equityIn;
      draw = Math.min(need, Math.max(0, i.loanLimit - bal)); need -= draw; bal += draw;
      sf = need; short += sf;
      cash = 0;
    } else if (bal > 0) {
      repay = Math.min(cash, bal); bal -= repay; cash -= repay;
    }
    if (sf < 1e-3) { short -= sf; sf = 0; }
    peak = Math.max(peak, bal);
    flows.push(-(equityIn + sf));
    months.push({ month: m, revenue: rev[m], land, construction: cons, soft, finance, equityIn, loanDraw: draw, loanRepay: repay, loanBalance: bal, shortfall: sf, cash });
  }
  // 준공 시점에 남은 현금은 자기자본에 배분, 미상환 PF는 자기자본이 부담
  flows[N] += cash - bal;
  const costs = { land: i.landPrice, landTax, construction, design: i.designCost, permit: i.permitCost, marketing, other: i.otherCost, contingency, interest, fee };
  const totalCost = Object.values(costs).reduce((a, b) => a + b, 0);
  return { revenue, costs, totalCost, profit: revenue - totalCost, months, flows, eqUsed, short, peak, endLoan: bal };
}

export function analyzeDev(i: DevInput): DevResult {
  const s = simulate(i);
  const mIrr = irr(s.flows).rate;
  const equityTotal = s.eqUsed + s.short;
  const loanDrawn = s.months.reduce((a, m) => a + m.loanDraw, 0);
  const presale = i.revenueMode === "presale";
  const profitAt = (p: Partial<DevInput>) => simulate({ ...i, ...p }).profit;
  const bePrice = presale && i.sellThroughPct > 0 ? solve((x) => profitAt({ salesPricePerPy: x }), 0, Math.max(1, i.salesPricePerPy) * 20) : null;
  const beSell = presale ? solve((x) => profitAt({ sellThroughPct: x }), 0, 100) : null;
  let beExit: number | null = null;
  if (!presale) {
    const noi = solve((x) => profitAt({ stabilizedNoi: x }), 0, Math.max(1e8, i.stabilizedNoi) * 50);
    beExit = noi == null ? null : noi / (i.exitCapPct / 100);
  }
  const actualFarPct = (i.gfaAbove / i.siteArea) * 100;
  const footprintMax = (i.siteArea * i.bcrPct) / 100;
  const warnings: string[] = [];
  if (actualFarPct > i.farPct + 0.01) warnings.push(`지상 연면적 기준 용적률이 ${actualFarPct.toFixed(1)}%로 입력한 용적률 ${i.farPct}%를 초과합니다.`);
  const z = ZONES.find((x) => x.name === i.zone);
  if (z && i.farPct > z.farMax) warnings.push(`${z.name}의 시행령상 용적률 상한은 ${z.farMax}%입니다. 입력값 ${i.farPct}%는 별도 인센티브 근거가 필요합니다.`);
  if (z && i.bcrPct > z.bcr) warnings.push(`${z.name}의 시행령상 건폐율 상한은 ${z.bcr}%입니다. 입력값 ${i.bcrPct}%를 확인하세요.`);
  if (i.salesArea > (i.gfaAbove + i.gfaBelow) * 1.0001) warnings.push("분양(전용+공용)면적이 총연면적보다 큽니다. 면적 기준을 확인하세요.");

  const r: DevResult = {
    revenue: s.revenue, costs: s.costs, financeCost: s.costs.interest + s.costs.fee, totalCost: s.totalCost, profit: s.profit,
    marginOnRevenue: s.revenue > 0 ? s.profit / s.revenue : null,
    marginOnCost: s.profit / s.totalCost,
    roe: s.profit / Math.max(equityTotal, 1),
    equityIrr: mIrr == null ? null : Math.pow(1 + mIrr, 12) - 1,
    breakEvenPricePerPy: bePrice, breakEvenSellThrough: beSell == null ? null : beSell / 100, breakEvenExitValue: beExit,
    funding: { equity: s.eqUsed, loan: loanDrawn, receipts: s.totalCost - s.eqUsed - loanDrawn - s.short, shortfall: s.short },
    peakLoan: s.peak, endLoan: s.endLoan, months: s.months, totalGfa: i.gfaAbove + i.gfaBelow, footprintMax, actualFarPct, warnings, risks: [],
  };
  r.risks = devRisks(i, r);
  return r;
}

function devRisks(i: DevInput, r: DevResult): Risk[] {
  const out: Risk[] = [];
  const add = (level: Risk["level"], title: string, detail: string) => out.push({ level, title, detail });
  if (r.profit < 0) add("high", "사업손실", `현재 가정에서 ${fmtMoney(-r.profit)}의 손실이 발생합니다.`);
  else if ((r.marginOnRevenue ?? 0) < 0.1) add("mid", "낮은 사업이익률", `매출 대비 이익률이 ${fmtPct(r.marginOnRevenue, 1)}입니다. 공사비·분양가 변동을 흡수할 여유가 작습니다.`);
  if (r.funding.shortfall > 0) add("high", "자금 부족", `자기자본과 PF 한도로 충당하지 못하는 금액이 ${fmtMoney(r.funding.shortfall)}입니다. 추가 출자나 한도 증액이 필요하며, 부족분에는 이자를 반영하지 않았습니다.`);
  if (r.endLoan > 1) add("high", "PF 미상환", `준공 시점에 PF 잔액 ${fmtMoney(r.endLoan)}이 남습니다.`);
  const eqRatio = i.equity / r.totalCost;
  if (eqRatio < 0.05) add("high", "자기자본비율 5% 미만", `총사업비 대비 자기자본이 ${fmtPct(eqRatio, 1)}입니다. 신규 PF에 단계적으로 적용될 자기자본비율 기준(비주거 2027년 5%→2030년 20%, 주거 2029년 5%→2032년 20%)을 확인하세요.`);
  else if (eqRatio < 0.2) add("mid", "자기자본비율 20% 미만", `총사업비 대비 자기자본이 ${fmtPct(eqRatio, 1)}입니다. 단계적으로 20%까지 높아질 PF 자기자본비율 기준(비주거 2030년, 주거 2032년 예정)에 미달합니다.`);
  if (r.breakEvenSellThrough != null && r.breakEvenSellThrough > 0.85) add("mid", "높은 손익분기 분양률", `분양률이 ${fmtPct(r.breakEvenSellThrough, 1)} 이상이어야 손실을 피합니다.`);
  if (r.costs.land / r.totalCost > 0.45) add("mid", "토지비 비중", `토지비가 총사업비의 ${fmtPct(r.costs.land / r.totalCost, 0)}입니다. 매입가 협상 여지를 검토하세요.`);
  if (i.contingencyPct < 3) add("low", "예비비 부족", "예비비가 3% 미만입니다. 설계변경·물가상승 대응 여력을 확인하세요.");
  if (i.revenueMode === "presale" && i.salesMonths <= 3) add("low", "짧은 분양기간 가정", "초기 분양률이 높다는 전제입니다. 인근 유사 사업의 월별 소진율로 검증하세요.");
  const order = { high: 0, mid: 1, low: 2 };
  return out.sort((a, b) => order[a.level] - order[b.level]);
}

const revKey = (i: DevInput) => (i.revenueMode === "presale" ? "salesPricePerPy" : "stabilizedNoi") as "salesPricePerPy" | "stabilizedNoi";

/** 매출단가 × 공사비 변동률 → 사업이익(원) */
export function devSensitivity(i: DevInput): Grid {
  const cols = [-10, -5, 0, 5, 10];
  const rows = [-10, -5, 0, 5, 10];
  const k = revKey(i);
  return {
    rowLabel: "공사비 변동(%)", colLabel: `${i.revenueMode === "presale" ? "분양가" : "매각가"} 변동(%)`, rows, cols,
    values: rows.map((c) => cols.map((p) => simulate({ ...i, constructionPerPy: i.constructionPerPy * (1 + c / 100), [k]: i[k] * (1 + p / 100) }).profit)),
  };
}

export function devTornado(i: DevInput): TornadoRow[] {
  const run = (p: Partial<DevInput>) => simulate({ ...i, ...p }).profit;
  const k = revKey(i);
  const rows: TornadoRow[] = [
    { name: i.revenueMode === "presale" ? "분양가" : "매각가", change: "±10%", low: run({ [k]: i[k] * 0.9 }), high: run({ [k]: i[k] * 1.1 }) },
    { name: "공사비", change: "±10%", low: run({ constructionPerPy: i.constructionPerPy * 1.1 }), high: run({ constructionPerPy: i.constructionPerPy * 0.9 }) },
    { name: "토지비", change: "±10%", low: run({ landPrice: i.landPrice * 1.1 }), high: run({ landPrice: i.landPrice * 0.9 }) },
  ];
  if (i.financeMode === "auto") rows.push({ name: "PF 금리", change: "±2%p", low: run({ loanRatePct: i.loanRatePct + 2 }), high: run({ loanRatePct: Math.max(0, i.loanRatePct - 2) }) });
  if (i.revenueMode === "presale") rows.push({ name: "분양률", change: "−10%p", low: run({ sellThroughPct: Math.max(0, i.sellThroughPct - 10) }), high: run({ sellThroughPct: Math.min(100, i.sellThroughPct + 10) }) });
  const span = (r: TornadoRow) => Math.abs((r.high ?? 0) - (r.low ?? 0));
  return rows.sort((a, b) => span(b) - span(a));
}
