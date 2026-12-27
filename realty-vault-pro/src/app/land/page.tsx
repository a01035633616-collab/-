"use client";
import { Plus, Search, Trash2 } from "lucide-react";
import Link from "next/link";
import { useMemo, useState } from "react";
import { HBars } from "@/components/charts";
import { NumField, type NumKind } from "@/components/num-field";
import { Group, Missing, ProjectBar, useLoaded } from "@/components/project";
import { Badge, Button, Card, DataTable, Input, Labeled, Notice, PageHead, Select, Tabs, TabsContent, TabsList, TabsTrigger, type Tone } from "@/components/ui";
import { apiPost } from "@/lib/api";
import { LAND_CHOICES, LAND_CRITERIA, LAND_GROUPS, PLAN_STATUS_LABEL, scoreLand, USER_SOURCE, type ChoiceKey, type Fact, type LandFacts, type Plan, type PlanStatus, type SourceStatus } from "@/lib/engine/land";
import { ZONES } from "@/lib/engine/zoning";
import { ARTIFACT } from "@/lib/platform";
import { LAND_DEMOS } from "@/lib/land-demo";
import type { Project } from "@/lib/projects";
import { dayKey } from "@/lib/study";
import { fmtNum, fmtPct } from "@/lib/units";

export default function Page() {
  const l = useLoaded("land");
  if (l.missing) return <Missing href="/land" />;
  return <Land key={l.key} project={l.project} />;
}
const ST: Record<SourceStatus, [string, Tone]> = { live: ["실데이터", "good"], demo: ["데모", "warn"], manual: ["직접 입력", "neutral"] };
const Origin = ({ f }: { f?: Fact<unknown> }) => (f ? <Badge tone={ST[f.status][1]}>{ST[f.status][0]}</Badge> : <Badge>미확인</Badge>);
const manual = <T,>(value: T, source = USER_SOURCE): Fact<T> => ({ value, status: "manual", source, asOf: dayKey() });

function Land({ project }: { project?: Extract<Project, { type: "land" }> }) {
  const [f, setF] = useState<LandFacts>(project?.data ?? { address: "" });
  const [addr, setAddr] = useState(project?.data.address ?? "");
  const [msg, setMsg] = useState<{ tone: "warn" | "bad"; text: string } | null>(null);
  const [sources, setSources] = useState<{ name: string; ok: boolean; message: string }[]>([]);
  const [busy, setBusy] = useState(false);
  const [rev, setRev] = useState(0);
  const r = useMemo(() => scoreLand(f), [f]);
  const any = r.factors.some((x) => x.fact) || !!f.greenbelt;
  const load = (x: LandFacts) => { setF(x); setAddr(x.address); setRev((n) => n + 1); };
  const search = async (e: React.FormEvent) => {
    e.preventDefault();
    if (addr.trim().length < 4) return setMsg({ tone: "bad", text: "주소나 지번을 4자 이상 입력하세요." });
    if (ARTIFACT) {
      setSources([]);
      if (addr.trim() !== f.address) load({ address: addr.trim() });
      return setMsg({ tone: "warn", text: "주소를 적용했습니다. 이 버전은 공공데이터를 자동으로 조회하지 않으므로, 토지이음 등에서 확인한 값을 조사 항목에 직접 입력하세요." });
    }
    setBusy(true); setMsg(null); setSources([]);
    const res = await apiPost<{ facts: LandFacts; sources: typeof sources }>("/api/land", { address: addr.trim() });
    setBusy(false);
    if (!res.ok) {
      // 이전 필지의 자료가 새 주소에 섞이지 않게 비웁니다.
      if (addr.trim() !== f.address) load({ address: addr.trim() });
      return setMsg({ tone: res.code === "not_configured" ? "warn" : "bad", text: res.error });
    }
    load(res.data.facts); setSources(res.data.sources);
  };
  const setFact = <K extends keyof LandFacts>(k: K, v: LandFacts[K] | undefined) => setF((s) => ({ ...s, address: s.address || addr.trim(), [k]: v }));
  const num = (k: "bcr" | "far" | "stationDistance" | "roadWidth" | "buildingAge" | "officialPrice", label: string, suffix: string, hint?: string, kind: NumKind = "number") => (
    <div key={k}><div className="flex justify-end"><Origin f={f[k]} /></div><NumField key={rev} className="-mt-5" label={label} kind={kind} suffix={suffix} hint={hint} value={f[k]?.value ?? NaN} onChange={(v) => setFact(k, Number.isFinite(v) && v >= 0 ? manual(v) : undefined)} /></div>);
  const choice = (k: ChoiceKey) => {
    const c = LAND_CHOICES[k], x = f[k], label = LAND_CRITERIA.find((y) => y.key === k)!.label;
    return (
      <div key={k}><div className="flex justify-end"><Origin f={x} /></div><Labeled label={label} className="-mt-5" hint={c.hint}><Select value={x?.value ?? ""} onChange={(e) => setFact(k, e.target.value ? manual(e.target.value, x?.status === "manual" ? x.source : USER_SOURCE) : undefined)}><option value="">미확인</option>{Object.entries(c.options).map(([v, [l]]) => <option key={v} value={v}>{l}</option>)}</Select></Labeled>
        {c.sourced && x?.status === "manual" && <Input className="mt-2" aria-label={`${label} 출처`} placeholder="출처 (공고번호·문서명). 없으면 점수에서 제외" maxLength={120} value={x.source === USER_SOURCE ? "" : x.source} onChange={(e) => setFact(k, { ...x, source: e.target.value || USER_SOURCE })} />}</div>);
  };
  return (
    <>
      <PageHead title="토지 개발 가능성 분석" desc="확인된 자료만으로 개발 잠재력을 평가합니다. 확인하지 못한 항목은 추정하지 않고 비워 둡니다." />
      <form onSubmit={search} className="mb-4 flex flex-wrap items-end gap-2 rounded-lg border bg-surface p-4">
        <Labeled label="주소 또는 지번" className="min-w-60 flex-1"><Input value={addr} onChange={(e) => setAddr(e.target.value)} placeholder="예: ○○시 ○○구 ○○동 123-4" maxLength={120} /></Labeled>
        <Button type="submit" variant="primary" disabled={busy}>{ARTIFACT ? "주소 적용" : <><Search />{busy ? "조회 중" : "공공데이터 조회"}</>}</Button>
        <div className="flex w-full flex-wrap items-center gap-2 text-[13px] text-ink-3">데모 필지로 보기:{LAND_DEMOS.map((d) => <Button key={d.name} size="sm" onClick={() => { load(d.facts); setMsg(null); setSources([]); }}>{d.name}</Button>)}</div>
      </form>
      {msg && <Notice tone={msg.tone} className="mb-4">{msg.text}{msg.tone === "warn" && <> {ARTIFACT ? <a href="https://www.eum.go.kr" target="_blank" rel="noreferrer" className="underline">토지이음 열기</a> : <Link href="/settings" className="underline">연결 상태 보기</Link>}</>}</Notice>}
      {sources.length > 0 && <Card title="데이터 연동 결과" className="mb-4"><DataTable head={["출처", "결과"]} rows={sources.map((s) => [s.name, <span key="m" className={s.ok ? "text-good" : "text-warn"}>{s.message}</span>])} /></Card>}
      {Object.values(f).some((x) => typeof x === "object" && x && "status" in x && x.status === "demo") && <Notice tone="warn" className="mb-4"><b>데모 데이터입니다.</b> 실재하지 않는 필지와 계획이며 기능 확인용으로만 쓰세요.</Notice>}
      <ProjectBar key={`bar-${rev}`} body={{ type: "land", data: f }} project={project} defaultName={f.address || "토지 개발 가능성 분석"} invalid={!any || !f.address} />
      <div className="grid items-start gap-4 lg:grid-cols-[23rem_minmax(0,1fr)]">
        <div className="rounded-lg border bg-surface">
          <Group title="규제·사업성">
            <div><div className="flex justify-end"><Origin f={f.zone} /></div><Labeled label="용도지역" className="-mt-5"><Select value={ZONES.find((z) => f.zone?.value.includes(z.name))?.name ?? ""} onChange={(e) => setFact("zone", e.target.value ? manual(e.target.value, "사용자 입력(토지이용계획확인서 확인 필요)") : undefined)}><option value="">미확인</option>{ZONES.map((z) => <option key={z.name}>{z.name}</option>)}</Select></Labeled></div>
            <div><div className="flex justify-end"><Origin f={f.greenbelt} /></div><Labeled label="개발제한구역" className="-mt-5"><Select value={f.greenbelt ? String(f.greenbelt.value) : ""} onChange={(e) => setFact("greenbelt", e.target.value ? manual(e.target.value === "true") : undefined)}><option value="">미확인</option><option value="false">해당 없음</option><option value="true">해당</option></Select></Labeled></div>
            {num("bcr", "건폐율 (조례·지구단위계획)", "%")}{num("far", "용적률 (조례·지구단위계획)", "%")}
            <div><div className="flex justify-end"><Origin f={f.regulations} /></div><Labeled label="환경·개발 규제 (쉼표로 구분)" className="-mt-5" hint={f.regulations ? undefined : "확인 결과 없으면 아래 버튼을 누르세요."}><Input key={rev} defaultValue={f.regulations?.value.join(", ") ?? ""} maxLength={200} onChange={(e) => { const v = e.target.value.split(",").map((x) => x.trim()).filter(Boolean); setFact("regulations", v.length ? manual(v) : undefined); }} /></Labeled>{!f.regulations && <Button size="sm" className="mt-2" onClick={() => setFact("regulations", manual<string[]>([]))}>저촉 규제 없음으로 확인</Button>}</div>
            {num("officialPrice", "공시지가", "원/㎡")}{choice("feasibility")}
          </Group>
          <Group title="입지·물리 조건">
            {num("stationDistance", "최근접 역까지 거리", "m")}{num("roadWidth", "접한 도로 폭", "m")}{num("buildingAge", "기존 건축물 경과연수", "년", "나대지는 0")}{choice("shape")}{choice("terrain")}{choice("neighbor")}{choice("adjacent")}
            <div><div className="flex justify-end"><Origin f={f.landUse} /></div><Labeled label="토지 이용 현황" className="-mt-5"><Input value={f.landUse?.value ?? ""} maxLength={100} onChange={(e) => setFact("landUse", e.target.value ? manual(e.target.value) : undefined)} /></Labeled></div>
          </Group>
          <Group title="행정 신호">{choice("studies")}{choice("infra")}{choice("cases")}<p className="text-[13px] text-ink-3">도시계획은 결과 아래 ‘주변 개발사업·도시계획’에 등록하세요.</p></Group>
        </div>
        <div className="min-w-0 space-y-4">
          <Card title="평가 결과">
            {!any ? <p className="text-sm text-ink-2">주소를 조회하거나 조사 항목을 입력하면 평가 결과가 표시됩니다.</p> : <>
              <div className="grid gap-5 sm:grid-cols-2">
                <div><p className="text-[13px] text-ink-3">개발 잠재력 점수</p><p className="num mt-1 text-4xl font-bold text-gold">{r.score == null ? "보류" : r.score}<span className="ml-2 text-base font-medium text-ink-2">{r.score != null && `/ 100 · ${r.grade}`}</span></p>
                  <p className="num mt-2 text-sm text-ink-2">자료 확보율 {fmtPct(r.completeness, 0)} · 가능한 범위 {r.range[0]}~{r.range[1]}점</p>{r.score == null && <p className="mt-1 text-[13px] text-ink-3">가중치 기준 자료가 40% 이상 모이면 점수를 계산합니다.</p>}</div>
                <div className="rounded-md bg-raised/60 p-3.5"><p className="text-sm font-semibold">실제 개발 확률: 산출하지 않음</p><p className="mt-1 text-[13px] leading-relaxed text-ink-2">점수는 입지와 규제 여건을 비교하는 지표입니다. 실제 개발 여부는 소유자의 의사, 인허가, 자금, 정책에 달려 있어 공개자료만으로 확률을 계산할 수 없습니다.</p></div>
              </div>
              <ul className="mt-5 grid gap-3 border-t pt-4 md:grid-cols-3">{r.groups.map((g) => <li key={g.id}><p className="text-sm font-semibold">{g.label}</p><p className="num mt-0.5 text-xl font-bold">{g.score ?? "보류"}{g.score != null && <span className="ml-1 text-sm font-medium text-ink-3">/ 100</span>}</p><p className="mt-0.5 text-[13px] text-ink-3">자료 {fmtPct(g.completeness, 0)} 확보. {LAND_GROUPS[g.id].note}</p></li>)}</ul>
              {r.capped && <Notice tone="bad" className="mt-4">{r.capped}</Notice>}
            </>}
          </Card>
          {any && <Tabs defaultValue="basis"><TabsList><TabsTrigger value="basis">평가 근거</TabsTrigger><TabsTrigger value="factor">긍정·부정 요인</TabsTrigger><TabsTrigger value="unc">불확실성·위험</TabsTrigger><TabsTrigger value="src">출처</TabsTrigger></TabsList>
            <TabsContent value="basis" className="space-y-4">
              <p className="text-[13px] leading-relaxed text-ink-3">배점은 통계로 추정한 값이 아니라 실무 검토에서 결과를 크게 좌우하는 순서로 정한 이 앱의 기준입니다. 확인하지 못한 항목은 0점으로 치지 않고 평균에서 뺍니다.</p>
              {r.groups.map((g) => <Card key={g.id} title={`${g.label} (배점 ${g.weight})`}><HBars max={100} rows={r.factors.filter((x) => x.group === g.id).map((x) => ({ label: x.label, value: x.score, display: x.score == null ? "제외" : `${Math.round(x.score)}점` }))} />
                <ul className="mt-5 divide-y border-t">{r.factors.filter((x) => x.group === g.id).map((x) => <li key={x.key} className="flex items-start justify-between gap-3 py-2.5 text-sm"><span><b className="font-medium">{x.label}</b> <span className="text-ink-3">배점 {x.weight}</span><span className="block text-ink-2">{x.reason}</span><span className="block text-[13px] text-ink-3">{LAND_CRITERIA.find((c) => c.key === x.key)!.why}</span></span><Origin f={x.fact} /></li>)}</ul></Card>)}
            </TabsContent>
            <TabsContent value="factor" className="grid gap-4 md:grid-cols-2"><Card title="긍정 요인"><Bullets xs={r.positives} none="65점 이상인 항목이 없습니다." /></Card><Card title="부정 요인"><Bullets xs={r.negatives} none="45점 미만인 항목이 없습니다." /></Card></TabsContent>
            <TabsContent value="unc" className="grid gap-4 md:grid-cols-2"><Card title="불확실성"><Bullets xs={r.uncertainties} none="확인하지 못한 항목이 없습니다." /></Card><Card title="개발사업 위험"><Bullets xs={r.risks} none="" /></Card></TabsContent>
            <TabsContent value="src"><Card><DataTable head={["항목", "구분", "출처", "기준일"]} rows={([["용도지역", f.zone], ["개발제한구역", f.greenbelt], ["건폐율", f.bcr], ["용적률", f.far], ["역 거리", f.stationDistance], ["접도 폭", f.roadWidth], ["주변 계획", f.plans], ["건축물 노후도", f.buildingAge], ["토지 이용", f.landUse], ["공시지가", f.officialPrice], ["실거래가", f.deals], ["규제", f.regulations], ...(Object.keys(LAND_CHOICES) as ChoiceKey[]).map((k) => [LAND_CRITERIA.find((c) => c.key === k)!.label, f[k]])] as [string, Fact<unknown> | undefined][]).map(([l, x]) => [l, <Origin key="o" f={x} />, x?.source ?? "—", x?.asOf ?? "—"])} /></Card></TabsContent></Tabs>}
          <Plans value={f.plans} onChange={(p) => setFact("plans", p)} />
          {f.deals && <Card title="인근 토지 실거래" action={<Origin f={f.deals} />}><DataTable head={["계약일", "구분", "면적", "단가"]} rows={f.deals.value.slice(0, 15).map((d) => [d.date, d.kind, `${fmtNum(d.area, 1)}㎡`, `${fmtNum(d.price / 1e4, 0)}만원/㎡`])} /></Card>}
        </div>
      </div>
    </>
  );
}
const Bullets = ({ xs, none }: { xs: string[]; none: string }) => (xs.length ? <ul className="list-disc space-y-2 pl-4 text-sm text-ink-2 marker:text-ink-3">{xs.map((x) => <li key={x}>{x}</li>)}</ul> : <p className="text-sm text-ink-3">{none}</p>);

function Plans({ value, onChange }: { value?: Fact<Plan[]>; onChange: (p: Fact<Plan[]> | undefined) => void }) {
  const [d, setD] = useState<Plan>({ name: "", status: "unverified", source: "", date: "" });
  const list = value?.value ?? [];
  const put = (xs: Plan[]) => onChange(xs.length ? { value: xs, status: value?.status === "demo" ? "demo" : "manual", source: "사용자 등록(개별 출처 참고)", asOf: dayKey() } : undefined);
  const tone = { confirmed: "good", in_review: "warn", reported: "neutral", unverified: "neutral" } as const;
  return (
    <Card title="주변 개발사업·도시계획" action={value && <Origin f={value} />}>
      <p className="mb-3 text-[13px] text-ink-3">고시·승인으로 확정된 계획만 온전히 점수에 반영합니다. 공식 발표가 없는 정보는 추론으로 표시하고 점수를 올리지도 내리지도 않습니다.</p>
      {!value && <Button size="sm" className="mb-4" onClick={() => onChange(manual<Plan[]>([]))}>확인 결과 계획 없음</Button>}{value && !list.length && <p className="mb-4 text-sm text-ink-2">계획이 없는 것으로 확인했습니다.<Button size="sm" variant="ghost" className="ml-2" onClick={() => onChange(undefined)}>취소</Button></p>}
      {list.length > 0 && <ul className="mb-4 divide-y">{list.map((p, i) => <li key={i} className="flex items-center gap-3 py-2.5 text-sm"><Badge tone={tone[p.status]}>{PLAN_STATUS_LABEL[p.status]}</Badge>{(p.status === "reported" || p.status === "unverified") && <Badge tone="warn">추론</Badge>}<span className="min-w-0 flex-1">{p.name}<span className="block text-[13px] text-ink-3">{p.source} · {p.date}</span></span><Button size="icon" variant="ghost" aria-label={`${p.name} 삭제`} onClick={() => put(list.filter((_, j) => j !== i))}><Trash2 /></Button></li>)}</ul>}
      <form className="grid gap-2.5 sm:grid-cols-2" onSubmit={(e) => { e.preventDefault(); put([...list, d]); setD({ name: "", status: "unverified", source: "", date: "" }); }}>
        <Labeled label="계획 이름"><Input required maxLength={80} value={d.name} onChange={(e) => setD({ ...d, name: e.target.value })} /></Labeled>
        <Labeled label="진행 단계"><Select value={d.status} onChange={(e) => setD({ ...d, status: e.target.value as PlanStatus })}>{Object.entries(PLAN_STATUS_LABEL).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</Select></Labeled>
        <Labeled label="출처 (고시번호·기관)"><Input required maxLength={120} value={d.source} onChange={(e) => setD({ ...d, source: e.target.value })} /></Labeled>
        <Labeled label="발표일"><Input required type="date" value={d.date} onChange={(e) => setD({ ...d, date: e.target.value })} /></Labeled>
        <Button type="submit" size="sm" className="sm:col-span-2 sm:justify-self-start"><Plus />계획 추가</Button>
      </form>
    </Card>
  );
}
