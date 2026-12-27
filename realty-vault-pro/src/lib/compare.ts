import { analyzeCre, CRE_DEFAULT, validateCre } from "./engine/cre";
import { analyzeDev, DEV_PRESETS, DEV_TYPE_LABEL, validateDev } from "./engine/dev";
import type { Project } from "./projects";
import { fmtMoney, fmtPct, fmtX } from "./units";

type Cell = { v?: number | null; text: string };
/** better: 큰 값이 유리하면 1, 작은 값이 유리하면 -1, 우열이 없으면 0 */
type Row = [label: string, better: 1 | -1 | 0, Cell];
const c = (v: number | null | undefined, f: (v: number | null | undefined) => string): Cell => ({ v, text: f(v) });
const pct1 = (v: number | null | undefined) => fmtPct(v, 1);

function rowsOf(p: Project): Row[] {
  if (p.type === "cre") {
    const i = { ...CRE_DEFAULT, ...p.data };
    if (Object.keys(validateCre(i)).length) return [];
    const r = analyzeCre(i);
    return [["매입가격", 0, c(i.purchasePrice, fmtMoney)], ["투입 자기자본", 0, c(r.equity, fmtMoney)], ["1년차 NOI", 0, c(r.years[0].noi, fmtMoney)], ["매입 Cap Rate", 1, c(r.goingInCap, fmtPct)], ["자기자본 IRR", 1, c(r.leveredIrr, fmtPct)], ["무차입 IRR", 1, c(r.unleveredIrr, fmtPct)], ["Equity Multiple", 1, c(r.equityMultiple, fmtX)], ["자기자본 NPV", 1, c(r.equityNpv, fmtMoney)], ["평균 CoC", 1, c(r.avgCoc, fmtPct)], ["LTV", -1, c(r.ltv, pct1)], ["DSCR (1년차)", 1, c(r.dscr, fmtX)], ["손익분기 점유율", -1, c(r.breakEven.occupancy, pct1)], ["보유기간", 0, { text: `${i.holdYears}년` }], ["매각 Cap Rate", 0, { text: `${i.exitCapPct}%` }]];
  }
  if (p.type === "dev") {
    const i = { ...DEV_PRESETS[p.data.type], ...p.data };
    if (Object.keys(validateDev(i)).length) return [];
    const r = analyzeDev(i);
    return [["개발 유형", 0, { text: DEV_TYPE_LABEL[i.type] }], ["수입", 0, c(r.revenue, fmtMoney)], ["총사업비", 0, c(r.totalCost, fmtMoney)], ["사업이익(세전)", 1, c(r.profit, fmtMoney)], ["매출 대비 이익률", 1, c(r.marginOnRevenue, pct1)], ["사업비 대비 이익률", 1, c(r.marginOnCost, pct1)], ["자기자본 IRR", 1, c(r.equityIrr, pct1)], ["PF 최대 잔액", -1, c(r.peakLoan, fmtMoney)], ["부족자금", -1, c(r.funding.shortfall, fmtMoney)], ["사업기간", 0, { text: `${i.preMonths + i.buildMonths}개월` }]];
  }
  return [];
}
export function compareProjects(ps: Project[]) {
  const cols = ps.map(rowsOf);
  const base = cols.find((x) => x.length) ?? [];
  return base.map(([label, better], k) => {
    const cells = cols.map((x) => x[k]?.[2] ?? { text: "입력 오류" });
    const nums = cells.map((x) => x.v).filter((v): v is number => typeof v === "number" && Number.isFinite(v));
    const top = better && nums.length > 1 && Math.max(...nums) !== Math.min(...nums) ? (better > 0 ? Math.max(...nums) : Math.min(...nums)) : null;
    return { label, cells: cells.map((x) => ({ text: x.text, best: top !== null && x.v === top })) };
  });
}
