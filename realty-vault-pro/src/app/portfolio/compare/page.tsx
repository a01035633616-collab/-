"use client";
import Link from "next/link";
import { useMemo, useState } from "react";
import { Badge, Button, Card, DataTable, Empty, PageHead } from "@/components/ui";
import { cn } from "@/lib/cn";
import { compareProjects } from "@/lib/compare";
import { PROJECT_LABEL, projectHref } from "@/lib/projects";
import { useVault } from "@/lib/store";

const MAX = 4;
export default function Compare() {
  const all = useVault((s) => s.projects);
  const of = (t: "cre" | "dev") => all.filter((p) => p.type === t);
  const [type, setType] = useState<"cre" | "dev">(of("cre").length < 2 && of("dev").length >= 2 ? "dev" : "cre");
  const list = of(type);
  const [picked, setPicked] = useState<string[] | null>(null);
  const ids = picked ?? list.slice(0, 2).map((p) => p.id);
  const sel = list.filter((p) => ids.includes(p.id));
  const rows = useMemo(() => compareProjects(sel), [sel]);
  const toggle = (id: string) => setPicked(ids.includes(id) ? ids.filter((x) => x !== id) : [...ids, id]);
  return (
    <>
      <PageHead title="프로젝트 비교" desc="같은 유형의 프로젝트를 최대 4개까지 나란히 봅니다. 항목마다 가장 유리한 값에 표시합니다." />
      <div role="group" aria-label="비교 유형" className="mb-4 flex gap-1.5">{(["cre", "dev"] as const).map((t) => <button key={t} type="button" aria-pressed={type === t} onClick={() => { setType(t); setPicked(null); }} className={cn("h-10 rounded-md border px-3 text-sm text-ink-2", type === t && "border-gold text-gold")}>{PROJECT_LABEL[t]} {of(t).length}</button>)}</div>
      {list.length < 2 ? <Card><Empty action={<Button asChild><Link href={type === "cre" ? "/invest" : "/develop"}>새로 분석하기</Link></Button>}>비교하려면 저장된 {PROJECT_LABEL[type]}이 2개 이상 필요합니다. 포트폴리오에서 프로젝트를 복사해 조건만 바꿔도 됩니다.</Empty></Card> : <div className="space-y-4">
        <Card title={`비교할 프로젝트 (${sel.length}/${MAX})`}><div className="flex flex-wrap gap-2">{list.map((p) => { const on = ids.includes(p.id); return <label key={p.id} className={cn("flex min-h-10 max-w-full items-center gap-2 rounded-md border px-3 text-sm", on && "border-gold")}><input type="checkbox" checked={on} disabled={!on && sel.length >= MAX} onChange={() => toggle(p.id)} className="size-4 shrink-0 accent-[#c0912f]" /><span className="truncate">{p.name}</span></label>; })}</div></Card>
        <Card title="비교 결과">{sel.length < 2 ? <p className="text-sm text-ink-2">2개 이상 선택하세요.</p> : <DataTable head={["항목", ...sel.map((p) => <Link key={p.id} href={projectHref(p)} className="inline-block max-w-44 truncate align-bottom hover:text-gold">{p.name}</Link>)]} rows={rows.map((r) => [r.label, ...r.cells.map((c, i) => <span key={i} className={cn(c.best && "font-semibold text-good")}>{c.best && <Badge tone="good" className="mr-1.5">유리</Badge>}{c.text}</span>)])} />}</Card>
      </div>}
    </>
  );
}
