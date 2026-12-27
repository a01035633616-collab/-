"use client";
import { Plus, Trash2 } from "lucide-react";
import { useSearchParams } from "next/navigation";
import { useState } from "react";
import { NumField } from "@/components/num-field";
import { Missing, ProjectBar, useLoaded } from "@/components/project";
import { Button, Card, Input, Labeled, PageHead, StatStrip, Textarea } from "@/components/ui";
import { cn } from "@/lib/cn";
import { amSummary, emptyAm, emptySite, SITE_CHECKS, type AmAction, type AmForm, type Project, type SiteForm } from "@/lib/projects";
import { fmtMoney } from "@/lib/units";

export default function Page() {
  const type = useSearchParams().get("type");
  const site = useLoaded("site");
  const am = useLoaded("am");
  if (site.missing && am.missing) return <Missing href="/portfolio" />;
  if (am.project || (!site.project && type === "am")) return <Am key={am.key} project={am.project} />;
  return <Site key={site.key} project={site.project} />;
}
const RATE = [["good", "양호"], ["fair", "보통"], ["poor", "미흡"]] as const;

function Site({ project }: { project?: Extract<Project, { type: "site" }> }) {
  const [f, setF] = useState<SiteForm>(project?.data ?? emptySite());
  const on = (k: keyof SiteForm) => (e: { target: { value: string } }) => setF({ ...f, [k]: e.target.value });
  const area = (k: keyof SiteForm, l: string, ph: string) => <Labeled key={k} label={l}><Textarea maxLength={5000} value={f[k] as string} placeholder={ph} onChange={on(k)} /></Labeled>;
  return (
    <>
      <PageHead title="임장보고서" desc="현장에서 확인한 내용과 추정한 내용을 구분해 적으세요." />
      <ProjectBar body={{ type: "site", data: f }} project={project} defaultName={f.address ? `${f.address} 임장보고서` : "임장보고서"} />
      <div className="grid items-start gap-4 lg:grid-cols-2">
        <Card title="조사 개요"><div className="grid gap-3 sm:grid-cols-2"><Labeled label="주소" className="sm:col-span-2"><Input maxLength={120} value={f.address} onChange={on("address")} /></Labeled><Labeled label="방문일"><Input type="date" value={f.visitDate} onChange={on("visitDate")} /></Labeled><Labeled label="조사자"><Input maxLength={60} value={f.visitors} onChange={on("visitors")} /></Labeled><Labeled label="자산 유형"><Input maxLength={60} placeholder="예: 중형 오피스" value={f.assetType} onChange={on("assetType")} /></Labeled><Labeled label="조사 목적"><Input maxLength={120} placeholder="예: 매입 검토" value={f.purpose} onChange={on("purpose")} /></Labeled></div></Card>
        <Card title="현장 점검표"><ul className="divide-y">{SITE_CHECKS.map((c) => <li key={c} className="flex items-center justify-between gap-2 py-1.5 text-sm"><span>{c}</span><span role="group" aria-label={c} className="flex gap-1">{RATE.map(([v, l]) => <button key={v} type="button" aria-pressed={f.checks[c] === v} onClick={() => setF({ ...f, checks: { ...f.checks, [c]: f.checks[c] === v ? "none" : v } })} className={cn("h-9 rounded-md border px-3 text-[13px] text-ink-2", f.checks[c] === v && "border-gold bg-gold/10 text-gold")}>{l}</button>)}</span></li>)}</ul></Card>
        <Card title="현장 조사"><div className="grid gap-3">{area("access", "교통·접근성", "역·버스·간선도로까지의 거리와 보행 동선")}{area("surroundings", "주변 환경·상권", "업종 구성, 유동인구, 개발 현황")}{area("building", "건물 현황", "외관, 공용부, 설비, 주차")}{area("tenants", "임차 현황", "층별 임차인, 공실, 업종")}{area("rentSurvey", "임대료 조사", "조사처, 조사일, 층별 보증금·임대료·관리비")}</div></Card>
        <Card title="평가와 의견"><div className="grid gap-3">{area("positives", "강점", "가치에 도움이 되는 요인과 근거")}{area("negatives", "약점", "위험 요인과 추가 확인 사항")}{area("opinion", "종합 의견", "검토를 계속할지에 대한 판단과 조건")}</div></Card>
      </div>
    </>
  );
}
function Am({ project }: { project?: Extract<Project, { type: "am" }> }) {
  const [f, setF] = useState<AmForm>(project?.data ?? emptyAm());
  const on = (k: keyof AmForm) => (e: { target: { value: string } }) => setF({ ...f, [k]: e.target.value });
  const act = (n: number, p: Partial<AmAction>) => setF({ ...f, actions: f.actions.map((a, i) => (i === n ? { ...a, ...p } : a)) });
  const errNoi = !Number.isFinite(f.currentNoi) ? "숫자를 입력하세요." : undefined;
  const errCap = !(f.capRatePct > 0 && f.capRatePct <= 50) ? "0% 초과 50% 이하로 입력하세요." : undefined;
  const bad = (v: number) => (!Number.isFinite(v) ? "숫자를 입력하세요." : v < 0 ? "0 이상이어야 합니다." : undefined);
  const invalid = !!errNoi || !!errCap || f.actions.some((a) => bad(a.capex) || !Number.isFinite(a.noiDelta) || bad(a.months));
  const s = amSummary(f);
  const area = (k: "situation" | "diagnosis" | "strategy" | "plan" | "risks", l: string, ph: string) => <Labeled key={k} label={l}><Textarea maxLength={5000} value={f[k]} placeholder={ph} onChange={on(k)} /></Labeled>;
  return (
    <>
      <PageHead title="자산관리 개선 전략" desc="개선 과제별 CAPEX와 NOI 증가액으로 가치제고 효과를 계산합니다. 가치 상승분 = 연 NOI 증가액 ÷ Cap Rate" />
      <ProjectBar body={{ type: "am", data: f }} project={project} defaultName={f.asset ? `${f.asset} 개선 전략` : "자산관리 개선 전략"} invalid={invalid} />
      <div className="space-y-4">
        <Card title="대상 자산"><div className="grid gap-3 sm:grid-cols-3"><Labeled label="자산 이름"><Input maxLength={80} value={f.asset} onChange={on("asset")} /></Labeled><NumField label="현재 NOI (연)" kind="money" value={f.currentNoi} error={errNoi} onChange={(v) => setF({ ...f, currentNoi: v })} /><NumField label="적용 Cap Rate" kind="pct" value={f.capRatePct} error={errCap} onChange={(v) => setF({ ...f, capRatePct: v })} /></div></Card>
        {!invalid && <StatStrip items={[{ label: "현재 환원가치", value: fmtMoney(s.before) }, { label: "개선 후 환원가치", value: fmtMoney(s.after) }, { label: "총 CAPEX", value: fmtMoney(s.capex) }, { label: "순가치 창출", value: fmtMoney(s.net), tone: s.net >= 0 ? "good" : "bad", sub: "가치 상승분 − CAPEX" }]} />}
        <Card title="개선 과제" action={<Button size="sm" disabled={f.actions.length >= 15} onClick={() => setF({ ...f, actions: [...f.actions, { name: "", capex: 0, noiDelta: 0, months: 0, note: "" }] })}><Plus />과제 추가</Button>}>
          <ul className="divide-y">{f.actions.map((a, n) => <li key={n} className="grid gap-3 py-4 first:pt-0 last:pb-0 sm:grid-cols-2 lg:grid-cols-[1.4fr_1fr_1fr_.7fr_auto]"><Labeled label="과제 이름"><Input maxLength={80} placeholder="예: LED 교체, 1층 리테일 유치" value={a.name} onChange={(e) => act(n, { name: e.target.value })} /></Labeled><NumField label="CAPEX" kind="money" unit="만원" value={a.capex} error={bad(a.capex)} onChange={(v) => act(n, { capex: v })} /><NumField label="연 NOI 증가액" kind="money" unit="만원" value={a.noiDelta} error={Number.isFinite(a.noiDelta) ? undefined : "숫자를 입력하세요."} onChange={(v) => act(n, { noiDelta: v })} /><NumField label="소요기간" kind="months" value={a.months} error={bad(a.months)} onChange={(v) => act(n, { months: v })} />
            <Button size="icon" variant="ghost" className="self-end" aria-label={`과제 ${n + 1} 삭제`} disabled={f.actions.length === 1} onClick={() => setF({ ...f, actions: f.actions.filter((_, i) => i !== n) })}><Trash2 /></Button>
            {!invalid && <p className="num text-[13px] text-ink-2 sm:col-span-2 lg:col-span-5">가치 상승분 {fmtMoney(s.rows[n].uplift)}, 순가치 {fmtMoney(s.rows[n].net)}, 회수기간 {s.rows[n].payback == null ? "—" : `${s.rows[n].payback!.toFixed(1)}년`}</p>}</li>)}</ul>
        </Card>
        <Card title="전략 서술"><div className="grid gap-3 lg:grid-cols-2">{area("situation", "현황", "공실, 임대료 수준, 임차인 구성, 비용 구조")}{area("diagnosis", "문제 진단", "성과가 낮은 원인과 근거 자료")}{area("strategy", "개선 전략", "임대, 비용, 시설, 운영 측면의 방향")}{area("plan", "실행 계획", "담당, 일정, 예산, 점검 지표")}{area("risks", "위험과 대응", "공사 중 공실, 비용 초과 등")}</div></Card>
      </div>
    </>
  );
}
