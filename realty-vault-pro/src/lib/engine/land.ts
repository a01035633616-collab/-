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
  shape?: Fact<string>; terrain?: Fact<string>; neighbor?: Fact<string>; adjacent?: Fact<string>;
  studies?: Fact<string>; infra?: Fact<string>; cases?: Fact<string>; feasibility?: Fact<string>;
}

export type LandGroup = "physical" | "admin" | "limit";
export const LAND_GROUPS: Record<LandGroup, { label: string; note: string }> = {
  physical: { label: "물리적 입지와 개발 잠재력", note: "현장과 지도에서 확인하는 조건입니다." },
  admin: { label: "행정적 추진 신호", note: "고시, 용역, 예산처럼 행정기관이 남긴 기록입니다. 점수가 높아도 추진이 확정된 것은 아닙니다." },
  limit: { label: "규제·사업성 여건", note: "점수가 높을수록 규제와 사업성 위험이 작다는 뜻입니다." },
};
/** 배점과 근거. 통계로 추정한 값이 아니라 실무 검토에서 결과를 크게 좌우하는 순서로 정한 이 앱의 기준입니다. */
export const LAND_CRITERIA: { key: string; label: string; group: LandGroup; weight: number; why: string }[] = [
  { key: "station", label: "역세권·대중교통", group: "physical", weight: 12, why: "수요와 임대료를 좌우하고, 역세권 고밀 개발 제도도 역까지의 거리를 기준으로 삼습니다." },
  { key: "road", label: "도로 접도", group: "physical", weight: 8, why: "도로 폭이 건축허가와 대형 건물 진출입을 결정합니다." },
  { key: "shape", label: "토지 형상", group: "physical", weight: 5, why: "비정형이면 건물 배치와 주차 효율이 떨어집니다." },
  { key: "terrain", label: "지형·경사", group: "physical", weight: 5, why: "경사가 크면 토목비가 늘고 허가가 어려워집니다." },
  { key: "neighbor", label: "주변 토지 이용", group: "physical", weight: 5, why: "계획 용도와 주변 용도가 맞아야 수요와 민원에서 유리합니다." },
  { key: "adjacent", label: "인접 주거지역·개발사업", group: "physical", weight: 5, why: "이미 진행 중인 사업은 배후 수요와 기반시설을 함께 끌어옵니다." },
  { key: "age", label: "건축물 노후도", group: "physical", weight: 5, why: "낡은 건물일수록 새로 지을 이유가 커집니다." },
  { key: "plans", label: "지자체 도시계획", group: "admin", weight: 8, why: "고시된 계획이 행정 신호 가운데 가장 확실합니다." },
  { key: "studies", label: "용역·예산", group: "admin", weight: 4, why: "용역 발주와 예산 편성은 검토가 실제로 진행된다는 기록입니다." },
  { key: "infra", label: "기반시설 확충", group: "admin", weight: 5, why: "도로·철도 확충은 접근성과 개발 용량을 바꿉니다." },
  { key: "cases", label: "과거 유사 사례", group: "admin", weight: 3, why: "같은 지자체의 허가 사례가 참고가 되지만, 조건이 다르면 그대로 적용되지 않습니다." },
  { key: "zone", label: "용도지역", group: "limit", weight: 15, why: "지을 수 있는 용도와 규모를 정하는 첫 조건이라 배점이 가장 큽니다." },
  { key: "regs", label: "환경·개발 규제", group: "limit", weight: 10, why: "문화재·군사·상수원 규제는 사업을 막거나 크게 늦춥니다." },
  { key: "feasibility", label: "예상 사업성", group: "limit", weight: 5, why: "인허가가 가능해도 이익이 나지 않으면 추진되지 않습니다." },
  { key: "deals", label: "거래 활성도", group: "limit", weight: 5, why: "거래가 있어야 시세를 확인하고 매입·매각할 수 있습니다." },
];
/** 직접 골라 입력하는 항목. sourced는 출처를 적어야 점수에 넣는 행정 신호입니다. */
export type ChoiceKey = "shape" | "terrain" | "neighbor" | "adjacent" | "studies" | "infra" | "cases" | "feasibility";
export const LAND_CHOICES: Record<ChoiceKey, { sourced?: boolean; hint?: string; options: Record<string, [label: string, score: number]> }> = {
  shape: { options: { good: ["정형(네모반듯함)", 100], fair: ["약간 비정형", 60], poor: ["심한 비정형·맹지 형태", 20] } },
  terrain: { options: { flat: ["평지", 100], gentle: ["완경사", 60], steep: ["급경사·고저차 큼", 15] } },
  neighbor: { options: { fit: ["계획 용도와 잘 맞음", 90], mixed: ["여러 용도가 섞임", 55], conflict: ["기피시설·용도 충돌", 15] } },
  adjacent: { options: { active: ["인접지에서 공사·입주 중", 90], some: ["주거지역이 인접", 60], none: ["확인 결과 없음", 30] } },
  studies: { sourced: true, options: { budget: ["예산에 반영됨", 90], study: ["용역 발주·진행", 60], none: ["확인 결과 없음", 30] } },
  infra: { sourced: true, options: { funded: ["착공 또는 예산 확보", 95], planned: ["법정계획에 반영", 60], none: ["확인 결과 없음", 30] } },
  cases: { sourced: true, options: { similar: ["같은 조건의 허가 사례 있음", 85], partial: ["조건이 일부 다른 사례 있음", 50], none: ["확인 결과 없음", 30] } },
  feasibility: { hint: "개발 수지분석에서 계산한 사업수익률로 판단하세요.", options: { profit: ["사업수익률 10% 이상", 90], thin: ["0~10%", 45], loss: ["손실", 5] } },
};
export const USER_SOURCE = "사용자 직접 입력";

export interface LandFactor { key: string; label: string; group: LandGroup; weight: number; score: number | null; reason: string; fact?: Fact<unknown> }
export interface LandResult {
  score: number | null;
  /** 확인되지 않은 항목이 최악/최선일 때의 점수 범위 */
  range: [number, number];
  completeness: number;
  grade: string;
  capped: string | null;
  factors: LandFactor[];
  groups: { id: LandGroup; label: string; score: number | null; completeness: number; weight: number }[];
  positives: string[];
  negatives: string[];
  uncertainties: string[];
  risks: string[];
}

const step = (v: number, table: [number, number][], fallback: number) => table.find(([lim]) => v <= lim)?.[1] ?? fallback;
const PLAN_SCORE: Record<PlanStatus, number> = { confirmed: 100, in_review: 60, reported: 0, unverified: 0 };

/**
 * 개발 잠재력 점수(0~100). 입지·행정·규제 여건을 정해진 가중치로 합산한 상대 지표이며 개발 확률이 아닙니다.
 * 확인되지 않은 항목은 점수에서 제외하고, 가능한 점수 범위를 따로 표시합니다.
 */
export function scoreLand(f: LandFacts): LandResult {
  const factors: LandFactor[] = [];
  const add = (key: string, fact: Fact<unknown> | undefined, score: number | null, reason: string) => {
    const c = LAND_CRITERIA.find((x) => x.key === key)!;
    factors.push({ key, label: c.label, group: c.group, weight: c.weight, score: fact ? score : null, reason: fact ? reason : "확인된 자료 없음", fact });
  };

  const zone = findZone(f.zone?.value);
  const zs = zone ? step(zone.farMax, [[80, 10], [100, zone.name === "계획관리지역" ? 40 : 20], [150, 35], [200, 50], [250, 60], [300, 70], [400, 75], [500, 85]], 95) : null;
  add("zone", zone ? f.zone : undefined, zs, zone ? `${zone.name}: 시행령상 건폐율 ${zone.bcr}% · 용적률 상한 ${zone.farMax}%` : "");
  add("station", f.stationDistance, f.stationDistance ? step(f.stationDistance.value, [[250, 100], [350, 90], [500, 80], [800, 55], [1200, 30]], 10) : null,
    f.stationDistance ? `최근접 역까지 ${f.stationDistance.value.toLocaleString()}m (${f.stationDistance.value <= 500 ? "500m 이내 역세권" : "500m 초과"})` : "");
  add("road", f.roadWidth, f.roadWidth ? (f.roadWidth.value < 4 ? 10 : step(f.roadWidth.value, [[5.99, 35], [7.99, 55], [11.99, 70], [19.99, 85]], 100)) : null,
    f.roadWidth ? `접도 폭 ${f.roadWidth.value}m${f.roadWidth.value < 4 ? " — 건축법상 도로 폭 4m 기준 미달 가능" : ""}` : "");
  const plans = f.plans?.value ?? [];
  const official = plans.filter((p) => PLAN_SCORE[p.status] > 0);
  const best = official.length ? Math.max(...official.map((p) => PLAN_SCORE[p.status])) : 0;
  const conf = plans.filter((p) => p.status === "confirmed").length;
  // 보도·미확인 정보만 있으면 올리지도 내리지도 않고 평가에서 뺍니다.
  add("plans", f.plans, plans.length && !official.length ? null : 30 + best * 0.6,
    !plans.length ? "확인한 결과 해당 계획 없음" : official.length ? `등록된 계획 ${plans.length}건 중 확정 ${conf}건 (보도·미확인 계획은 점수에 반영하지 않음)` : `공식 발표가 없는 정보 ${plans.length}건뿐이라 평가에서 제외`);
  for (const k of Object.keys(LAND_CHOICES) as ChoiceKey[]) {
    const c = LAND_CHOICES[k], fact = f[k], opt = fact && c.options[fact.value];
    const bare = !!c.sourced && fact?.status === "manual" && (!fact.source.trim() || fact.source === USER_SOURCE);
    add(k, opt ? fact : undefined, opt && !bare ? opt[1] : null, !opt ? "" : bare ? `${opt[0]} — 출처가 없어 점수에서 제외` : opt[0]);
  }
  add("age", f.buildingAge, f.buildingAge ? (f.buildingAge.value <= 0 ? 80 : f.buildingAge.value >= 30 ? 100 : f.buildingAge.value >= 20 ? 75 : f.buildingAge.value >= 10 ? 40 : 15) : null,
    f.buildingAge ? (f.buildingAge.value <= 0 ? "나대지 또는 건축물 없음" : `기존 건축물 경과연수 ${f.buildingAge.value}년`) : "");
  const op = f.officialPrice?.value;
  const deals = f.deals?.value ?? [];
  const sorted = deals.map((d) => d.price).sort((a, b) => a - b);
  const mid = sorted.length ? (sorted.length % 2 ? sorted[(sorted.length - 1) / 2] : (sorted[sorted.length / 2 - 1] + sorted[sorted.length / 2]) / 2) : null;
  add("deals", deals.length ? f.deals : undefined, deals.length ? step(deals.length, [[2, 35], [5, 60], [10, 80]], 100) : null,
    deals.length ? `최근 실거래 ${deals.length}건, 중위단가 ${Math.round(mid! / 1e4).toLocaleString()}만원/㎡${op ? ` (공시지가의 ${(mid! / op).toFixed(1)}배)` : ""}` : "");
  const regs = f.regulations?.value ?? [];
  add("regs", f.regulations, Math.max(0, 100 - regs.length * 40), regs.length ? `저촉 가능 규제: ${regs.join(", ")}` : "등록된 저촉 규제 없음");

  const order = LAND_CRITERIA.map((c) => c.key);
  factors.sort((a, b) => order.indexOf(a.key) - order.indexOf(b.key));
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
  const groups = (Object.keys(LAND_GROUPS) as LandGroup[]).map((id) => {
    const all = factors.filter((x) => x.group === id), ok = all.filter((x) => x.score != null), w = all.reduce((a, x) => a + x.weight, 0), k = ok.reduce((a, x) => a + x.weight, 0);
    return { id, label: LAND_GROUPS[id].label, weight: w, completeness: k / w, score: k / w >= 0.4 ? Math.round(ok.reduce((a, x) => a + x.weight * x.score!, 0) / k) : null };
  });
  const uncertainties = factors.filter((x) => x.score == null).map((x) => (x.fact ? `${x.label}: ${x.reason}` : `${x.label}: 확인된 자료가 없어 점수에서 제외했습니다.`));
  if (!f.greenbelt) uncertainties.unshift("개발제한구역 여부가 확인되지 않았습니다. 해당할 경우 점수가 20점 이하로 제한됩니다.");
  plans.filter((p) => p.status !== "confirmed").forEach((p) => uncertainties.push(PLAN_SCORE[p.status] ? `${p.name}: ${PLAN_STATUS_LABEL[p.status]} 정보이며 확정된 계획이 아닙니다.` : `[추론] ${p.name}: 공식 발표를 확인하지 못한 ${PLAN_STATUS_LABEL[p.status]} 정보입니다.`));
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
    capped, factors, groups,
    positives: known.filter((x) => x.score! >= 65).map((x) => `${x.label} — ${x.reason}`),
    negatives: [...(capped ? [capped] : []), ...known.filter((x) => x.score! < 45).map((x) => `${x.label} — ${x.reason}`)],
    uncertainties, risks,
  };
}
