import { irr, solve } from "./finance";
import type { Grid, Risk, TornadoRow, Trace } from "./cre";
import { fmtMoney, fmtNum, fmtPct, toPyeong } from "../units";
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
  /** 토지 부대비용(중개·법무 등), 매입비 대비 */
  landExtraPct: number;
  /** 지하 공사비 단가. 0이면 지상과 같은 단가 */
  belowPerPy: number;
  demolitionCost: number;
  supervisionCost: number;
  /** 각종 부담금 */
  levyCost: number;
  /** 신탁·사업관리 보수 */
  trustCost: number;
  /** 브릿지론: 토지 매입부터 착공까지 쓰고 본PF로 갚음. 한도 0이면 처음부터 본PF 사용 */
  bridgeLimit: number;
  bridgeRatePct: number;
  bridgeFeePct: number;
  /** 본PF 중순위·후순위. loanLimit은 선순위 한도 */
  mezzLimit: number;
  mezzRatePct: number;
  juniorLimit: number;
  juniorRatePct: number;
  subFeePct: number;
  curve: "even" | "s";
  middleCount: number;
  /** 준공 뒤 잔금(또는 매각대금)이 들어올 때까지 걸리는 개월 */
  closingLag: number;
}

const base: Omit<DevInput, "type"> = {
  siteArea: 3305.785123966942, landPrice: 300e8, landTaxPct: 4.6, zone: "제3종일반주거지역", bcrPct: 50, farPct: 250,
  gfaAbove: 8264.462809917355, gfaBelow: 4958.677685950413, salesArea: 8264.462809917355, salesPricePerPy: 3200e4,
  revenueMode: "presale", stabilizedNoi: 0, exitCapPct: 5, constructionPerPy: 850e4, designCost: 12e8, permitCost: 10e8,
  marketingPct: 3, otherCost: 15e8, contingencyPct: 3, financeMode: "auto", manualFinanceCost: 60e8,
  equity: 120e8, loanLimit: 450e8, loanRatePct: 7, loanFeePct: 2, preMonths: 6, buildMonths: 30, salesStart: 2,
  salesMonths: 10, sellThroughPct: 100, contractPct: 10, middlePct: 60,
  // 아래 항목의 기본값은 예전 버전과 같은 결과가 나오도록 비워 두었습니다.
  landExtraPct: 0, belowPerPy: 0, demolitionCost: 0, supervisionCost: 0, levyCost: 0, trustCost: 0,
  bridgeLimit: 0, bridgeRatePct: 10, bridgeFeePct: 2, mezzLimit: 0, mezzRatePct: 10, juniorLimit: 0, juniorRatePct: 14, subFeePct: 2,
  curve: "even", middleCount: 6, closingLag: 0,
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

/** 예전 버전에서 저장한 프로젝트에 새 항목의 기본값을 채웁니다. */
export const normalizeDev = (d: Partial<DevInput> & { type: DevType }): DevInput => ({ ...DEV_PRESETS[d.type], ...d });

export interface DevMonth {
  month: number;
  revenue: number;
  land: number;
  construction: number;
  soft: number;
  finance: number;
  equityIn: number;
  loanDraw: number;
  /** 브릿지론 차환액을 포함한 상환액 */
  loanRepay: number;
  /** 그중 본PF 등으로 갚은 브릿지론 */
  takeout: number;
  /** 모든 대출 잔액의 합 */
  loanBalance: number;
  bridge: number;
  senior: number;
  mezz: number;
  junior: number;
  shortfall: number;
  cash: number;
}

export interface DevResult {
  revenue: number;
  costs: { land: number; landTax: number; construction: number; design: number; permit: number; marketing: number; other: number; contingency: number; interest: number; fee: number; landExtra: number; demolition: number; supervision: number; levy: number; trust: number };
  /** 대출별 이자 */
  interestBy: { bridge: number; senior: number; mezz: number; junior: number };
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
  /** 모든 대출 합계의 최대 잔액 */
  peakLoan: number;
  peakBridge: number;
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
  set("middleCount", !Number.isInteger(i.middleCount) || i.middleCount < 1 || i.middleCount > 12, "1~12 사이의 정수로 입력하세요.");
  set("closingLag", !Number.isInteger(i.closingLag) || i.closingLag > 36, "0~36 사이의 정수로 입력하세요.");
  set("bridgeLimit", i.bridgeLimit > 0 && i.preMonths === 0, "브릿지론은 착공 전 준비기간이 있을 때만 쓸 수 있습니다.");
  if (i.revenueMode === "exit") set("exitCapPct", i.exitCapPct <= 0, "Cap Rate는 0보다 커야 합니다.");
  if (i.gfaAbove + i.gfaBelow <= 0) set("gfaAbove", true, "연면적은 0보다 커야 합니다.");
  return e;
}

function revenueOf(i: DevInput) {
  return i.revenueMode === "presale"
    ? toPyeong(i.salesArea) * i.salesPricePerPy * (i.sellThroughPct / 100)
    : i.stabilizedNoi / (i.exitCapPct / 100);
}

/** 매출과 지상·지하 공사비처럼 월별 계산 전에 정해지는 금액 */
export function buildCost(i: DevInput) {
  const above = toPyeong(i.gfaAbove) * i.constructionPerPy;
  const below = toPyeong(i.gfaBelow) * (i.belowPerPy || i.constructionPerPy);
  return { above, below, total: above + below };
}
/** 공사 k개월차 집행 비율. S곡선은 누적 3t² − 2t³ */
const progress = (i: DevInput, k: number) => {
  const c = (t: number) => 3 * t * t - 2 * t * t * t;
  return i.curve === "s" ? c(k / i.buildMonths) - c((k - 1) / i.buildMonths) : 1 / i.buildMonths;
};

/**
 * 월별 자금수지 엔진.
 * 순서: 비용(이자 포함) 발생 → 분양수입 → 보유현금 → 자기자본 → 대출 → 부족분(추가 자기자본).
 * 대출은 착공 전 브릿지론, 착공 뒤 본PF를 쓰고 본PF는 후순위 → 중순위 → 선순위로 인출해 반대 순서로 갚습니다.
 * 이자는 전월 말 잔액에 부과하므로 순환참조가 없습니다. 잉여현금은 대출을 우선 상환합니다.
 */
function simulate(i: DevInput) {
  const revenue = revenueOf(i);
  const landTax = (i.landPrice * i.landTaxPct) / 100;
  const landExtra = (i.landPrice * i.landExtraPct) / 100;
  const construction = buildCost(i).total;
  const marketing = (revenue * i.marketingPct) / 100;
  const contingency = ((construction + i.designCost + i.permitCost + i.otherCost + i.demolitionCost + i.supervisionCost) * i.contingencyPct) / 100;
  const auto = i.financeMode === "auto";
  const bridged = i.bridgeLimit > 0 && i.preMonths > 0;
  const pfFee = auto ? (i.loanLimit * i.loanFeePct + (i.mezzLimit + i.juniorLimit) * i.subFeePct) / 100 : 0;
  const bridgeFee = auto && bridged ? (i.bridgeLimit * i.bridgeFeePct) / 100 : 0;
  const start = i.preMonths; // 착공 월
  const end = i.preMonths + i.buildMonths; // 준공 월
  const N = end + i.closingLag; // 잔금·매각대금 입금 월
  const rev = new Array<number>(N + 1).fill(0);
  if (i.revenueMode === "exit") rev[N] = revenue;
  else {
    const s0 = start + i.salesStart;
    for (let k = 0; k < i.salesMonths; k++) {
      const m = s0 + k + 1;
      const unit = revenue / i.salesMonths;
      rev[m] += (unit * i.contractPct) / 100;
      // 중도금: 계약 다음 달부터 준공 직전까지 정한 횟수 이내로 균등 납부
      const slots = Math.max(0, end - m - 1);
      const cnt = Math.min(i.middleCount, slots);
      const mid = (unit * i.middlePct) / 100;
      if (cnt === 0) rev[end] += mid;
      else for (let c = 1; c <= cnt; c++) rev[m + Math.round((c * slots) / cnt)] += mid / cnt;
      rev[N] += (unit * (100 - i.contractPct - i.middlePct)) / 100;
    }
  }
  const mStart = i.revenueMode === "exit" ? start : start + i.salesStart;
  const mLen = i.revenueMode === "exit" ? i.buildMonths : i.salesMonths;
  const months: DevMonth[] = [];
  const bal = { bridge: 0, senior: 0, mezz: 0, junior: 0 };
  const limit = { bridge: i.bridgeLimit, senior: i.loanLimit, mezz: i.mezzLimit, junior: i.juniorLimit };
  const rate = { bridge: i.bridgeRatePct, senior: i.loanRatePct, mezz: i.mezzRatePct, junior: i.juniorRatePct };
  const interestBy = { bridge: 0, senior: 0, mezz: 0, junior: 0 };
  const debt = () => bal.bridge + bal.senior + bal.mezz + bal.junior;
  let cash = 0, eqUsed = 0, interest = 0, peak = 0, peakBridge = 0, short = 0;
  const flows: number[] = [];
  for (let m = 0; m <= N; m++) {
    const land = m === 0 ? i.landPrice + landTax + landExtra : 0;
    const inBuild = m > start && m <= end;
    const cons = inBuild ? construction * progress(i, m - start) : 0;
    let soft = 0;
    const preCost = i.designCost + i.permitCost + i.demolitionCost + i.levyCost;
    if (i.preMonths === 0) soft += m === 0 ? preCost : 0;
    else if (m >= 1 && m <= start) soft += preCost / i.preMonths;
    if (m > mStart && m <= mStart + mLen) soft += marketing / mLen;
    if (inBuild) soft += (i.otherCost + contingency + i.supervisionCost + i.trustCost) / i.buildMonths;
    let int = 0;
    if (auto) for (const k of ["bridge", "senior", "mezz", "junior"] as const) { const x = (bal[k] * rate[k]) / 100 / 12; interestBy[k] += x; int += x; }
    const manual = !auto && m > 0 ? i.manualFinanceCost / N : 0;
    interest += int + manual;
    const finance = int + manual + (m === 0 ? (bridged ? bridgeFee : pfFee) : 0) + (bridged && m === start ? pfFee : 0);
    const net = rev[m] - land - cons - soft - finance;
    // 착공 월에 본PF로 브릿지론을 모두 갚습니다.
    const takeout = bridged && m === start ? bal.bridge : 0;
    bal.bridge -= takeout;
    const early = bridged && m < start;
    let equityIn = 0;
    let draw = 0;
    let repay = takeout;
    let sf = 0;
    cash += net - takeout;
    if (cash < 0) {
      let need = -cash;
      equityIn = Math.min(need, i.equity - eqUsed); need -= equityIn; eqUsed += equityIn;
      for (const k of early ? (["bridge"] as const) : (["junior", "mezz", "senior"] as const)) { const d = Math.min(need, Math.max(0, limit[k] - bal[k])); need -= d; bal[k] += d; draw += d; }
      sf = need; short += sf;
      cash = 0;
    } else for (const k of ["bridge", "senior", "mezz", "junior"] as const) { const x = Math.min(cash, bal[k]); bal[k] -= x; cash -= x; repay += x; }
    if (sf < 1e-3) { short -= sf; sf = 0; }
    peak = Math.max(peak, debt());
    peakBridge = Math.max(peakBridge, bal.bridge);
    flows.push(-(equityIn + sf));
    months.push({ month: m, revenue: rev[m], land, construction: cons, soft, finance, equityIn, loanDraw: draw, loanRepay: repay, takeout, loanBalance: debt(), ...bal, shortfall: sf, cash });
  }
  // 마지막 달에 남은 현금은 자기자본에 배분, 미상환 대출은 자기자본이 부담
  flows[N] += cash - debt();
  const costs = { land: i.landPrice, landTax, landExtra, construction, design: i.designCost, permit: i.permitCost, demolition: i.demolitionCost, supervision: i.supervisionCost, levy: i.levyCost, marketing, trust: i.trustCost, other: i.otherCost, contingency, interest, fee: pfFee + bridgeFee };
  const totalCost = Object.values(costs).reduce((a, b) => a + b, 0);
  return { revenue, costs, interestBy, totalCost, profit: revenue - totalCost, months, flows, eqUsed, short, peak, peakBridge, endLoan: debt() };
}

export const COST_LABEL: Record<keyof DevResult["costs"], string> = {
  land: "토지매입비", landTax: "취득세 등", landExtra: "토지 부대비용", construction: "공사비", design: "설계비", permit: "인허가비", demolition: "철거비", supervision: "감리비", levy: "각종 부담금",
  marketing: "마케팅비", trust: "신탁·관리 보수", other: "기타사업비", contingency: "예비비", interest: "금융이자", fee: "금융수수료",
};
/** 금액이 0인 항목을 뺀 사업비 목록 */
export const costRows = (r: DevResult): [string, number][] => (Object.keys(COST_LABEL) as (keyof typeof COST_LABEL)[]).map((k) => [COST_LABEL[k], r.costs[k]] as [string, number]).filter(([, v]) => v > 0);

export function analyzeDev(raw: DevInput): DevResult {
  const i = normalizeDev(raw);
  const s = simulate(i);
  const mIrr = irr(s.flows).rate;
  const equityTotal = s.eqUsed + s.short;
  const loanDrawn = s.months.reduce((a, m) => a + m.loanDraw - m.takeout, 0);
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
    revenue: s.revenue, costs: s.costs, interestBy: s.interestBy, financeCost: s.costs.interest + s.costs.fee, totalCost: s.totalCost, profit: s.profit,
    marginOnRevenue: s.revenue > 0 ? s.profit / s.revenue : null,
    marginOnCost: s.profit / s.totalCost,
    roe: s.profit / Math.max(equityTotal, 1),
    equityIrr: mIrr == null ? null : Math.pow(1 + mIrr, 12) - 1,
    breakEvenPricePerPy: bePrice, breakEvenSellThrough: beSell == null ? null : beSell / 100, breakEvenExitValue: beExit,
    funding: { equity: s.eqUsed, loan: loanDrawn, receipts: s.totalCost - s.eqUsed - loanDrawn - s.short, shortfall: s.short },
    peakLoan: s.peak, peakBridge: s.peakBridge, endLoan: s.endLoan, months: s.months, totalGfa: i.gfaAbove + i.gfaBelow, footprintMax, actualFarPct, warnings, risks: [],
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
  if (r.endLoan > 1) add("high", "대출 미상환", `사업이 끝날 때 대출 잔액 ${fmtMoney(r.endLoan)}이 남습니다.`);
  const eqRatio = i.equity / r.totalCost;
  if (eqRatio < 0.05) add("high", "자기자본비율 5% 미만", `총사업비 대비 자기자본이 ${fmtPct(eqRatio, 1)}입니다. 신규 PF에 단계적으로 적용될 자기자본비율 기준(비주거 2027년 5%→2030년 20%, 주거 2029년 5%→2032년 20%)을 확인하세요.`);
  else if (eqRatio < 0.2) add("mid", "자기자본비율 20% 미만", `총사업비 대비 자기자본이 ${fmtPct(eqRatio, 1)}입니다. 단계적으로 20%까지 높아질 PF 자기자본비율 기준(비주거 2030년, 주거 2032년 예정)에 미달합니다.`);
  if (r.breakEvenSellThrough != null && r.breakEvenSellThrough > 0.85) add("mid", "높은 손익분기 분양률", `분양률이 ${fmtPct(r.breakEvenSellThrough, 1)} 이상이어야 손실을 피합니다.`);
  if (r.costs.land / r.totalCost > 0.45) add("mid", "토지비 비중", `토지비가 총사업비의 ${fmtPct(r.costs.land / r.totalCost, 0)}입니다. 매입가 협상 여지를 검토하세요.`);
  if (i.bridgeLimit > 0) add("mid", "브릿지론 차환", `착공 때 브릿지론 ${fmtMoney(r.peakBridge)}을 본PF로 갚는 구조입니다. 인허가나 시공사 확정이 늦어 본PF가 미뤄지면 연장 비용이 늘고 만기에 갚지 못할 수 있습니다.`);
  else if (i.loanLimit > 0 && i.preMonths > 0 && r.months.slice(0, i.preMonths).some((m) => m.loanDraw > 0)) add("low", "착공 전 본PF 사용", "착공 전부터 본PF를 쓰는 것으로 계산했습니다. 실제로는 금리가 더 높은 브릿지론이 필요한 경우가 많으니 브릿지론 한도를 넣어 비교하세요.");
  if (i.contingencyPct < 3) add("low", "예비비 부족", "예비비가 3% 미만입니다. 설계변경·물가상승 대응 여력을 확인하세요.");
  if (i.revenueMode === "presale" && i.salesMonths <= 3) add("low", "짧은 분양기간 가정", "초기 분양률이 높다는 전제입니다. 인근 유사 사업의 월별 소진율로 검증하세요.");
  const order = { high: 0, mid: 1, low: 2 };
  return out.sort((a, b) => order[a.level] - order[b.level]);
}

const revKey = (i: DevInput) => (i.revenueMode === "presale" ? "salesPricePerPy" : "stabilizedNoi") as "salesPricePerPy" | "stabilizedNoi";

const scaleBuild = (i: DevInput, k: number): Partial<DevInput> => ({ constructionPerPy: i.constructionPerPy * k, belowPerPy: i.belowPerPy * k });
const addRate = (i: DevInput, d: number): Partial<DevInput> => Object.fromEntries((["loanRatePct", "bridgeRatePct", "mezzRatePct", "juniorRatePct"] as const).map((k) => [k, Math.max(0, i[k] + d)]));

/** 매출단가 × 공사비 변동률 → 사업이익(원) */
export function devSensitivity(raw: DevInput): Grid {
  const i = normalizeDev(raw);
  const cols = [-10, -5, 0, 5, 10];
  const rows = [-10, -5, 0, 5, 10];
  const k = revKey(i);
  return {
    base: [2, 2], rowLabel: "공사비 변동(%)", colLabel: `${i.revenueMode === "presale" ? "분양가" : "매각가"} 변동(%)`, rows, cols,
    values: rows.map((c) => cols.map((p) => simulate({ ...i, ...scaleBuild(i, 1 + c / 100), [k]: i[k] * (1 + p / 100) }).profit)),
  };
}

export function devTornado(raw: DevInput): TornadoRow[] {
  const i = normalizeDev(raw);
  const run = (p: Partial<DevInput>) => simulate({ ...i, ...p }).profit;
  const k = revKey(i);
  const rows: TornadoRow[] = [
    { name: i.revenueMode === "presale" ? "분양가" : "매각가", change: "±10%", low: run({ [k]: i[k] * 0.9 }), high: run({ [k]: i[k] * 1.1 }) },
    { name: "공사비", change: "±10%", low: run(scaleBuild(i, 1.1)), high: run(scaleBuild(i, 0.9)) },
    { name: "토지비", change: "±10%", low: run({ landPrice: i.landPrice * 1.1 }), high: run({ landPrice: i.landPrice * 0.9 }) },
  ];
  if (i.financeMode === "auto") rows.push({ name: "PF 금리", change: "±2%p", low: run(addRate(i, 2)), high: run(addRate(i, -2)) });
  if (i.revenueMode === "presale") rows.push({ name: "분양률", change: "−10%p", low: run({ sellThroughPct: Math.max(0, i.sellThroughPct - 10) }), high: run({ sellThroughPct: Math.min(100, i.sellThroughPct + 10) }) });
  const span = (r: TornadoRow) => Math.abs((r.high ?? 0) - (r.low ?? 0));
  return rows.sort((a, b) => span(b) - span(a));
}

export interface StressSpec { cost: number; price: number; unsold: number; rate: number; permit: number; completion: number }
export const STRESS_DEFAULT: StressSpec = { cost: 10, price: 10, unsold: 20, rate: 2, permit: 6, completion: 6 };
export interface StressRow { name: string; change: string; profit: number; dProfit: number; margin: number | null; shortfall: number; dShortfall: number; peakLoan: number; endLoan: number; equityIrr: number | null }

/** 위험이 생겼을 때의 사업이익과 자금 부족액. 지연은 이자와 자금 투입 시점에만 반영합니다(물가상승·지체상금 제외). */
export function devStress(raw: DevInput, d: StressSpec = STRESS_DEFAULT): StressRow[] {
  const i = normalizeDev(raw), presale = i.revenueMode === "presale", k = revKey(i), n = (v: number) => fmtNum(v);
  const change = (x: StressSpec): Partial<DevInput> => ({
    ...scaleBuild(i, 1 + x.cost / 100), [k]: i[k] * Math.max(0, 1 - x.price / 100), sellThroughPct: Math.max(0, i.sellThroughPct - x.unsold), ...addRate(i, x.rate),
    preMonths: i.preMonths + Math.round(x.permit), buildMonths: i.buildMonths + Math.round(x.completion),
  });
  const zero: StressSpec = { cost: 0, price: 0, unsold: 0, rate: 0, permit: 0, completion: 0 };
  const half = Object.fromEntries(Object.entries(d).map(([a, b]) => [a, b / 2])) as unknown as StressSpec;
  const cases: [string, string, Partial<StressSpec>][] = [
    ["공사비 상승", `+${n(d.cost)}%`, { cost: d.cost }], [presale ? "분양가 하락" : "매각 NOI 하락", `−${n(d.price)}%`, { price: d.price }],
    ...(presale ? [["미분양", `분양률 −${n(d.unsold)}%p`, { unsold: d.unsold }] as [string, string, Partial<StressSpec>]] : []),
    ...(i.financeMode === "auto" ? [["대출금리 상승", `+${n(d.rate)}%p`, { rate: d.rate }] as [string, string, Partial<StressSpec>]] : []),
    ["인허가 지연", `착공 ${n(d.permit)}개월 지연`, { permit: d.permit }], ["준공 지연", `공사 ${n(d.completion)}개월 연장`, { completion: d.completion }], ["동시 발생", "위 변화를 절반씩 모두 적용", half],
  ];
  const base = analyzeDev(i);
  const row = (name: string, chg: string, r: DevResult): StressRow => ({ name, change: chg, profit: r.profit, dProfit: r.profit - base.profit, margin: r.marginOnRevenue, shortfall: r.funding.shortfall, dShortfall: r.funding.shortfall - base.funding.shortfall, peakLoan: r.peakLoan, endLoan: r.endLoan, equityIrr: r.equityIrr });
  return [row("기준", "현재 입력값", base), ...cases.map(([a, b, c]) => row(a, b, analyzeDev({ ...i, ...change({ ...zero, ...c }) })))];
}

/** 용적률·건폐율로 본 건축 가능 규모 */
export function buildable(raw: DevInput) {
  const i = normalizeDev(raw), footprint = (i.siteArea * i.bcrPct) / 100, maxAbove = (i.siteArea * i.farPct) / 100, z = ZONES.find((x) => x.name === i.zone);
  return { footprint, maxAbove, spare: maxAbove - i.gfaAbove, minFloors: footprint > 0 ? Math.ceil(+(i.gfaAbove / footprint).toFixed(6)) : null, legalFar: z?.farMax ?? null, legalBcr: z?.bcr ?? null, efficiency: i.salesArea / (i.gfaAbove + i.gfaBelow), belowShare: i.gfaBelow / (i.gfaAbove + i.gfaBelow) };
}

/** 결과마다 공식, 대입한 값, 결과, 실무적 의미 */
export function devTrace(raw: DevInput, r: DevResult): Trace[] {
  const i = normalizeDev(raw), m = fmtMoney, c = r.costs, py = (v: number) => `${fmtNum(toPyeong(v), 1)}평`, man = (v: number) => `${fmtNum(v / 1e4)}만원`, b = buildCost(i), presale = i.revenueMode === "presale";
  const indirect = c.design + c.permit + c.demolition + c.supervision + c.levy + c.marketing + c.trust + c.other + c.contingency;
  return [
    presale ? { name: "총분양수익", formula: "분양면적 × 분양가 × 분양률", values: `${py(i.salesArea)} × ${man(i.salesPricePerPy)} × ${fmtNum(i.sellThroughPct)}%`, result: m(r.revenue), meaning: "준공까지 팔린 만큼만 수입으로 봅니다. 미분양 물량의 가치는 0으로 둔 보수적인 계산입니다." }
      : { name: "예상 매각가", formula: "안정화 NOI ÷ 매각 Cap Rate", values: `${m(i.stabilizedNoi)} ÷ ${fmtNum(i.exitCapPct)}%`, result: m(r.revenue), meaning: "준공 뒤 임대가 안정된 건물을 한 번에 판다는 가정입니다." },
    { name: "토지비", formula: "매입비 + 취득세 등 + 부대비용", values: `${m(c.land)} + ${m(c.landTax)} + ${m(c.landExtra)}`, result: m(c.land + c.landTax + c.landExtra), meaning: "사업 첫 달에 모두 나갑니다. 그래서 자기자본과 초기 대출 규모를 좌우합니다." },
    { name: "공사비", formula: "지상 연면적 × 지상 단가 + 지하 연면적 × 지하 단가", values: `${py(i.gfaAbove)} × ${man(i.constructionPerPy)} + ${py(i.gfaBelow)} × ${man(i.belowPerPy || i.constructionPerPy)}`, result: m(b.total), meaning: "보통 가장 큰 비용입니다. 지하는 흙막이와 굴착 때문에 지상보다 비싼 경우가 많습니다." },
    { name: "간접비", formula: "설계 + 인허가 + 철거 + 감리 + 부담금 + 마케팅 + 신탁 + 기타 + 예비비", values: [c.design, c.permit, c.demolition, c.supervision, c.levy, c.marketing, c.trust, c.other, c.contingency].filter((v) => v > 0).map(m).join(" + ") || "0원", result: m(indirect), meaning: "빠뜨리기 쉬운 항목입니다. 0원인 항목은 실제로 없는지 확인하세요." },
    { name: "금융비", formula: "매월 (전월 말 잔액 × 금리 ÷ 12)의 합 + 수수료", values: i.financeMode === "manual" ? "직접 입력한 금액" : `${([["브릿지", r.interestBy.bridge], ["선순위", r.interestBy.senior], ["중순위", r.interestBy.mezz], ["후순위", r.interestBy.junior]] as const).filter(([, v]) => v > 0).map(([l, v]) => `${l} ${m(v)}`).join(" + ") || "이자 0원"} + 수수료 ${m(c.fee)}`, result: m(r.financeCost), meaning: "분양대금이 빨리 들어올수록 줄고, 사업이 늦어질수록 늘어납니다." },
    { name: "사업이익", formula: "매출 − 총사업비", values: `${m(r.revenue)} − ${m(r.totalCost)}`, result: m(r.profit), meaning: "세금을 내기 전 이익입니다." },
    { name: "사업수익률", formula: "사업이익 ÷ 매출", values: `${m(r.profit)} ÷ ${m(r.revenue)}`, result: fmtPct(r.marginOnRevenue, 1), meaning: "공사비 상승이나 분양가 하락을 얼마나 버틸 수 있는지 보여줍니다." },
    { name: "자기자본비율", formula: "자기자본 ÷ 총사업비", values: `${m(i.equity)} ÷ ${m(r.totalCost)}`, result: fmtPct(i.equity / r.totalCost, 1), meaning: "PF 심사에서 먼저 보는 비율입니다. 요구 수준은 규제와 금융기관에 따라 다릅니다." },
    { name: "자기자본 IRR", formula: "(1 + 월 IRR)^12 − 1", values: `투입 ${m(r.funding.equity + r.funding.shortfall)}, 회수 ${m(r.funding.equity + r.funding.shortfall + r.profit)}`, result: fmtPct(r.equityIrr, 1), meaning: "돈이 묶인 기간까지 반영한 연 수익률입니다." },
    { name: "최대 대출잔액", formula: "월별 대출 잔액 합계의 최댓값", values: `브릿지 최대 ${m(r.peakBridge)}, 본PF 한도 ${m(i.loanLimit + i.mezzLimit + i.juniorLimit)}`, result: m(r.peakLoan), meaning: "약정한도가 충분한지, 한도를 줄여 수수료를 아낄 수 있는지 봅니다." },
    { name: "최대 자금 부족액", formula: "필요 자금 − 보유현금 − 자기자본 − 대출 한도의 누적액", values: `자기자본 ${m(i.equity)}, 대출 한도 ${m(i.loanLimit + i.mezzLimit + i.juniorLimit)}`, result: m(r.funding.shortfall), meaning: "0보다 크면 그만큼 추가 출자나 한도 증액이 필요합니다." },
    ...(presale ? [
      { name: "손익분기 분양가", formula: "사업이익이 0이 되는 분양가 (다른 가정은 그대로)", values: "분양가를 바꿔 가며 월별 수지를 다시 계산", result: r.breakEvenPricePerPy == null ? "계산 불가" : `${man(r.breakEvenPricePerPy)}/평`, meaning: "이 가격 아래로 팔면 손실입니다." },
      { name: "손익분기 분양률", formula: "사업이익이 0이 되는 분양률", values: "분양률을 바꿔 가며 월별 수지를 다시 계산", result: r.breakEvenSellThrough == null ? "계산 불가 (100% 분양해도 손실)" : fmtPct(r.breakEvenSellThrough, 1), meaning: "이보다 적게 팔리면 손실입니다." },
    ] : [{ name: "손익분기 매각가", formula: "사업이익이 0이 되는 매각가", values: "매각가를 바꿔 가며 월별 수지를 다시 계산", result: r.breakEvenExitValue == null ? "계산 불가" : m(r.breakEvenExitValue), meaning: "이 가격 아래로 팔면 손실입니다." }]),
  ];
}
