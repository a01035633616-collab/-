"use client";
import { Columns3, Copy, Plus, Trash2 } from "lucide-react";
import Link from "next/link";
import { useState } from "react";
import { ExportButtons } from "@/components/project";
import { Badge, Button, Card, Dialog, Empty, Input, Notice, PageHead, Select } from "@/components/ui";
import { newDrafts } from "@/lib/drafts";
import { PROJECT_LABEL, projectHref, type Project, type ProjectType } from "@/lib/projects";
import { useVault } from "@/lib/store";
import { dayKey } from "@/lib/study";

const NEW: [ProjectType, string, string][] = [
  ["cre", "/invest", "현금흐름, IRR, 민감도"], ["rent", "/rent", "공실률, WALE, 만기 관리"], ["dev", "/develop", "사업비, 분양수익, 자금조달"], ["site", "/portfolio/edit?type=site", "현장 점검표와 조사 의견"], ["land", "/land", "조사 자료, 점수, 불확실성"], ["am", "/portfolio/edit?type=am", "개선 과제와 가치제고 효과"],
];
export default function Portfolio() {
  const projects = useVault((s) => s.projects);
  const save = useVault((s) => s.saveProject);
  const [drafts] = useState(newDrafts);
  const del = useVault((s) => s.deleteProject);
  const [type, setType] = useState("all");
  const [q, setQ] = useState("");
  const [target, setTarget] = useState<Project | null>(null);
  const list = projects.filter((p) => (type === "all" || p.type === type) && p.name.toLowerCase().includes(q.trim().toLowerCase()));
  return (
    <>
      <PageHead title="포트폴리오" desc="분석과 보고서를 저장하고 PDF나 Excel로 내보냅니다. 투자분석과 수지분석 Excel에는 수정 가능한 수식이 들어갑니다."><Button asChild><Link href="/portfolio/compare"><Columns3 />비교하기</Link></Button></PageHead>
      {drafts.length > 0 && <Notice tone="warn" className="mb-4">저장하지 않은 입력이 있습니다: {drafts.map((d, i) => <span key={d.type}>{i > 0 && ", "}<Link href={d.type === "site" || d.type === "am" ? `/portfolio/edit?type=${d.type}` : projectHref(d).split("?")[0]} className="underline">{d.name || PROJECT_LABEL[d.type]}</Link></span>)}</Notice>}
      <Card title="새로 만들기" className="mb-4"><div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">{NEW.map(([t, h, d]) => <Link key={t} href={h} className="rounded-md border p-3 hover:border-gold hover:bg-raised"><span className="flex items-center gap-1.5 text-sm font-semibold"><Plus className="size-4 shrink-0 text-gold" />{PROJECT_LABEL[t]}</span><span className="mt-1 block text-[13px] text-ink-3">{d}</span></Link>)}</div></Card>
      <Card title={`저장된 프로젝트 ${list.length}개`}>
        {projects.length > 0 && <div className="mb-3 flex flex-wrap gap-2"><Input aria-label="프로젝트 검색" placeholder="이름으로 검색" value={q} onChange={(e) => setQ(e.target.value)} className="min-w-40 flex-1" /><Select aria-label="유형" className="w-auto" value={type} onChange={(e) => setType(e.target.value)}><option value="all">모든 유형</option>{Object.entries(PROJECT_LABEL).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</Select></div>}
        {list.length ? <ul className="divide-y">{list.map((p) => (
          <li key={p.id} className="flex flex-wrap items-center justify-between gap-3 py-3.5"><Link href={projectHref(p)} className="min-w-0 flex-1 basis-56"><span className="block truncate font-medium hover:text-gold">{p.name}</span><span className="mt-1 flex flex-wrap items-center gap-2 text-[13px] text-ink-3">{PROJECT_LABEL[p.type]}<Badge tone={p.isSample ? "warn" : "neutral"}>{p.isSample ? "예시 데이터" : "실제 검토"}</Badge>{dayKey(p.updatedAt)} 수정</span></Link>
            <div className="flex flex-wrap items-center gap-1.5"><ExportButtons get={() => p} /><Button size="icon" variant="ghost" aria-label={`${p.name} 복사`} onClick={() => save({ type: p.type, data: structuredClone(p.data), name: `${p.name.slice(0, 74)} 사본`, memo: p.memo, isSample: p.isSample } as Parameters<typeof save>[0])}><Copy /></Button><Button size="icon" variant="ghost" aria-label={`${p.name} 삭제`} onClick={() => setTarget(p)}><Trash2 /></Button></div></li>))}</ul>
          : <Empty>{projects.length ? "조건에 맞는 프로젝트가 없습니다." : "저장한 프로젝트가 없습니다. 위에서 유형을 골라 시작하세요."}</Empty>}
      </Card>
      <Dialog open={!!target} onOpenChange={(o) => !o && setTarget(null)} title="프로젝트를 삭제할까요?" description={`“${target?.name ?? ""}”을(를) 삭제하면 되돌릴 수 없습니다.`}><div className="mt-4 flex justify-end gap-2"><Button onClick={() => setTarget(null)}>취소</Button><Button variant="danger" onClick={() => { del(target!.id); setTarget(null); }}>삭제</Button></div></Dialog>
    </>
  );
}
