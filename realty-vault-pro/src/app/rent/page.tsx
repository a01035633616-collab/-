"use client";
import { Copy, Plus, Trash2 } from "lucide-react";
import { useMemo, useState } from "react";
import { HBars } from "@/components/charts";
import { NumField } from "@/components/num-field";
import { Missing, ProjectBar, Risks, useLoaded } from "@/components/project";
import { Badge, Button, Card, DataTable, Input, Labeled, Notice, PageHead, StatStrip, type Tone } from "@/components/ui";
import { analyzeRent, validateRent, type Lease, type LeaseState, type RentRoll } from "@/lib/engine/rent";
import { emptyLease, sampleRent, type Project } from "@/lib/projects";
import { useVault } from "@/lib/store";
import { dayKey } from "@/lib/study";
import { fmtArea, fmtMoney, fmtNum, fmtPct, SQM_PER_PYEONG } from "@/lib/units";

export default function Page() {
  const l = useLoaded("rent");
  if (l.missing) return <Missing href="/rent" />;
  return <Rent key={l.key} project={l.project} />;
}
const ST: Record<LeaseState, [string, Tone]> = { active: ["임대 중", "good"], future: ["시작 전", "neutral"], expired: ["만기 지남", "warn"] };
let seq = 0;
const withKey = (l: Lease) => ({ key: ++seq, l });

function Rent({ project }: { project?: Extract<Project, { type: "rent" }> }) {
  const area = useVault((s) => s.settings.areaUnit);
  const [head, setHead] = useState<Omit<RentRoll, "leases">>(() => { const d = project?.data ?? sampleRent(dayKey()); return { asset: d.asset, asOf: d.asOf, totalArea: d.totalArea }; });
  const [items, setItems] = useState(() => (project?.data ?? sampleRent(dayKey())).leases.map(withKey));
  const data = useMemo<RentRoll>(() => ({ ...head, leases: items.map((x) => x.l) }), [head, items]);
  const errs = validateRent(data);
  const r = errs.length ? null : analyzeRent(data);
  const edit = (key: number, p: Partial<Lease>) => setItems((s) => s.map((x) => (x.key === key ? { key, l: { ...x.l, ...p } } : x)));
  const perArea = (perSqm: number | null) => (perSqm == null ? "—" : `${fmtNum(perSqm * (area === "평" ? SQM_PER_PYEONG : 1), 0)}원/${area}`);
  return (
    <>
      <PageHead title="임대차 현황 (렌트롤)" desc="임차인별 계약을 적으면 공실률, 평균 잔여 임대기간(WALE), 연도별 만기를 계산합니다. 처음 표시되는 값은 예시입니다." />
      <ProjectBar body={{ type: "rent", data }} project={project} defaultName={head.asset ? `${head.asset} 임대차 현황` : "임대차 현황"} invalid={errs.length > 0} />
      <div className="space-y-4">
        <Card title="자산"><div className="grid gap-3 sm:grid-cols-3"><Labeled label="자산 이름"><Input maxLength={80} value={head.asset} onChange={(e) => setHead({ ...head, asset: e.target.value })} /></Labeled><Labeled label="기준일"><Input type="date" value={head.asOf} onChange={(e) => setHead({ ...head, asOf: e.target.value })} /></Labeled><NumField label="전체 임대가능면적" kind="area" value={head.totalArea} onChange={(v) => setHead({ ...head, totalArea: v })} /></div></Card>
        {errs.length > 0 && <Notice tone="bad">{errs.slice(0, 5).map((e) => <p key={e}>{e}</p>)}</Notice>}
        {r && <StatStrip items={[{ label: "공실률", value: fmtPct(1 - r.occupancy, 1), sub: `공실 ${fmtArea(r.vacancyArea, area)}`, tone: r.occupancy >= 0.95 ? "good" : undefined }, { label: "WALE (임대료 기준)", value: r.waleRent == null ? "—" : `${r.waleRent.toFixed(2)}년`, sub: r.waleArea == null ? undefined : `면적 기준 ${r.waleArea.toFixed(2)}년`, tone: "gold" }, { label: "월 임대료 + 관리비", value: fmtMoney(r.rent + r.mgmt), sub: `평균 임대료 ${perArea(r.avgRentPerSqm)}` }, { label: "보증금 합계", value: fmtMoney(r.deposit) }]} />}
        <Card title={`임차인 ${items.length}곳`} action={<Button size="sm" disabled={items.length >= 60} onClick={() => setItems((s) => [...s, withKey(emptyLease(head.asOf))])}><Plus />임차인 추가</Button>}>
          <ul className="divide-y">{items.map(({ key, l }, n) => (
            <li key={key} aria-label={`임차인 ${n + 1}`} className="grid grid-cols-2 gap-3 py-4 first:pt-0 last:pb-0 lg:grid-cols-4">
              <Labeled label="임차인"><Input maxLength={60} value={l.tenant} onChange={(e) => edit(key, { tenant: e.target.value })} /></Labeled><Labeled label="층·호"><Input maxLength={30} value={l.floor} onChange={(e) => edit(key, { floor: e.target.value })} /></Labeled>
              <NumField label="임대면적" kind="area" value={l.area} onChange={(v) => edit(key, { area: v })} /><NumField label="보증금" kind="money" value={l.deposit} onChange={(v) => edit(key, { deposit: v })} />
              <NumField label="월 임대료" kind="money" unit="만원" value={l.rent} onChange={(v) => edit(key, { rent: v })} /><NumField label="월 관리비" kind="money" unit="만원" value={l.mgmt} onChange={(v) => edit(key, { mgmt: v })} />
              <Labeled label="계약 시작일"><Input type="date" value={l.start} onChange={(e) => edit(key, { start: e.target.value })} /></Labeled><Labeled label="만기일"><Input type="date" value={l.end} onChange={(e) => edit(key, { end: e.target.value })} /></Labeled>
              <div className="col-span-2 flex items-center justify-between gap-2 lg:col-span-4"><span className="num text-[13px] text-ink-2">{r && <><Badge tone={ST[r.rows[n].state][1]}>{ST[r.rows[n].state][0]}</Badge> {r.rows[n].left >= 0 ? `만기까지 ${fmtNum(r.rows[n].left)}일` : `만기 후 ${fmtNum(-r.rows[n].left)}일`}</>}</span>
                <span className="flex"><Button size="icon" variant="ghost" aria-label={`임차인 ${n + 1} 복사`} disabled={items.length >= 60} onClick={() => setItems((s) => [...s.slice(0, n + 1), withKey({ ...l }), ...s.slice(n + 1)])}><Copy /></Button><Button size="icon" variant="ghost" aria-label={`임차인 ${n + 1} 삭제`} onClick={() => setItems((s) => s.filter((x) => x.key !== key))}><Trash2 /></Button></span></div>
            </li>))}</ul>
        </Card>
        {r && <div className="grid items-start gap-4 lg:grid-cols-2">
          <Card title="연도별 만기 (월 임대료 비중)">{r.years.length ? <><HBars max={1} rows={r.years.map((y) => ({ label: `${y.year}년`, value: y.rentShare, display: fmtPct(y.rentShare, 1) }))} /><DataTable className="mt-4" head={["만기 연도", "계약", "면적", "월 임대료"]} rows={r.years.map((y) => [`${y.year}년`, `${y.count}건`, fmtArea(y.area, area), fmtMoney(y.rent)])} /></> : <p className="text-sm text-ink-2">기준일에 임대 중인 계약이 없습니다.</p>}</Card>
          <Card title="확인할 위험"><Risks risks={r.risks} /></Card>
        </div>}
      </div>
    </>
  );
}
