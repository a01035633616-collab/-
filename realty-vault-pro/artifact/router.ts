import { useSyncExternalStore } from "react";
import { fromHash, toHash, type Route } from "./routes";
export { toHash };
let current: Route = fromHash(location.hash) ?? { path: "/", search: "" };
const subs = new Set<() => void>();
const id = (r: Route) => `${r.path}?${r.search}`;
const scrolls = new Map<string, number>();
window.addEventListener("scroll", () => scrolls.set(id(current), window.scrollY), { passive: true });
/** back이면 그 화면에서 보던 위치로 되돌립니다. 화면이 늦게 그려질 수 있어 잠시 다시 시도합니다. */
const show = (r: Route, back = false) => {
  if (id(r) === id(current)) return;
  const y = back ? (scrolls.get(id(r)) ?? 0) : 0;
  current = r; subs.forEach((f) => f()); window.scrollTo(0, 0);
  if (y) { let n = 0; const go = () => { if (id(current) !== id(r)) return; window.scrollTo(0, y); if (Math.abs(window.scrollY - y) > 2 && n++ < 20) setTimeout(go, 50); }; requestAnimationFrame(go); }
};
// 본문 바로가기(#main)처럼 화면 이름이 아닌 값은 무시합니다.
window.addEventListener("hashchange", () => { const r = fromHash(location.hash); if (r) show(r, true); });
export function navigate(href: string) {
  const h = toHash(href);
  show(fromHash(h) ?? { path: "/", search: "" });
  if (location.hash.replace(/^#/, "") !== h) location.hash = h;
}
export const useRoute = () => useSyncExternalStore((f) => { subs.add(f); return () => subs.delete(f); }, () => current);
