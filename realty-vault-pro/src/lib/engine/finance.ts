/** 재무 기본 함수. 모든 비율 인자는 소수(0.05 = 5%)입니다. */

/** NPV: flows[0]은 현재(t=0) 시점이며 할인하지 않습니다. (Excel NPV와 다름) */
export function npv(rate: number, flows: number[]): number {
  if (!(rate > -1)) return NaN;
  let acc = 0;
  let df = 1;
  for (const f of flows) {
    acc += f * df;
    df /= 1 + rate;
  }
  return acc;
}

export interface IrrResult {
  /** 해가 없으면 null */
  rate: number | null;
  /** 해가 둘 이상이거나 없을 때의 설명 */
  note?: string;
}

/**
 * IRR: 구간 탐색으로 부호가 바뀌는 지점을 모두 찾은 뒤 이분법으로 확정합니다.
 * 해가 여러 개면 0에 가장 가까운 값을 돌려주고 note로 알립니다.
 */
export function irr(flows: number[]): IrrResult {
  if (flows.length < 2 || flows.some((f) => !Number.isFinite(f))) return { rate: null, note: "현금흐름이 유효하지 않습니다." };
  const scale = Math.max(...flows.map(Math.abs));
  if (scale === 0 || !flows.some((f) => f > 0) || !flows.some((f) => f < 0))
    return { rate: null, note: "투자(−)와 회수(+) 현금흐름이 모두 있어야 IRR을 계산할 수 있습니다." };
  const cf = flows.map((f) => f / scale);
  const grid: number[] = [];
  for (let r = -0.99; r < 1; r += 0.01) grid.push(r);
  for (let r = 1; r <= 100; r *= 1.1) grid.push(r);
  const roots: number[] = [];
  let prev = npv(grid[0], cf);
  if (prev === 0) roots.push(grid[0]);
  for (let i = 1; i < grid.length; i++) {
    const cur = npv(grid[i], cf);
    if (cur === 0) roots.push(grid[i]);
    else if (prev !== 0 && prev * cur < 0) {
      let lo = grid[i - 1];
      let hi = grid[i];
      let flo = prev;
      for (let k = 0; k < 200 && hi - lo > 1e-13; k++) {
        const mid = (lo + hi) / 2;
        const fm = npv(mid, cf);
        if (fm === 0) { lo = hi = mid; break; }
        if (flo * fm < 0) hi = mid;
        else { lo = mid; flo = fm; }
      }
      roots.push((lo + hi) / 2);
    }
    prev = cur;
  }
  if (!roots.length) return { rate: null, note: "−99% ~ 10,000% 범위에서 IRR 해가 없습니다." };
  roots.sort((a, b) => Math.abs(a) - Math.abs(b));
  return roots.length > 1
    ? { rate: roots[0], note: `현금흐름의 부호가 여러 번 바뀌어 IRR 해가 ${roots.length}개입니다. NPV를 함께 보고 판단하세요.` }
    : { rate: roots[0] };
}

/** 원리금균등 상환액(기간당). 금리 0% 처리 포함. */
export function pmt(ratePerPeriod: number, periods: number, principal: number): number {
  if (periods <= 0) return NaN;
  if (ratePerPeriod === 0) return principal / periods;
  return (principal * ratePerPeriod) / (1 - Math.pow(1 + ratePerPeriod, -periods));
}

export type RepaymentType = "bullet" | "partial" | "annuity" | "linear";
export const REPAYMENT_LABEL: Record<RepaymentType, string> = {
  bullet: "만기일시상환",
  partial: "일부상환 후 만기상환",
  annuity: "원리금균등분할상환",
  linear: "원금균등분할상환",
};

export interface LoanYear {
  year: number;
  opening: number;
  interest: number;
  principal: number;
  payment: number;
  closing: number;
}

/**
 * 월 단위로 상환표를 계산해 연 단위로 집계합니다.
 * @param amortYears 거치기간을 제외한 분할상환 기간(년)
 * @param annualAmortPct 일부상환에서 최초 원금 대비 연간 상환율(%)
 * @param termMonths 만기(개월). 0이면 보유기간과 같습니다. 만기 뒤에는 남은 잔액을 refiRate로 재대출한다고 봅니다.
 */
export function loanSchedule(p: {
  principal: number; annualRate: number; type: RepaymentType; years: number; amortYears: number; graceYears: number; annualAmortPct?: number; termMonths?: number; refiRate?: number;
}): LoanYear[] {
  let r = p.annualRate / 12;
  const term = p.termMonths ?? 0;
  const grace = Math.round(p.graceYears * 12);
  const n = Math.round(p.amortYears * 12);
  let level = p.type === "annuity" ? pmt(r, n, p.principal) : 0;
  let bal = p.principal;
  const out: LoanYear[] = [];
  for (let y = 1; y <= p.years; y++) {
    const opening = bal;
    let interest = 0;
    let principal = 0;
    for (let m = 1; m <= 12; m++) {
      const idx = (y - 1) * 12 + m;
      if (term > 0 && idx === term + 1) {
        r = (p.refiRate ?? p.annualRate) / 12;
        const rest = n - Math.max(0, term - grace);
        if (p.type === "annuity") level = rest > 0 ? pmt(r, rest, bal) : 0;
      }
      const int = bal * r;
      let prin = 0;
      if (p.type !== "bullet" && idx > grace && bal > 0) {
        if (p.type === "partial") prin = (p.principal * (p.annualAmortPct ?? 0)) / 1200;
        else prin = idx >= grace + n ? bal : p.type === "annuity" ? level - int : p.principal / n;
        prin = Math.min(prin, bal);
      }
      interest += int;
      principal += prin;
      bal -= prin;
      if (bal < 1e-6) bal = 0;
    }
    out.push({ year: y, opening, interest, principal, payment: interest + principal, closing: bal });
  }
  return out;
}

/** 단조 함수의 근을 이분법으로 찾습니다. 부호가 바뀌지 않으면 null. */
export function solve(fn: (x: number) => number, lo: number, hi: number): number | null {
  let flo = fn(lo);
  const fhi = fn(hi);
  if (!Number.isFinite(flo) || !Number.isFinite(fhi) || flo * fhi > 0) return null;
  for (let i = 0; i < 100; i++) {
    const mid = (lo + hi) / 2;
    const fm = fn(mid);
    if (fm === 0) return mid;
    if (flo * fm < 0) hi = mid;
    else { lo = mid; flo = fm; }
  }
  return (lo + hi) / 2;
}
