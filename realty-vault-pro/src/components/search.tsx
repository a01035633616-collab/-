"use client";
import Link from "next/link";
import { useState } from "react";
import { LESSONS, TERMS } from "@/lib/curriculum";
import { METRICS } from "@/lib/engine/metrics";
import { PROJECT_LABEL, projectHref } from "@/lib/projects";
import { useVault } from "@/lib/store";
import { Input } from "./ui";

interface Hit { href: string; title: string; sub: string }
/** 메뉴, 프로젝트, 강의, 계산기, 용어를 한 번에 찾습니다. */
export default function Search({ menus, onGo }: { menus: { href: string; label: string }[]; onGo: () => void }) {
  const [q, setQ] = useState("");
  const projects = useVault((s) => s.projects);
  const words = q.trim().toLowerCase().split(/\s+/).filter(Boolean);
  const has = (...t: string[]) => { const x = t.join(" ").toLowerCase(); return words.every((w) => x.includes(w)); };
  const groups: [string, Hit[]][] = words.length ? [
    ["메뉴", menus.filter((m) => has(m.label)).map((m) => ({ href: m.href, title: m.label, sub: "" }))],
    ["내 프로젝트", projects.filter((p) => has(p.name, PROJECT_LABEL[p.type], p.memo)).map((p) => ({ href: projectHref(p), title: p.name, sub: PROJECT_LABEL[p.type] }))],
    ["계산기", METRICS.filter((m) => has(m.name, m.full)).map((m) => ({ href: `/calc?m=${m.id}`, title: m.name, sub: m.full }))],
    ["강의", LESSONS.filter((l) => has(l.title, ...l.concept, ...l.formulas.map((f) => f.name))).map((l) => ({ href: `/learn/lesson?id=${l.id}`, title: l.title, sub: l.level }))],
  ] : [];
  const terms = words.length ? TERMS.filter((t) => has(t.term, t.en, t.def)).sort((a, b) => Number(has(b.term, b.en)) - Number(has(a.term, a.en))).slice(0, 8) : [];
  const none = words.length > 0 && !terms.length && groups.every(([, h]) => !h.length);
  return (
    <div>
      <Input type="search" autoFocus aria-label="전체 검색" placeholder="예: DSCR, 렌트롤, 프로젝트 이름" value={q} onChange={(e) => setQ(e.target.value)} />
      <div className="mt-3 min-h-40 space-y-4" aria-live="polite">
        {!words.length && <p className="text-sm text-ink-3">메뉴, 저장한 프로젝트, 계산기, 강의, 용어를 찾습니다.</p>}
        {none && <p className="text-sm text-ink-2">“{q.trim()}”에 대한 결과가 없습니다.</p>}
        {groups.map(([g, hits]) => hits.length > 0 && <section key={g}><h3 className="mb-1 text-xs text-ink-3">{g}</h3><ul>{hits.slice(0, 6).map((h) => <li key={h.href}><Link href={h.href} onClick={onGo} className="-mx-2 flex min-h-11 items-center justify-between gap-3 rounded-md px-2 text-sm hover:bg-raised"><span className="min-w-0 truncate">{h.title}</span><span className="shrink-0 text-[13px] text-ink-3">{h.sub}</span></Link></li>)}</ul></section>)}
        {terms.length > 0 && <section><h3 className="mb-1 text-xs text-ink-3">용어</h3><ul className="divide-y">{terms.map((t) => <li key={t.id} className="py-2 text-sm"><b>{t.term}</b> <span className="text-ink-3">{t.en}</span><p className="text-ink-2">{t.def}</p></li>)}</ul></section>}
      </div>
    </div>
  );
}
