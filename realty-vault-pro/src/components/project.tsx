"use client";
import { Bot, FileDown, FileSpreadsheet, Save } from "lucide-react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { handOff, presetsFor } from "@/lib/ai-presets";
import { cn } from "@/lib/cn";
import { discardDraft, draftKey, dropDraft, getDraft, putDraft, useDraftRev } from "@/lib/drafts";
import type { Risk, Trace } from "@/lib/engine/cre";
import { DownloadError } from "@/lib/export/download";
import type { Project, ProjectBody, ProjectType, ReportNotes } from "@/lib/projects";
import { useVault } from "@/lib/store";
import { Badge, Button, Card, Dialog, Input, Labeled, Notice, Textarea } from "./ui";

/** ?p=프로젝트ID 로 저장된 프로젝트를 불러옵니다. 저장하지 않은 입력이 남아 있으면 그 내용을 먼저 씁니다. */
export function useLoaded<T extends ProjectType>(type: T) {
  const id = useSearchParams().get("p");
  const p = useVault((s) => (id ? s.projects.find((x) => x.id === id && x.type === type) : undefined)) as Extract<Project, { type: T }> | undefined;
  const rev = useDraftRev((s) => s.rev);
  // 화면을 열 때 한 번만 읽습니다. 다른 기기에서 저장본이 바뀌었으면 옛 초안은 쓰지 않습니다.
  const draft = useMemo(() => { const d = getDraft(draftKey(type, id)); return d && d.base === (id ? useVault.getState().projects.find((x) => x.id === id)?.updatedAt : "") ? (d.project as Extract<Project, { type: T }>) : undefined; }, [type, id, rev]);
  return { key: `${id ?? "new"}-${rev}`, project: draft ?? p, missing: !!id && !p };
}

export async function exportProject(p: Project, kind: "pdf" | "xlsx") {
  const area = useVault.getState().settings.areaUnit;
  if (kind === "pdf") await (await import("@/lib/export/pdf")).exportPdf(p, area);
  else await (await import("@/lib/export/xlsx")).exportXlsx(p, area);
}
export function ExportButtons({ get, disabled }: { get: () => Project; disabled?: boolean }) {
  const [busy, setBusy] = useState<string | null>(null);
  const [err, setErr] = useState("");
  const run = async (k: "pdf" | "xlsx") => { setBusy(k); setErr(""); try { await exportProject(get(), k); } catch (e) { if (e instanceof DownloadError) setErr(e.message); else { console.error(e); setErr("파일을 만들지 못했습니다. 인터넷 연결을 확인하고 다시 시도하세요."); } } finally { setBusy(null); } };
  return <><Button size="sm" disabled={disabled || !!busy} onClick={() => run("pdf")}><FileDown />{busy === "pdf" ? "만드는 중" : "PDF"}</Button><Button size="sm" disabled={disabled || !!busy} onClick={() => run("xlsx")}><FileSpreadsheet />{busy === "xlsx" ? "만드는 중" : "Excel"}</Button>{err && <span role="alert" className="text-[13px] text-bad">{err}</span>}</>;
}

/** 이름·메모·저장·내보내기. 저장하지 않은 상태에서도 현재 입력값으로 내보낼 수 있습니다. */
export function ProjectBar({ body, project, defaultName, invalid }: { body: ProjectBody; project?: Project; defaultName: string; invalid?: boolean }) {
  const save = useVault((s) => s.saveProject);
  const [id, setId] = useState(project?.id);
  const [name, setName] = useState(project?.name ?? "");
  const [memo, setMemo] = useState(project?.memo ?? "");
  const [notes, setNotes] = useState<ReportNotes>(project?.notes ?? {});
  const [sample, setSample] = useState(project ? !!project.isSample : true);
  const [saved, setSaved] = useState<string | null>(null);
  const router = useRouter();
  const [ai, setAi] = useState(false);
  const report = body.type === "cre" || body.type === "dev" || body.type === "land";
  const sig = JSON.stringify([body, name, memo, sample, notes]);
  const key = draftKey(body.type, id);
  const first = useRef(sig);
  const [restored] = useState(() => !!project && getDraft(key)?.project === project);
  useEffect(() => {
    if (sig === saved || (sig === first.current && !getDraft(key))) return;
    const now = new Date().toISOString();
    putDraft(key, { base: id ? (useVault.getState().projects.find((x) => x.id === id)?.updatedAt ?? "") : "", project: { ...body, id: id ?? "", name, memo, notes, isSample: sample, createdAt: project?.createdAt ?? now, updatedAt: now } });
  }, [sig, saved, key]); // eslint-disable-line react-hooks/exhaustive-deps
  const current = (): Project => ({ ...body, id: id ?? "draft", name: name.trim() || defaultName, memo, notes, isSample: sample, createdAt: project?.createdAt ?? new Date().toISOString(), updatedAt: new Date().toISOString() });
  return (
    <div className="mb-4 rounded-lg border bg-surface p-4">
      <div className="flex flex-wrap items-end gap-x-3 gap-y-2.5">
        <Labeled label="프로젝트 이름" className="min-w-52 flex-1"><Input value={name} placeholder={defaultName} maxLength={80} onChange={(e) => setName(e.target.value)} /></Labeled>
        <div className="flex flex-wrap items-center gap-2">
          <Button size="sm" variant="primary" className="h-10" disabled={invalid} onClick={() => { dropDraft(key); setId(save({ ...body, id: id || undefined, name: name.trim() || defaultName, memo, notes, isSample: sample })); setSaved(sig); }}><Save />{id ? "저장" : "프로젝트 저장"}</Button>
          <ExportButtons get={current} disabled={invalid} />
          <Button size="sm" variant="ghost" disabled={invalid} onClick={() => setAi(true)}><Bot />AI 해석</Button>
        </div>
      </div>
      <Dialog open={ai} onOpenChange={setAi} title="AI에게 무엇을 물어볼까요?" description="지금 화면의 입력값과 계산 결과를 저장하지 않아도 그대로 보냅니다.">
        <div className="mt-3 grid gap-2">{presetsFor(body.type).map((x) => <Button key={x.id} className="justify-start" onClick={() => { handOff(current(), x.id); router.push("/assistant"); }}>{x.label}</Button>)}</div>
      </Dialog>
      {restored && saved === null && <p role="status" className="mt-3 flex flex-wrap items-center gap-x-3 text-[13px] text-warn">저장하지 않은 입력을 이어서 보여줍니다.<button type="button" className="min-h-9 underline" onClick={() => discardDraft(key)}>{id ? "마지막 저장본으로 되돌리기" : "지우고 처음 값으로"}</button></p>}
      <div className="mt-3 flex flex-wrap items-start justify-between gap-x-4 gap-y-2">
        <label className="flex min-h-9 items-center gap-2 text-[13px] text-ink-2"><input type="checkbox" checked={sample} onChange={(e) => setSample(e.target.checked)} className="size-4 accent-[#c0912f]" />예시·연습용 데이터로 표시</label>
        {saved === sig && <p role="status" className="py-1.5 text-[13px] text-good">저장했습니다. <Link href="/portfolio" className="underline">포트폴리오 보기</Link></p>}
        <details className="w-full"><summary className="py-1 text-[13px] text-ink-2">보고서에 넣을 글 작성{memo || Object.values(notes).some(Boolean) ? " (작성한 내용 있음)" : ""}</summary><div className="mt-2 grid gap-3 md:grid-cols-2">
          {report && <><Labeled label="개요" hint="비워 두면 입력값으로 한 문단을 만듭니다."><Textarea value={notes.overview ?? ""} maxLength={5000} onChange={(e) => setNotes({ ...notes, overview: e.target.value })} /></Labeled>
            <Labeled label="입지·시장분석" hint="비워 두면 보고서에 작성하지 않았다고 표시합니다."><Textarea value={notes.market ?? ""} maxLength={5000} onChange={(e) => setNotes({ ...notes, market: e.target.value })} /></Labeled></>}
          <Labeled label="검토 의견"><Textarea value={memo} maxLength={5000} onChange={(e) => setMemo(e.target.value)} /></Labeled>
          {report && <Labeled label="자료 출처" hint="한 줄에 하나씩. 예: 임대차계약서 2026-11, 국토부 실거래가"><Textarea value={notes.sources ?? ""} maxLength={5000} onChange={(e) => setNotes({ ...notes, sources: e.target.value })} /></Labeled>}
        </div></details>
      </div>
    </div>
  );
}

/** 데스크톱은 좌우 분할, 모바일은 입력/결과 전환 */
export function Split({ input, result, errors }: { input: ReactNode; result: ReactNode; errors: number }) {
  const [tab, setTab] = useState<"in" | "out">("in");
  return (
    <>
      <div role="group" aria-label="보기 전환" className="sticky top-14 z-20 -mx-4 mb-4 grid grid-cols-2 border-b bg-bg lg:hidden">
        {([["in", "입력값"], ["out", "분석 결과"]] as const).map(([k, l]) => <button key={k} type="button" aria-pressed={tab === k} onClick={() => { setTab(k); window.scrollTo({ top: 0 }); }} className={cn("h-11 border-b-2 border-transparent text-sm text-ink-2", tab === k && "border-gold font-semibold text-ink")}>{l}{k === "in" && errors > 0 && <Badge tone="bad" className="ml-1.5">{errors}</Badge>}</button>)}
      </div>
      <div className="grid items-start gap-4 lg:grid-cols-[21rem_minmax(0,1fr)] xl:grid-cols-[23rem_minmax(0,1fr)]">
        <div className={cn("min-w-0 lg:block", tab !== "in" && "hidden")}>{input}<Button variant="primary" className="mt-4 w-full lg:hidden" onClick={() => { setTab("out"); window.scrollTo({ top: 0 }); }}>분석 결과 보기</Button></div>
        <div className={cn("min-w-0 lg:block", tab !== "out" && "hidden")}>{errors > 0 ? <Notice tone="bad">입력값에 오류가 {errors}개 있습니다. 빨간색으로 표시된 항목을 고치면 결과가 표시됩니다.</Notice> : result}</div>
      </div>
    </>
  );
}
export function Group({ title, children, open = true, errors = 0 }: { title: string; children: ReactNode; open?: boolean; errors?: number }) {
  return <details open={open || errors > 0} className="border-b last:border-0"><summary className="flex min-h-12 items-center justify-between px-4 text-sm font-semibold">{title}{errors > 0 && <Badge tone="bad">확인 필요</Badge>}</summary><div className="grid grid-cols-1 gap-3.5 px-4 pb-5 pt-1 sm:grid-cols-2 lg:grid-cols-1">{children}</div></details>;
}
/** 기초/전문가 모드 전환. 고른 모드는 다음에도 유지됩니다. */
export function ModeToggle() {
  const mode = useVault((s) => s.settings.mode), set = useVault((s) => s.setSettings);
  return <div role="group" aria-label="입력 모드" className="flex rounded-md border border-line-strong p-0.5 text-[13px]">{([["basic", "기초"], ["pro", "전문가"]] as const).map(([k, l]) => <button key={k} type="button" aria-pressed={mode === k} onClick={() => set({ mode: k })} className={cn("h-9 rounded px-3.5 text-ink-2", mode === k && "bg-raised font-semibold text-gold")}>{l}</button>)}</div>;
}
/** 고급 변수. 기초 모드에서는 접어 두고, 전문가 모드에서는 바로 보여줍니다. */
export function Adv({ children, errors = 0, summary }: { children: ReactNode; errors?: number; summary?: string }) {
  const pro = useVault((s) => s.settings.mode === "pro");
  if (pro) return <>{children}</>;
  return <details open={errors > 0 || undefined} className="col-span-full rounded-md border border-dashed border-line-strong px-3"><summary className="min-h-10 py-2.5 text-[13px] text-ink-2">세부 가정{summary && <span className="text-ink-3"> · {summary}</span>}</summary><div className="grid grid-cols-1 gap-3.5 pb-4 pt-1 sm:grid-cols-2 lg:grid-cols-1">{children}</div></details>;
}
/** 공식 → 대입한 값 → 결과 → 의미 */
export function TraceList({ title, rows }: { title: string; rows: Trace[] }) {
  return <Card title={title}><ol className="divide-y">{rows.map((t) => <li key={t.name} className="py-3.5 text-sm first:pt-0 last:pb-0"><div className="flex flex-wrap items-baseline justify-between gap-x-4"><h3 className="font-semibold">{t.name}</h3><span className="num font-semibold text-gold">{t.result}</span></div><p className="mt-1 text-[13.5px] text-ink-2">{t.formula}</p><p className="num mt-0.5 break-words text-[13px] text-ink-3">= {t.values}</p><p className="mt-1 text-[13px] text-ink-2">{t.meaning}</p></li>)}</ol></Card>;
}
export function Risks({ risks }: { risks: Risk[] }) {
  const t = { high: ["높음", "bad"], mid: ["보통", "warn"], low: ["낮음", "neutral"] } as const;
  return risks.length ? <ul className="divide-y">{risks.map((r) => <li key={r.title} className="flex gap-3 py-3 first:pt-0 last:pb-0"><Badge tone={t[r.level][1]} className="h-6 shrink-0">{t[r.level][0]}</Badge><div><p className="text-sm font-semibold">{r.title}</p><p className="mt-0.5 text-sm text-ink-2">{r.detail}</p></div></li>)}</ul>
    : <p className="text-sm text-ink-2">자동 점검에서 발견된 위험 요소가 없습니다. 입력값에 없는 위험은 별도 실사가 필요합니다.</p>;
}
export const Missing = ({ href }: { href: string }) => <Notice tone="warn">저장된 프로젝트를 찾을 수 없습니다. 삭제되었거나 다른 기기에 저장된 프로젝트일 수 있습니다. <Link href={href} className="underline">새로 시작하기</Link></Notice>;
