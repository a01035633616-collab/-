/**
 * 아티팩트 주소에는 영문·숫자·하이픈으로 된 #이름만 남길 수 있어 앱 경로를 그 형식으로 바꿉니다.
 * settings는 claude.ai가 쓰는 이름이라 setup을 씁니다.
 */
const NAMES: [string, string][] = [["/", ""], ["/learn/terms", "learn-terms"], ["/portfolio/edit", "edit"], ["/settings", "setup"], ["/portfolio/compare", "compare"], ...["learn", "exam", "review", "calc", "invest", "develop", "land", "rent", "assistant", "monitor", "portfolio"].map((n) => ["/" + n, n] as [string, string])];
export interface Route { path: string; search: string }
export function toHash(href: string): string {
  const u = new URL(href, "https://x");
  const q = u.searchParams;
  if (u.pathname === "/learn/lesson") return `lesson-${q.get("id") ?? ""}`;
  const base = NAMES.find(([p]) => p === u.pathname)?.[1] ?? "";
  return [base, q.get("type"), q.get("m") && `m-${q.get("m")}`, q.get("p") && `p-${q.get("p")}`].filter(Boolean).join("-");
}
export function fromHash(raw: string): Route | null {
  const h = raw.replace(/^#/, "");
  if (h.startsWith("lesson-")) return { path: "/learn/lesson", search: `id=${h.slice(7)}` };
  const m = /^([a-z-]*?)(?:-(site|am))?(?:-m-([a-z0-9]+))?(?:-p-([A-Za-z0-9-]+))?$/.exec(h);
  const path = m && NAMES.find(([, n]) => n === m[1])?.[0];
  if (!m || !path) return null;
  const q = new URLSearchParams();
  if (m[2]) q.set("type", m[2]);
  if (m[3]) q.set("m", m[3]);
  if (m[4]) q.set("p", m[4]);
  return { path, search: q.toString() };
}
