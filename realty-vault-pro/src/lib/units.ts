/** 1평 = 400/121 ㎡ (≈ 3.305785㎡) */
export const SQM_PER_PYEONG = 400 / 121;
export const toPyeong = (sqm: number) => sqm / SQM_PER_PYEONG;
export const toSqm = (py: number) => py * SQM_PER_PYEONG;

export type MoneyUnit = "원" | "만원" | "억원";
export const MONEY_FACTOR: Record<MoneyUnit, number> = { 원: 1, 만원: 1e4, 억원: 1e8 };
export type AreaUnit = "평" | "㎡";

const nf = (v: number, d: number) => (Object.is(v, -0) ? 0 : v).toLocaleString("ko-KR", { maximumFractionDigits: d });

export function fmtNum(v: number | null | undefined, digits = 2): string {
  return v == null || !Number.isFinite(v) ? "—" : nf(v, digits);
}
/** 원 단위 값을 크기에 맞게 억원/만원/원으로 표시 */
export function fmtMoney(won: number | null | undefined): string {
  if (won == null || !Number.isFinite(won)) return "—";
  const a = Math.abs(won);
  if (a >= 1e8) return `${nf(won / 1e8, a >= 1e11 ? 0 : a >= 1e10 ? 1 : 2)}억원`;
  if (a >= 1e4) return `${nf(won / 1e4, 0)}만원`;
  return `${nf(won, 0)}원`;
}
/** 표에서 쓰는 억원 고정 표기 */
export function fmtEok(won: number | null | undefined, digits = 1): string {
  if (won == null || !Number.isFinite(won)) return "—";
  const v = won / 1e8;
  const r = Math.abs(v) < 0.5 * Math.pow(10, -digits) ? 0 : v;
  return r.toLocaleString("ko-KR", { minimumFractionDigits: digits, maximumFractionDigits: digits });
}
/** 소수 비율(0.05)을 5.00%로 표시 */
export function fmtPct(v: number | null | undefined, digits = 2): string {
  return v == null || !Number.isFinite(v) ? "—" : `${(v * 100).toLocaleString("ko-KR", { minimumFractionDigits: digits, maximumFractionDigits: digits })}%`;
}
export function fmtX(v: number | null | undefined, digits = 2): string {
  return v == null || !Number.isFinite(v) ? "—" : `${v.toFixed(digits)}배`;
}
export function fmtArea(sqm: number | null | undefined, unit: AreaUnit): string {
  if (sqm == null || !Number.isFinite(sqm)) return "—";
  return unit === "평" ? `${nf(toPyeong(sqm), 1)}평` : `${nf(sqm, 1)}㎡`;
}
/** 사용자 입력 문자열 → 숫자. 비었거나 숫자가 아니면 NaN */
export function parseNum(s: string): number {
  const t = s.replace(/[,\s]/g, "");
  return /^-?(\d+\.?\d*|\.\d+)$/.test(t) ? Number(t) : NaN;
}
