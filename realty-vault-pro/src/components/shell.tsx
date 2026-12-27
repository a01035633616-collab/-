"use client";
import { BookOpen, Bot, Building2, Calculator, ClipboardCheck, FileText, HardHat, LayoutDashboard, MapPin, Menu, NotebookPen, Radar, Search as SearchIcon, Settings, Users } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { lazy, Suspense, useEffect, useState, type ReactNode } from "react";
import { cn } from "@/lib/cn";
import { ARTIFACT } from "@/lib/platform";
import { dueReviews, useVault } from "@/lib/store";
import { useSync } from "@/lib/sync-status";
import { BackButton } from "./back-button";
import { Dialog } from "./ui";

const Search = lazy(() => import("./search"));

const NAV = [
  { group: "학습", items: [
    { href: "/", label: "대시보드", icon: LayoutDashboard }, { href: "/learn", label: "실무 학습", icon: BookOpen },
    { href: "/exam", label: "모의시험", icon: ClipboardCheck }, { href: "/review", label: "오답노트", icon: NotebookPen } ] },
  { group: "분석", items: [
    { href: "/calc", label: "지표 계산기", icon: Calculator }, { href: "/invest", label: "투자분석", icon: Building2 },
    { href: "/develop", label: "개발 수지분석", icon: HardHat }, { href: "/land", label: "토지 분석", icon: MapPin }, { href: "/rent", label: "임대차 현황", icon: Users } ] },
  { group: "업무", items: [
    { href: "/assistant", label: "AI 비서", icon: Bot }, { href: "/monitor", label: "정책 모니터링", icon: Radar },
    { href: "/portfolio", label: "포트폴리오", icon: FileText }, { href: "/settings", label: "설정", icon: Settings } ] },
];
/** 휴대전화 하단 메뉴. 분석은 도구가 여럿이라 고르는 창을 엽니다. */
const TABS = [["/", "홈"], ["/learn", "학습"], ["/exam", "시험"], ["분석", "분석"], ["/assistant", "AI 비서"]] as const;
const all = NAV.flatMap((g) => g.items);

export function Shell({ children }: { children: ReactNode }) {
  const path = usePathname();
  const [ready, setReady] = useState(false);
  const [more, setMore] = useState(false);
  const [tools, setTools] = useState(false);
  const [find, setFind] = useState(false);
  const [full, setFull] = useState(false);
  const due = useVault((s) => dueReviews(s).length);
  const fresh = useVault((s) => s.notices.filter((n) => n.state !== "existing").length);
  const sync = useSync((s) => s.state);
  const areaUnit = useVault((s) => s.settings.areaUnit);
  const setSettings = useVault((s) => s.setSettings);
  useEffect(() => {
    void Promise.resolve(useVault.persist.rehydrate()).then(() => setReady(true));
    const f = () => setFull(true);
    const k = (e: KeyboardEvent) => { if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k") { e.preventDefault(); setFind(true); } };
    window.addEventListener("vault:storage-error", f);
    window.addEventListener("keydown", k);
    if (!ARTIFACT && process.env.NODE_ENV === "production" && "serviceWorker" in navigator) navigator.serviceWorker.register("/sw.js").catch(() => {});
    // 설치한 앱에서는 내보내기 모듈과 글꼴(약 6MB)을 미리 받아 오프라인에서도 PDF·Excel을 만들 수 있게 합니다.
    const t = !ARTIFACT && window.matchMedia("(display-mode: standalone)").matches ? setTimeout(() => {
      void Promise.allSettled([import("@/lib/export/pdf"), import("@/lib/export/xlsx"), fetch("/fonts/Pretendard-Regular.ttf"), fetch("/fonts/Pretendard-Bold.ttf")]);
    }, 5000) : undefined;
    return () => { clearTimeout(t); window.removeEventListener("keydown", k); window.removeEventListener("vault:storage-error", f); };
  }, []);
  const active = (h: string) => (h === "/" ? path === "/" : path === h || path.startsWith(h + "/"));
  const badge = (h: string) => (h === "/review" ? due : h === "/monitor" ? fresh : 0);
  const item = (n: (typeof all)[number], onClick?: () => void) => (
    <Link key={n.href} href={n.href} onClick={onClick} aria-current={active(n.href) ? "page" : undefined}
      className={cn("flex h-10 items-center gap-2.5 rounded-md px-3 text-sm text-ink-2 hover:bg-raised hover:text-ink", active(n.href) && "bg-raised font-semibold text-gold hover:text-gold")}>
      <n.icon className="size-4 shrink-0" aria-hidden />{n.label}
      {badge(n.href) > 0 && <span className="num ml-auto rounded bg-gold px-1.5 text-xs font-semibold text-[#1a1406]">{badge(n.href)}</span>}
    </Link>
  );
  return (
    <div className="min-h-dvh lg:pl-56">
      <a href="#main" className="sr-only z-50 rounded bg-gold px-3 py-2 text-black focus:not-sr-only focus:fixed focus:left-2 focus:top-2">본문으로 이동</a>
      <aside className="fixed inset-y-0 left-0 hidden w-56 flex-col overflow-y-auto border-r bg-surface lg:flex">
        <Link href="/" className="flex h-14 items-center border-b px-5 text-[15px] font-bold tracking-wide">REALTY VAULT <span className="ml-1.5 text-gold">PRO</span></Link>
        <nav aria-label="주 메뉴" className="space-y-5 p-3 pt-4">{NAV.map((g) => <div key={g.group}><p className="mb-1 px-3 text-xs text-ink-3">{g.group}</p>{g.items.map((n) => item(n))}</div>)}</nav>
      </aside>
      <header className="sticky top-0 z-30 flex h-14 items-center justify-between border-b bg-bg/95 px-4 backdrop-blur lg:px-8">
        <div className="flex min-w-0 items-center gap-1">
          {ready && <Suspense fallback={null}><BackButton /></Suspense>}
          <Link href="/" className="truncate text-[15px] font-bold tracking-wide lg:hidden">{path === "/" ? <>REALTY VAULT <span className="text-gold">PRO</span></> : all.find((n) => active(n.href))?.label}</Link>
          <span className="hidden text-sm text-ink-3 lg:block">{all.find((n) => active(n.href))?.label}</span>
        </div>
        <div className="flex shrink-0 items-center gap-1.5">
        <button type="button" aria-label="검색 열기" title="검색 (Ctrl+K)" onClick={() => setFind(true)} className="grid size-11 place-items-center rounded-md text-ink-2 hover:bg-raised hover:text-ink"><SearchIcon className="size-5" aria-hidden /></button>
        <div role="group" aria-label="면적 단위" className="flex rounded-md border p-0.5 text-[13px]">
          {(["평", "㎡"] as const).map((u) => <button key={u} type="button" aria-pressed={areaUnit === u} onClick={() => setSettings({ areaUnit: u })} className={cn("h-8 min-w-10 rounded px-2 text-ink-3", areaUnit === u && "bg-raised font-semibold text-gold")}>{u}</button>)}
        </div>
        <button type="button" aria-label="전체 메뉴 열기" onClick={() => setMore(true)} className="relative grid size-11 place-items-center rounded-md text-ink-2 hover:bg-raised hover:text-ink lg:hidden"><Menu className="size-5" aria-hidden />{due + fresh > 0 && <span className="absolute right-2 top-2 size-2 rounded-full bg-gold" aria-label="확인할 알림 있음" />}</button>
        </div>
      </header>
      {ARTIFACT && (sync === "error" || sync === "full") && <div role="alert" className="border-b border-warn/40 bg-warn/15 px-4 py-2 text-sm">{sync === "full" ? "저장 공간이 가득 차 최근 변경사항이 계정에 저장되지 않았습니다. 설정에서 백업한 뒤 오래된 항목을 삭제하세요." : "최근 변경사항을 계정에 저장하지 못했습니다. 다시 변경하거나 화면을 새로 열면 다시 시도합니다."}</div>}
      {full && !(ARTIFACT && ["loading", "saving", "saved"].includes(sync)) && <div role="alert" className="border-b border-bad/40 bg-bad/15 px-4 py-2 text-sm">브라우저 저장 공간이 부족해 최근 변경사항이 저장되지 않았습니다. 설정에서 백업한 뒤 오래된 프로젝트나 AI 대화를 삭제하세요.</div>}
      <main id="main" className="mx-auto max-w-[1280px] px-4 pb-28 pt-5 lg:px-8 lg:pb-12 lg:pt-7">
        {ready ? <Suspense fallback={null}>{children}</Suspense> : <p className="py-10 text-sm text-ink-3">저장된 데이터를 불러오는 중입니다.</p>}
      </main>
      <nav aria-label="하단 메뉴" className="fixed inset-x-0 bottom-0 z-40 grid grid-cols-5 border-t bg-surface pb-[env(safe-area-inset-bottom)] lg:hidden">
        {TABS.map(([h, name]) => {
          const n = all.find((x) => x.href === h), on = n ? active(h) : NAV[1].items.some((x) => active(x.href)), Icon = n?.icon ?? Building2;
          const cls = cn("flex h-15 flex-col items-center justify-center gap-0.5 text-xs text-ink-3", on && "font-semibold text-gold"), body = <><Icon className="size-5" aria-hidden />{name}</>;
          return n ? <Link key={h} href={h} aria-current={on ? "page" : undefined} className={cls}>{body}</Link> : <button key={h} type="button" aria-haspopup="dialog" onClick={() => setTools(true)} className={cls}>{body}</button>;
        })}
      </nav>
      <Dialog open={find} onOpenChange={setFind} title="검색"><div className="mt-3"><Suspense fallback={<p className="text-sm text-ink-3">불러오는 중입니다.</p>}><Search menus={all} onGo={() => setFind(false)} /></Suspense></div></Dialog>
      <Dialog open={tools} onOpenChange={setTools} title="분석 도구"><div className="mt-3 grid gap-1">{[...NAV[1].items, NAV[2].items[2]].map((n) => item(n, () => setTools(false)))}</div></Dialog>
      <Dialog open={more} onOpenChange={setMore} title="전체 메뉴"><div className="mt-3 space-y-4">{NAV.map((g) => <div key={g.group}><p className="mb-1 px-3 text-xs text-ink-3">{g.group}</p><div className="grid grid-cols-2 gap-1">{g.items.map((n) => item(n, () => setMore(false)))}</div></div>)}</div></Dialog>
    </div>
  );
}
