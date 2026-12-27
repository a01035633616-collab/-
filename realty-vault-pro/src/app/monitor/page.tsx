"use client";
import { ExternalLink, Plus, RefreshCw, X } from "lucide-react";
import { useEffect, useState } from "react";
import { Badge, Button, Card, DataTable, Dialog, Empty, Input, Labeled, Notice, PageHead, Select, Textarea } from "@/components/ui";
import { apiPost, fetchStatus, type ApiStatus } from "@/lib/api";
import { cn } from "@/lib/cn";
import { CATEGORY_LABEL, CERTAINTY_LABEL, changeSummary, safeUrl, STAGES, type Certainty, type Notice as Item, type NoticeCategory, type NoticeInput, type Stage } from "@/lib/notices";
import { ARTIFACT } from "@/lib/platform";
import { useVault } from "@/lib/store";
import { dayKey } from "@/lib/study";

const LINKS: Record<NoticeCategory, [string, string]> = {
  plan: ["토지이음", "https://www.eum.go.kr"], greenbelt: ["국토교통부", "https://www.molit.go.kr"], gosi: ["대한민국 전자관보", "https://www.gwanbo.go.kr"],
  service: ["나라장터", "https://www.g2b.go.kr"], district: ["토지이음", "https://www.eum.go.kr"], infra: ["국토교통부", "https://www.molit.go.kr"],
};
const demo = (second: boolean): NoticeInput[] => [
  { key: "demo:1", region: "[데모] 가상시", category: "plan", title: "[데모] 가상시 도시관리계획 결정(변경) 열람공고", agency: "가상시청", summary: second ? "공람 기간을 14일에서 21일로 연장 (가상 사례)" : "공람 기간 14일 (가상 사례)", publishedAt: "2026-01-05", url: "", certainty: second ? "confirmed" : "in_progress", stage: second ? "위원회 심의" : "주민공람", origin: "demo" },
  { key: "demo:2", region: "[데모] 가상시", category: "service", title: "[데모] 가상역 일원 개발 기본구상 용역", agency: "가상시청", summary: "용역 발주는 사업 확정을 뜻하지 않습니다. (가상 사례)", publishedAt: "2026-01-12", url: "", stage: "용역 발주", certainty: "in_progress", origin: "demo" },
  ...(second ? [{ key: "demo:3", region: "[데모] 가상시", category: "infra" as const, title: "[데모] 가상 광역교통 개선대책 발표", agency: "가상부처", summary: "두 번째 수집에서 새로 발견된 정보 예시 (가상 사례)", publishedAt: "2026-02-01", url: "", certainty: "confirmed" as const, origin: "demo" as const }] : []),
];
const STATE = { new: ["신규", "gold"], changed: ["변경", "warn"], existing: ["기존", "neutral"] } as const;

export default function Monitor() {
  const s = useVault();
  const [region, setRegion] = useState("");
  const [status, setStatus] = useState<ApiStatus | null>(null);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{ tone: "neutral" | "warn" | "bad"; text: string } | null>(null);
  const [filter, setFilter] = useState<"all" | "new" | "changed" | "existing">("all");
  const [cat, setCat] = useState("all");
  const [add, setAdd] = useState(false);
  const [edit, setEdit] = useState<Item | null>(null);
  const old = (t: string) => Date.now() - Date.parse(t) > 30 * 864e5;
  useEffect(() => { void fetchStatus().then(setStatus); }, []);
  const report = (c: { added: number; changed: number; same: number }, extra = "") => setMsg({ tone: "neutral", text: `신규 ${c.added}건, 변경 ${c.changed}건, 기존 ${c.same}건입니다.${extra}` });
  const collect = async () => {
    setBusy(true);
    const r = await apiPost<{ items: NoticeInput[]; failed: string[] }>("/api/monitor", { regions: s.regions });
    setBusy(false);
    if (!r.ok) return setMsg({ tone: r.code === "not_configured" ? "warn" : "bad", text: r.error });
    report(s.ingest(r.data.items), r.data.failed.length ? ` 조회 실패: ${r.data.failed.join(", ")}` : "");
  };
  const list = s.notices.filter((n) => (filter === "all" || n.state === filter) && (cat === "all" || n.category === cat));
  const unread = s.notices.filter((n) => n.state !== "existing").length;
  return (
    <>
      <PageHead title="정책·개발 모니터링" desc="관심 지역의 고시·용역·사업 단계를 모아 신규·기존·변경으로 나눠 보여줍니다. 계속 감시하지는 않으며, 버튼을 누르거나 직접 등록할 때만 갱신됩니다.">
        <Button onClick={() => setAdd(true)}><Plus />직접 등록</Button><Button variant="primary" disabled={busy || !s.regions.length || (ARTIFACT && !status?.webSearch)} onClick={collect}><RefreshCw />{busy ? (ARTIFACT ? "검색 중 (1~2분)" : "수집 중") : ARTIFACT ? "AI로 웹 검색" : "지금 수집"}</Button>
      </PageHead>
      {msg && <Notice tone={msg.tone} className="mb-4">{msg.text}</Notice>}
      <div className="grid items-start gap-4 lg:grid-cols-[20rem_minmax(0,1fr)]">
        <div className="space-y-4">
          <Card title="관심 지역">
            <form className="flex gap-2" onSubmit={(e) => { e.preventDefault(); const r = region.trim(); if (r.length >= 2 && s.regions.length < 10) { s.addRegion(r); setRegion(""); } }}><Input value={region} onChange={(e) => setRegion(e.target.value)} placeholder="예: 성남시 분당구" aria-label="관심 지역 이름" maxLength={40} /><Button type="submit" disabled={region.trim().length < 2 || s.regions.length >= 10}>추가</Button></form>
            {s.regions.length ? <ul className="mt-3 flex flex-wrap gap-1.5">{s.regions.map((r) => <li key={r} className="flex h-9 items-center rounded-md bg-raised pl-3 text-sm">{r}<button type="button" aria-label={`${r} 삭제`} className="grid size-9 place-items-center text-ink-3 hover:text-ink" onClick={() => s.removeRegion(r)}><X className="size-3.5" /></button></li>)}</ul> : <p className="mt-3 text-[13px] text-ink-3">지역을 등록하면 수집할 수 있습니다. (최대 10개)</p>}
          </Card>
          <Card title="항목별 연동 상태" bodyClass="py-2 sm:py-2"><ul className="divide-y">{(Object.keys(CATEGORY_LABEL) as NoticeCategory[]).map((c) => { const on = ARTIFACT ? status?.webSearch : c === "service" && status?.dataGoKr; return (
            <li key={c} className="flex items-center justify-between gap-2 py-2.5 text-sm"><span>{CATEGORY_LABEL[c]}<a href={LINKS[c][1]} target="_blank" rel="noreferrer" className="flex items-center gap-1 text-[13px] text-ink-3 hover:text-gold">{LINKS[c][0]}<ExternalLink className="size-3" /></a></span><Badge tone={on ? "good" : "neutral"}>{ARTIFACT ? (on ? "AI 웹 검색" : "직접 등록") : on ? "버튼으로 수집" : c === "service" ? "API 키 필요" : "미연동"}</Badge></li>); })}</ul>
            <p className="border-t py-3 text-[13px] leading-relaxed text-ink-3">{ARTIFACT ? "AI가 웹에서 찾은 글이라 빠지거나 틀릴 수 있어 모두 ‘미확인’으로 표시합니다. 원문을 확인하세요. 변경 감지는 직접 등록한 항목에서만 됩니다." : "미연동 항목은 위 공식 사이트에서 확인한 뒤 직접 등록하세요. 수집은 버튼을 누를 때만 실행됩니다."}</p></Card>
        </div>
        <Card title={`수집 정보 ${list.length}건`} action={unread > 0 && <Button size="sm" variant="ghost" onClick={() => s.acknowledge()}>모두 확인</Button>}>
          <div className="mb-3 flex flex-wrap gap-2"><div role="group" aria-label="상태" className="flex gap-1">{(["all", "new", "changed", "existing"] as const).map((k) => <button key={k} type="button" aria-pressed={filter === k} onClick={() => setFilter(k)} className={cn("h-9 rounded-md border px-3 text-[13px] text-ink-2", filter === k && "border-gold text-gold")}>{k === "all" ? "전체" : STATE[k][0]}</button>)}</div>
            <Select aria-label="분류" className="h-9 w-auto" value={cat} onChange={(e) => setCat(e.target.value)}><option value="all">모든 분류</option>{Object.entries(CATEGORY_LABEL).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</Select></div>
          {list.length ? <ul className="divide-y">{list.map((n) => (
            <li key={n.id} className="py-4 first:pt-1"><div className="flex flex-wrap items-center gap-1.5"><Badge tone={STATE[n.state][1]}>{STATE[n.state][0]}</Badge>{n.origin === "demo" && <Badge tone="warn">데모</Badge>}{n.origin === "manual" && <Badge>직접 등록</Badge>}{n.origin === "web" && <Badge tone="warn">AI 웹 검색</Badge>}<Badge>{CATEGORY_LABEL[n.category]}</Badge>{n.stage && <Badge tone="gold">{n.stage}</Badge>}<Badge tone={n.certainty === "confirmed" ? "good" : "neutral"}>{CERTAINTY_LABEL[n.certainty]}</Badge></div>
              <p className="mt-2 font-medium">{n.title}</p>{n.summary && <p className="mt-0.5 text-sm text-ink-2">{n.summary}</p>}
              {changeSummary(n) && <p className="mt-2 text-sm"><b className="font-semibold text-warn">핵심 변경</b> {changeSummary(n)}</p>}
              {n.changes.length > 0 && <details className="mt-1.5" open={n.state === "changed" || undefined}><summary className="py-1 text-[13px] text-ink-3">이전 정보와 비교 ({n.changes.length}건)</summary><DataTable head={["변경 항목", "이전", "이후", "감지일"]} rows={n.changes.slice(0, 5).map((c) => [c.field, c.before || "—", c.after || "—", dayKey(c.at)])} /></details>}
              <p className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1 text-[13px] text-ink-3"><span>발표일 {n.publishedAt || "미상"}</span><span className={old(n.lastSeen) ? "text-warn" : undefined}>확인일 {dayKey(n.lastSeen)}{old(n.lastSeen) && " (30일 지남)"}</span><span>{n.agency}</span><span>{n.region}</span>{safeUrl(n.url) ? <a href={safeUrl(n.url)!} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 text-gold hover:underline">원문 보기<ExternalLink className="size-3" /></a> : <span>원문 주소 없음</span>}
                {n.origin !== "demo" && <button type="button" className="min-h-8 text-ink-2 hover:text-ink" onClick={() => setEdit(n)}>단계·내용 갱신</button>}{n.state !== "existing" && <button type="button" className="min-h-8 text-ink-2 hover:text-ink" onClick={() => s.acknowledge(n.id)}>확인</button>}<button type="button" className="min-h-8 text-ink-2 hover:text-bad" onClick={() => s.removeNotice(n.id)}>삭제</button></p></li>))}</ul>
            : <Empty action={!s.notices.length && <Button size="sm" onClick={() => report(s.ingest(demo(false)), " 데모를 한 번 더 불러오면 변경 감지를 볼 수 있습니다.")}>데모 정보로 기능 보기</Button>}>{s.notices.length ? "조건에 맞는 정보가 없습니다." : "수집한 정보가 없습니다. 지역을 수집하거나 직접 등록하세요."}</Empty>}
          {s.notices.some((n) => n.origin === "demo") && <div className="mt-3 flex gap-2 border-t pt-4"><Button size="sm" onClick={() => report(s.ingest(demo(true)))}>데모 다시 수집</Button><Button size="sm" variant="ghost" onClick={() => s.notices.filter((n) => n.origin === "demo").forEach((n) => s.removeNotice(n.id))}>데모 삭제</Button></div>}
        </Card>
      </div>
      <Dialog open={add} onOpenChange={setAdd} title="정보 직접 등록" description="같은 원문 주소로 다시 등록하면 달라진 내용을 변경 이력으로 남깁니다."><AddForm regions={s.regions} onAdd={(x) => { report(s.ingest([x])); setAdd(false); }} /></Dialog>
      <Dialog open={!!edit} onOpenChange={(o) => !o && setEdit(null)} title="단계·내용 갱신" description="원문에서 확인한 내용으로 고치면 이전 정보와 비교해 변경 이력에 남깁니다. 바뀐 것이 없으면 확인일만 갱신됩니다.">{edit && <UpdateForm item={edit} onSave={(x) => { report(s.ingest([x])); setEdit(null); }} />}</Dialog>
    </>
  );
}
function AddForm({ regions, onAdd }: { regions: string[]; onAdd: (n: NoticeInput) => void }) {
  const [f, setF] = useState({ region: regions[0] ?? "", category: "plan" as NoticeCategory, title: "", agency: "", summary: "", publishedAt: "", url: "", certainty: "unverified" as Certainty, stage: "" as Stage | "" });
  const [err, setErr] = useState("");
  const on = (k: keyof typeof f) => (e: { target: { value: string } }) => setF({ ...f, [k]: e.target.value });
  return (
    <form className="grid gap-3 sm:grid-cols-2" onSubmit={(e) => { e.preventDefault(); if (!safeUrl(f.url.trim())) return setErr("http:// 또는 https://로 시작하는 원문 주소를 입력하세요."); onAdd({ ...f, stage: f.stage || undefined, url: f.url.trim(), key: `manual:${f.url.trim()}`, origin: "manual" }); }}>
      <Labeled label="제목" className="sm:col-span-2"><Input required maxLength={200} value={f.title} onChange={on("title")} /></Labeled>
      <Labeled label="지역"><Input required maxLength={40} value={f.region} onChange={on("region")} /></Labeled><Labeled label="분류"><Select value={f.category} onChange={on("category")}>{Object.entries(CATEGORY_LABEL).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</Select></Labeled>
      <Labeled label="발표 기관"><Input required maxLength={60} value={f.agency} onChange={on("agency")} /></Labeled><Labeled label="발표일"><Input required type="date" value={f.publishedAt} onChange={on("publishedAt")} /></Labeled>
      <Labeled label="원문 주소" className="sm:col-span-2" error={err}><Input required type="url" maxLength={500} value={f.url} onChange={on("url")} /></Labeled>
      <Labeled label="행정 단계"><Select value={f.stage} onChange={on("stage")}><option value="">해당 없음</option>{STAGES.map((x) => <option key={x}>{x}</option>)}</Select></Labeled>
      <Labeled label="확인 상태"><Select value={f.certainty} onChange={on("certainty")}>{Object.entries(CERTAINTY_LABEL).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</Select></Labeled>
      <Labeled label="내용" className="sm:col-span-2"><Textarea maxLength={1000} value={f.summary} onChange={on("summary")} /></Labeled><Button type="submit" variant="primary" className="sm:col-span-2">등록</Button>
    </form>
  );
}

/** 자동 수집한 항목은 다음 수집 때 원문 값으로 덮이므로 단계만 고칩니다. */
function UpdateForm({ item, onSave }: { item: Item; onSave: (n: NoticeInput) => void }) {
  const { id: _i, state: _s, firstSeen: _f, lastSeen: _l, changes: _c, ...base } = item;
  const [f, setF] = useState<NoticeInput>(base), live = item.origin === "live";
  return (
    <form className="grid gap-3" onSubmit={(e) => { e.preventDefault(); onSave({ ...f, origin: live ? "live" : "manual" }); }}>
      <p className="text-sm font-medium">{item.title}</p>
      <Labeled label="행정 단계"><Select value={f.stage ?? ""} onChange={(e) => setF({ ...f, stage: (e.target.value || undefined) as Stage | undefined })}><option value="">해당 없음</option>{STAGES.map((x) => <option key={x}>{x}</option>)}</Select></Labeled>
      {!live && <><Labeled label="확인 상태"><Select value={f.certainty} onChange={(e) => setF({ ...f, certainty: e.target.value as Certainty })}>{Object.entries(CERTAINTY_LABEL).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</Select></Labeled>
        <Labeled label="발표일"><Input required type="date" value={f.publishedAt} onChange={(e) => setF({ ...f, publishedAt: e.target.value })} /></Labeled>
        <Labeled label="내용"><Textarea maxLength={1000} value={f.summary} onChange={(e) => setF({ ...f, summary: e.target.value })} /></Labeled></>}
      <Button type="submit" variant="primary">확인했음으로 저장</Button>
    </form>
  );
}
