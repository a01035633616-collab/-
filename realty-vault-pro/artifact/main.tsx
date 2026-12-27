import { lazy, type ComponentType } from "react";
import { createRoot } from "react-dom/client";
import "pretendard/dist/web/variable/pretendardvariable-dynamic-subset.css";
import "../src/app/globals.css";
import { Shell } from "@/components/shell";
import { useVault } from "@/lib/store";
import Home from "@/app/page";
import { useRoute } from "./router";
import { startSync } from "./sync";

const page = (f: () => Promise<{ default: ComponentType }>) => lazy(f);
const PAGES: Record<string, ComponentType> = {
  "/": Home,
  "/learn": page(() => import("@/app/learn/page")), "/learn/lesson": page(() => import("@/app/learn/lesson/page")), "/learn/terms": page(() => import("@/app/learn/terms/page")),
  "/exam": page(() => import("@/app/exam/page")), "/review": page(() => import("@/app/review/page")), "/calc": page(() => import("@/app/calc/page")),
  "/invest": page(() => import("@/app/invest/page")), "/develop": page(() => import("@/app/develop/page")), "/land": page(() => import("@/app/land/page")),
  "/assistant": page(() => import("@/app/assistant/page")), "/monitor": page(() => import("@/app/monitor/page")),
  "/portfolio": page(() => import("@/app/portfolio/page")), "/rent": page(() => import("@/app/rent/page")), "/portfolio/compare": page(() => import("@/app/portfolio/compare/page")), "/portfolio/edit": page(() => import("@/app/portfolio/edit/page")), "/settings": page(() => import("@/app/settings/page")),
};
function App() {
  const { path, search } = useRoute();
  const Page = PAGES[path] ?? Home;
  return <Shell><Page key={path + search} /></Shell>;
}
// 이 브라우저의 데이터를 먼저 읽은 뒤 계정 저장소와 맞춥니다.
const off = useVault.persist.onFinishHydration(() => { off(); void startSync(); });
createRoot(document.getElementById("root")!).render(<App />);
