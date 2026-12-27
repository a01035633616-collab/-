import { useSyncExternalStore } from "react";
/**
 * 아티팩트 주소에는 영문·숫자·하이픈으로 된 #이름만 남길 수 있어 앱 경로를 그 형식으로 바꿉니다.
 * settings는 claude.ai가 쓰는 이름이라 setup을 씁니다.
 */
const NAMES: [string, string][] = [["/", ""], ["/learn/terms", "learn-terms"], ["/portfolio/edit", "edit"], ["/settings", "setup"], ...["learn", "exam", "review", "calc", "invest", "develop", "land", "assistant", "monitor", "portfolio"].map((n) => ["/" + n, n] as [string, string])];
export interface Route { path: string; search: string }
export function toHash(href: string): string {
  const u = new URL(href, "https://x");
  const q = u.searchParams;
  if (u.pathname === "/learn/lesson") return `lesson-${q.get("id") ?? ""}`;
  const base = NAMES.find(([p]) => p === u.pathname)?.[1] ?? "";
  return [base, q.get("type"), q.get("p") && `p-${q.get("p")}`].filter(Boolean).join("-");
}
export function fromHash(raw: string): Route | null {
  const h = raw.replace(/^#/, "");
  if (h.startsWith("lesson-")) return { path: "/learn/lesson", search: `id=${h.slice(7)}` };
  const m = /^([a-z-]*?)(?:-(site|am))?(?:-p-([A-Za-z0-9-]+))?$/.exec(h);
  const path = m && NAMES.find(([, n]) => n === m[1])?.[0];
  if (!m || !path) return null;
  const q = new URLSearchParams();
  if (m[2]) q.set("type", m[2]);
  if (m[3]) q.set("p", m[3]);
  return { path, search: q.toString() };
}
let current: Route = fromHash(location.hash) ?? { path: "/", search: "" };
const subs = new Set<() => void>();
const show = (r: Route) => { if (r.path === current.path && r.search === current.search) return; current = r; window.scrollTo(0, 0); subs.forEach((f) => f()); };
// 본문 바로가기(#main)처럼 화면 이름이 아닌 값은 무시합니다.
window.addEventListener("hashchange", () => { const r = fromHash(location.hash); if (r) show(r); });
export function navigate(href: string) {
  const h = toHash(href);
  show(fromHash(h) ?? { path: "/", search: "" });
  if (location.hash.replace(/^#/, "") !== h) location.hash = h;
}
export const useRoute = () => useSyncExternalStore((f) => { subs.add(f); return () => subs.delete(f); }, () => current);
