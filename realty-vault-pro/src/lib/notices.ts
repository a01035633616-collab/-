export type NoticeCategory = "plan" | "greenbelt" | "gosi" | "service" | "district" | "infra";
export const CATEGORY_LABEL: Record<NoticeCategory, string> = {
  plan: "도시계획 변경", greenbelt: "개발제한구역 해제", gosi: "지자체 고시·공고", service: "개발 관련 용역 발주", district: "도시개발사업", infra: "교통망·기반시설",
};
export type Certainty = "confirmed" | "in_progress" | "unverified";
export const CERTAINTY_LABEL: Record<Certainty, string> = { confirmed: "고시·공고 원문 확인", in_progress: "절차 진행 중", unverified: "미확인" };

export interface NoticeInput {
  key: string; region: string; category: NoticeCategory; title: string; agency: string; summary: string;
  publishedAt: string; url: string; certainty: Certainty; origin: "live" | "manual" | "demo" | "web";
}
export interface Notice extends NoticeInput {
  id: string; state: "new" | "existing" | "changed"; firstSeen: string; lastSeen: string;
  changes: { field: string; before: string; after: string; at: string }[];
}
const FIELDS: [keyof NoticeInput, string][] = [["title", "제목"], ["agency", "기관"], ["summary", "내용"], ["publishedAt", "발표일"], ["certainty", "진행 상태"], ["url", "원문 주소"]];

/** 수집 결과를 기존 목록과 비교해 신규·기존·변경으로 나눕니다. */
export function mergeNotices(prev: Notice[], incoming: NoticeInput[], now: string) {
  const map = new Map(prev.map((n) => [n.key, n]));
  const count = { added: 0, changed: 0, same: 0 };
  for (const x of incoming) {
    const old = map.get(x.key);
    if (!old) {
      map.set(x.key, { ...x, id: x.key, state: "new", firstSeen: now, lastSeen: now, changes: [] });
      count.added++;
      continue;
    }
    // AI 웹 검색은 같은 글도 매번 다르게 요약하므로 변경 여부를 비교하지 않습니다.
    if (x.origin === "web") { map.set(x.key, { ...old, lastSeen: now }); count.same++; continue; }
    const diff = FIELDS.filter(([k]) => old[k] !== x[k]).map(([k, label]) => {
      const f = (v: string) => (k === "certainty" ? CERTAINTY_LABEL[v as Certainty] : v);
      return { field: label, before: f(old[k]), after: f(x[k]), at: now };
    });
    if (diff.length) { map.set(x.key, { ...old, ...x, state: "changed", lastSeen: now, changes: [...diff, ...old.changes] }); count.changed++; }
    else { map.set(x.key, { ...old, lastSeen: now }); count.same++; }
  }
  return { notices: [...map.values()].sort((a, b) => b.publishedAt.localeCompare(a.publishedAt)), count };
}
export const safeUrl = (u: string) => (/^https?:\/\/[^\s]+$/i.test(u) ? u : null);
