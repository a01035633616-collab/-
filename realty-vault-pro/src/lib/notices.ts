export type NoticeCategory = "plan" | "greenbelt" | "gosi" | "service" | "district" | "infra";
export const CATEGORY_LABEL: Record<NoticeCategory, string> = {
  plan: "도시계획 변경", greenbelt: "개발제한구역 해제", gosi: "지자체 고시·공고", service: "개발 관련 용역 발주", district: "도시개발사업", infra: "교통망·기반시설",
};
export type Certainty = "confirmed" | "in_progress" | "unverified";
export const CERTAINTY_LABEL: Record<Certainty, string> = { confirmed: "고시·공고 원문 확인", in_progress: "절차 진행 중", unverified: "미확인" };

/** 사업이 거치는 행정 단계. 순서대로 진행되지만 되돌아가거나 멈출 수 있습니다. */
export const STAGES = ["구상·검토", "용역 발주", "주민공람", "위원회 심의", "결정·고시", "사업시행인가", "착공", "준공"] as const;
export type Stage = (typeof STAGES)[number];

export interface NoticeInput {
  stage?: Stage;
  key: string; region: string; category: NoticeCategory; title: string; agency: string; summary: string;
  publishedAt: string; url: string; certainty: Certainty; origin: "live" | "manual" | "demo" | "web";
}
export interface Notice extends NoticeInput {
  id: string; state: "new" | "existing" | "changed"; firstSeen: string; lastSeen: string;
  changes: { field: string; before: string; after: string; at: string }[];
}
const FIELDS: [keyof NoticeInput, string][] = [["title", "제목"], ["agency", "기관"], ["summary", "내용"], ["publishedAt", "발표일"], ["stage", "행정 단계"], ["certainty", "확인 상태"], ["url", "원문 주소"]];

/** 주소가 달라도 제목과 발표일이 같으면 같은 글로 봅니다. */
const same = (n: NoticeInput) => `${n.title.replace(/[^\p{L}\p{N}]/gu, "").toLowerCase()}|${n.publishedAt}`;
/** 가장 최근에 감지한 변경을 한 줄로 요약합니다. */
export function changeSummary(n: Notice): string | null {
  if (!n.changes.length) return null;
  const now = n.changes.filter((c) => c.at === n.changes[0].at), top = now.find((c) => c.field === "행정 단계") ?? now.find((c) => c.field === "확인 상태") ?? now[0];
  const cut = (v: string) => (v.length > 40 ? `${v.slice(0, 40)}…` : v || "없음");
  return `${top.field}: ${cut(top.before)} → ${cut(top.after)}${now.length > 1 ? ` 외 ${now.length - 1}개 항목` : ""}`;
}

/** 수집 결과를 기존 목록과 비교해 신규·기존·변경으로 나눕니다. */
export function mergeNotices(prev: Notice[], incoming: NoticeInput[], now: string) {
  const map = new Map(prev.map((n) => [n.key, n]));
  const seen = new Map(prev.map((n) => [same(n), n.key]));
  const count = { added: 0, changed: 0, same: 0 };
  for (const x of incoming) {
    const dup = map.has(x.key) ? undefined : seen.get(same(x));
    if (dup) { const o = map.get(dup)!; map.set(dup, { ...o, lastSeen: now }); count.same++; continue; }
    const old = map.get(x.key);
    if (!old) {
      seen.set(same(x), x.key);
      map.set(x.key, { ...x, id: x.key, state: "new", firstSeen: now, lastSeen: now, changes: [] });
      count.added++;
      continue;
    }
    // AI 웹 검색은 같은 글도 매번 다르게 요약하므로 변경 여부를 비교하지 않습니다.
    if (x.origin === "web") { map.set(x.key, { ...old, lastSeen: now }); count.same++; continue; }
    const diff = FIELDS.filter(([k]) => !(k === "stage" && !x.stage) && old[k] !== x[k]).map(([k, label]) => {
      const f = (v = "") => (k === "certainty" ? CERTAINTY_LABEL[v as Certainty] : v);
      return { field: label, before: f(old[k]), after: f(x[k]), at: now };
    });
    if (diff.length) { map.set(x.key, { ...old, ...x, state: "changed", lastSeen: now, changes: [...diff, ...old.changes] }); count.changed++; }
    else { map.set(x.key, { ...old, lastSeen: now }); count.same++; }
  }
  return { notices: [...map.values()].sort((a, b) => b.publishedAt.localeCompare(a.publishedAt)), count };
}
export const safeUrl = (u: string) => (/^https?:\/\/[^\s]+$/i.test(u) ? u : null);
