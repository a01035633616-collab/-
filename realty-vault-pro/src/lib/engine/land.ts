import { findZone } from "./zoning";

export type SourceStatus = "live" | "demo" | "manual";
export type PlanStatus = "confirmed" | "in_review" | "reported" | "unverified";
export const PLAN_STATUS_LABEL: Record<PlanStatus, string> = {
  confirmed: "고시·승인 확정", in_review: "심의·공람 중", reported: "보도·검토 단계", unverified: "미확인",
};
export interface Fact<T> { value: T; status: SourceStatus; source: string; asOf: string }
export interface Plan { name: string; status: PlanStatus; source: string; date: string }
export interface Deal { date: string; area: number; price: number; kind: string }

export interface LandFacts {
  address: string;
  pnu?: string;
  zone?: Fact<string>;
  greenbelt?: Fact<boolean>;
  /** 조례 등으로 확인한 실제 한도(%) */
  bcr?: Fact<number>;
  far?: Fact<number>;
  /** 최근접 역 도보거리(m) */
  stationDistance?: Fact<number>;
  /** 접한 도로 폭(m) */
  roadWidth?: Fact<number>;
  plans?: Fact<Plan[]>;
  buildingAge?: Fact<number>;
  landUse?: Fact<string>;
  /** 원/㎡ */
  officialPrice?: Fact<number>;
  /** 인근 실거래 (원/㎡, 토지면적 기준) */
  deals?: Fact<Deal[]>;
  /** 문화재·군사·상수원·생태 등 규제 */
  regulations?: Fact<string[]>;
}

export interface LandFactor { key: string; label: string; weight: number; score: number | null; reason: string; fact?: Fact<unknown> }
export interface LandResult {
  score: number | null;
  /** 확인되지 않은 항목이 최악/최선일 때의 점수 범위 */
  range: [number, number];
  completeness: number;
  grade: string;
  capped: string | null;
  factors: LandFactor[];
  positives: string[];
  negatives: string[];
  uncertainties: string[];
  risks: string[];
}

const step = (v: number, table: [number, number][], fallback: number) => table.find(([lim]) => v <= lim)?.[1] ?? fallback;
const PLAN_SCORE: Record<PlanStatus, number> = { confirmed: 100, in_review: 60, reported: 0, unverified: 0 };

/**
 * 개발 잠재력 점수(0~100). 입지·규제 여건을 정해진 가중치로 합산한 상대 지표이며 개발 확률이 아닙니다.
 * 확인되지 않은 항목은 점수에서 제외하고, 가능한 점수 범위를 따로 표시합니다.
 */
export function scoreLand(f: LandFacts): LandResult {
  const factors: LandFactor[] = [];
  const add = (key: string, label: string, weight: number, fact: Fact<unknown> | undefined, score: number | null, reason: string) =>
    factors.push({ key, label, weight, score: fact ? score : null, reason: fact ? reason : "확인된 자료 없음", fact });

  const zone = findZone(f.zone?.value);
  const zs = zone ? step(zone.farMax, [[80, 10], [100, zone.name === "계획관리지역" ? 40 : 20], [150, 35], [200, 50], [250, 60], [300, 70], [400, 75], [500, 85]], 95) : null;
  add("zone", "용도지역", 25, zone ? f.zone : undefined, zs, zone ? `${zone.name}: 시행령상 건폐율 ${zone.bcr}% · 용적률 상한 ${zone.farMax}%` : "");
  add("station", "역세권·대중교통", 20, f.stationDistance, f.stationDistance ? step(f.stationDistance.value, [[250, 100], [350, 90], [500, 80], [800, 55], [1200, 30]], 10) : null,
    f.stationDistance ? `최근접 역까지 ${f.stationDistance.value.toLocaleString()}m (${f.stationDistance.value <= 500 ? "500m 이내 역세권" : "500m 초과"})` : "");
  add("road", "도로 접도", 10, f.roadWidth, f.roadWidth ? (f.roadWidth.value < 4 ? 10 : step(f.roadWidth.value, [[5.99, 35], [7.99, 55], [11.99, 70], [19.99, 85]], 100)) : null,
    f.roadWidth ? `접도 폭 ${f.roadWidth.value}m${f.roadWidth.value < 4 ? " — 건축법상 도로 폭 4m 기준 미달 가능" : ""}` : "");
  const plans = f.plans?.value ?? [];
  const best = plans.length ? Math.max(...plans.map((p) => PLAN_SCORE[p.status])) : 0;
  const conf = plans.filter((p) => p.status === "confirmed").length;
  add("plans", "주변 개발·도시계획", 15, f.plans, best === 0 ? 30 : 30 + best * 0.6, plans.length ? `등록된 계획 ${plans.length}건 중 확정 ${conf}건 (보도·미확인 계획은 점수에 반영하지 않음)` : "확인된 주변 계획 없음");
  add("age", "건축물 노후도", 10, f.buildingAge, f.buildingAge ? (f.buildingAge.value <= 0 ? 80 : f.buildingAge.value >= 30 ? 100 : f.buildingAge.value >= 20 ? 75 : f.buildingAge.value >= 10 ? 40 : 15) : null,
    f.buildingAge ? (f.buildingAge.value <= 0 ? "나대지 또는 건축물 없음" : `기존 건축물 경과연수 ${f.buildingAge.value}년`) : "");
  const op = f.officialPrice?.value;
  const deals = f.deals?.value ?? [];
  const sorted = deals.map((d) => d.price).sort((a, b) => a - b);
  const mid = sorted.length ? (sorted.length % 2 ? sorted[(sorted.length - 1) / 2] : (sorted[sorted.length / 2 - 1] + sorted[sorted.length / 2]) / 2) : null;
  add("price", "시장 거래 활성도", 10, deals.length ? f.deals : undefined, deals.length ? step(deals.length, [[2, 35], [5, 60], [10, 80]], 100) : null,
    deals.length ? `최근 실거래 ${deals.length}건, 중위단가 ${Math.round(mid! / 1e4).toLocaleString()}만원/㎡${op ? ` (공시지가의 ${(mid! / op).toFixed(1)}배)` : ""}` : "");
  const regs = f.regulations?.value ?? [];
  add("regs", "환경·개발 규제", 10, f.regulations, Math.max(0, 100 - regs.length * 40), regs.length ? `저촉 가능 규제: ${regs.join(", ")}` : "등록된 저촉 규제 없음");

  const total = factors.reduce((a, x) => a + x.weight, 0);
  const known = factors.filter((x) => x.score != null);
  const kw = known.reduce((a, x) => a + x.weight, 0);
  const sum = known.reduce((a, x) => a + x.weight * x.score!, 0);
  let score = kw / total >= 0.4 ? sum / kw : null;
  let range: [number, number] = [sum / total, (sum + (total - kw) * 100) / total];
  let capped: string | null = null;
  if (f.greenbelt?.value) {
    capped = "개발제한구역에 해당해 점수 상한 20점을 적용했습니다. 원칙적으로 건축·형질변경이 제한됩니다.";
    if (score != null) score = Math.min(20, score);
    range = [Math.min(20, range[0]), Math.min(20, range[1])];
  }
  const uncertainties = factors.filter((x) => x.score == null).map((x) => `${x.label}: 확인된 자료가 없어 점수에서 제외했습니다.`);
  if (!f.greenbelt) uncertainties.unshift("개발제한구역 여부가 확인되지 않았습니다. 해당할 경우 점수가 20점 이하로 제한됩니다.");
  plans.filter((p) => p.status !== "confirmed").forEach((p) => uncertainties.push(`${p.name}: ${PLAN_STATUS_LABEL[p.status]} 정보이며 확정된 계획이 아닙니다.`));
  if (zone && !f.far) uncertainties.push("시·군 도시계획조례와 지구단위계획상 용적률을 확인하지 않아 시행령 상한만 참고했습니다.");

  const risks: string[] = [];
  if (f.greenbelt?.value) risks.push("개발제한구역 해제 여부와 시점을 예측할 수 없습니다.");
  if (f.roadWidth && f.roadWidth.value < 4) risks.push("접도 요건 미달 시 건축허가가 제한될 수 있어 도로 확보 방안이 필요합니다.");
  if (regs.length) risks.push(`${regs.join(", ")} 관련 인허가 협의로 일정이 지연될 수 있습니다.`);
  if (f.buildingAge && f.buildingAge.value > 0) risks.push("기존 건축물의 임차인 명도와 철거(석면 조사 포함) 비용·기간을 확인해야 합니다.");
  if (zone && ["녹지", "관리", "농림", "자연환경보전"].includes(zone.group)) risks.push("개발행위허가, 농지·산지전용, 기반시설 확보 조건을 확인해야 합니다.");
  risks.push("토지이용계획확인서와 관할 지자체 사전 협의로 최종 확인해야 합니다.");

  return {
    score: score == null ? null : Math.round(score * 10) / 10,
    range: [Math.round(range[0]), Math.round(range[1])],
    completeness: kw / total,
    grade: score == null ? "판단 보류" : score >= 80 ? "매우 높음" : score >= 65 ? "높음" : score >= 50 ? "보통" : score >= 35 ? "낮음" : "매우 낮음",
    capped, factors,
    positives: known.filter((x) => x.score! >= 65).map((x) => `${x.label} — ${x.reason}`),
    negatives: [...(capped ? [capped] : []), ...known.filter((x) => x.score! < 45).map((x) => `${x.label} — ${x.reason}`)],
    uncertainties, risks,
  };
}
