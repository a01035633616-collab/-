import type { CreInput } from "./engine/cre";
import type { DevInput } from "./engine/dev";
import type { LandFacts } from "./engine/land";
import type { Lease, RentRoll } from "./engine/rent";

export interface SiteForm {
  address: string; visitDate: string; visitors: string; purpose: string; assetType: string; access: string; surroundings: string;
  building: string; tenants: string; rentSurvey: string; positives: string; negatives: string; opinion: string;
  checks: Record<string, "good" | "fair" | "poor" | "none">;
}
export const SITE_CHECKS = ["대중교통 접근성", "차량 진출입", "가시성", "주변 유동인구", "외관 관리 상태", "로비·공용부", "주차 여건", "공실 상태", "인근 신축·공사", "소음·환경"];
export interface AmAction { name: string; capex: number; noiDelta: number; months: number; note: string }
export interface AmForm { asset: string; situation: string; diagnosis: string; strategy: string; currentNoi: number; capRatePct: number; actions: AmAction[]; plan: string; risks: string }

export type ProjectBody =
  | { type: "cre"; data: CreInput } | { type: "dev"; data: DevInput } | { type: "land"; data: LandFacts }
  | { type: "site"; data: SiteForm } | { type: "am"; data: AmForm } | { type: "rent"; data: RentRoll };
export type ProjectType = ProjectBody["type"];
export type Project = ProjectBody & { id: string; name: string; createdAt: string; updatedAt: string; memo: string; isSample?: boolean; notes?: ReportNotes };
/** 보고서에 직접 써 넣는 글 */
export interface ReportNotes { overview?: string; market?: string; sources?: string }
export const PROJECT_LABEL: Record<ProjectType, string> = {
  cre: "상업용 부동산 투자분석", dev: "개발사업 수지분석", land: "토지 개발 가능성 분석", site: "임장보고서", am: "자산관리 개선 전략", rent: "임대차 현황",
};
export const projectHref = (p: { id: string; type: ProjectType }) =>
  ({ cre: "/invest", dev: "/develop", land: "/land", site: "/portfolio/edit", am: "/portfolio/edit", rent: "/rent" })[p.type] + `?p=${p.id}`;

/** 저장하지 않은 새 프로젝트 화면 주소 */
export const newHref = (t: ProjectType) => (t === "site" || t === "am" ? `/portfolio/edit?type=${t}` : projectHref({ id: "", type: t }).split("?")[0]);

export const emptySite = (): SiteForm => ({ address: "", visitDate: "", visitors: "", purpose: "", assetType: "", access: "", surroundings: "", building: "", tenants: "", rentSurvey: "", positives: "", negatives: "", opinion: "", checks: {} });
export const emptyAm = (): AmForm => ({ asset: "", situation: "", diagnosis: "", strategy: "", currentNoi: 20e8, capRatePct: 5, actions: [{ name: "", capex: 0, noiDelta: 0, months: 0, note: "" }], plan: "", risks: "" });

const shift = (d: string, years: number, days = 0) => { const [y, m, day] = d.split("-").map(Number); return new Date(Date.UTC(y + years, m - 1, day + days)).toISOString().slice(0, 10); };
export const emptyLease = (asOf: string): Lease => { const s = /^\d{4}-\d{2}-\d{2}$/.test(asOf) ? asOf : "2026-01-01"; return { tenant: "", floor: "", area: 330, deposit: 0, rent: 0, mgmt: 0, start: s, end: shift(s, 2, -1) }; };
export const sampleRent = (today: string): RentRoll => ({ asset: "", asOf: today, totalArea: 3300, leases: [
  { tenant: "예시 임차인 A", floor: "3~4층", area: 1320, deposit: 3e8, rent: 3000e4, mgmt: 1200e4, start: shift(today, -2), end: shift(today, 3, -1) },
  { tenant: "예시 임차인 B", floor: "2층", area: 660, deposit: 15e7, rent: 1500e4, mgmt: 600e4, start: shift(today, -1, -200), end: shift(today, 0, 165) },
  { tenant: "예시 임차인 C", floor: "1층", area: 495, deposit: 2e8, rent: 1800e4, mgmt: 450e4, start: shift(today, -1), end: shift(today, 4, -1) },
] });

export function amSummary(f: AmForm) {
  const rows = f.actions.map((a) => {
    const uplift = f.capRatePct > 0 ? a.noiDelta / (f.capRatePct / 100) : NaN;
    return { ...a, uplift, net: uplift - a.capex, payback: a.noiDelta > 0 ? a.capex / a.noiDelta : null };
  });
  const sum = (k: "capex" | "noiDelta" | "uplift" | "net") => rows.reduce((s, r) => s + (Number.isFinite(r[k]) ? r[k] : 0), 0);
  return { rows, capex: sum("capex"), noiDelta: sum("noiDelta"), uplift: sum("uplift"), net: sum("net"), before: f.currentNoi / (f.capRatePct / 100), after: (f.currentNoi + sum("noiDelta")) / (f.capRatePct / 100) };
}
