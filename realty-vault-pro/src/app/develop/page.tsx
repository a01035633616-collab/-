"use client";
import { useMemo, useState } from "react";
import { BarsChart, HBars, Heatmap, LinesChart, Tornado } from "@/components/charts";
import { NumField, type NumKind } from "@/components/num-field";
import { Adv, Group, Missing, ModeToggle, ProjectBar, Risks, Split, TraceList, useLoaded } from "@/components/project";
import { Button, Card, DataTable, Labeled, Notice, PageHead, Select, StatStrip, Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui";
import { cn } from "@/lib/cn";
import { analyzeDev, buildable, costRows, DEV_PRESETS, DEV_TYPE_LABEL, devSensitivity, devStress, devTornado, devTrace, normalizeDev, STRESS_DEFAULT, validateDev, type DevInput, type DevType, type StressSpec } from "@/lib/engine/dev";
import { ZONES } from "@/lib/engine/zoning";
import type { Project } from "@/lib/projects";
import { quarterly } from "@/lib/report";
import { useVault } from "@/lib/store";
import { fmtArea, fmtEok, fmtMoney, fmtNum, fmtPct, SQM_PER_PYEONG } from "@/lib/units";

export default function Page() {
  const l = useLoaded("dev");
  if (l.missing) return <Missing href="/develop" />;
  return <Develop key={l.key} project={l.project} />;
}
type NumKey = { [K in keyof DevInput]: DevInput[K] extends number ? K : never }[keyof DevInput];

function Develop({ project }: { project?: Extract<Project, { type: "dev" }> }) {
  const [i, setI] = useState<DevInput>(project ? normalizeDev(project.data) : DEV_PRESETS.apartment);
  const [ask, setAsk] = useState<DevType | null>(null);
  const [dirty, setDirty] = useState(!!project);
  const set = (p: Partial<DevInput>) => { setDirty(true); setI((s) => ({ ...s, ...p })); };
  const err = validateDev(i);
  const n = Object.keys(err).length;
  const f = (k: NumKey, label: string, kind: NumKind, hint?: string) => <NumField key={k} label={label} kind={kind} value={i[k]} error={err[k]} hint={hint} onChange={(v) => set({ [k]: v })} unit={kind === "rate" ? "만원" : undefined} />;
  const e = (...ks: (keyof DevInput)[]) => ks.filter((k) => err[k]).length;
  const pick = (t: DevType) => { if (t === i.type) return; if (dirty) setAsk(t); else setI(DEV_PRESETS[t]); };
  const presale = i.revenueMode === "presale";
  const zone = ZONES.find((z) => z.name === i.zone);
  const auto = i.financeMode === "auto";
  const input = (
    <div className="rounded-lg border bg-surface">
      <Group title="토지·건축" errors={e("siteArea", "landPrice", "landTaxPct", "landExtraPct", "bcrPct", "farPct", "gfaAbove", "gfaBelow")}>
        {f("siteArea", "토지면적", "area")}{f("landPrice", "토지 매입비", "money")}
        <Labeled label="용도지역" hint={zone && `시행령 상한: 건폐율 ${zone.bcr}%, 용적률 ${zone.farMax}%. 지자체 조례로 더 낮을 수 있음`}><Select value={i.zone} onChange={(x) => set({ zone: x.target.value })}>{ZONES.map((z) => <option key={z.name}>{z.name}</option>)}</Select></Labeled>
        {f("farPct", "용적률", "pct", "조례나 지구단위계획에서 확인한 값으로 수정")}
        <div>{f("gfaAbove", "지상 연면적", "area")}<button type="button" className="mt-1.5 min-h-8 text-[13px] text-gold underline-offset-2 hover:underline" onClick={() => set({ gfaAbove: (i.siteArea * i.farPct) / 100 })}>토지면적 × 용적률로 채우기</button></div>
        {f("gfaBelow", "지하 연면적", "area")}
        <Adv errors={e("bcrPct", "landTaxPct", "landExtraPct")} summary={`건폐율 ${fmtNum(i.bcrPct)}%, 취득세율 ${fmtNum(i.landTaxPct)}%`}>{f("bcrPct", "건폐율", "pct")}{f("landTaxPct", "취득세율 등", "pct", "일반 4.6%. 지역·취득 주체에 따른 중과는 직접 확인해 수정")}{f("landExtraPct", "토지 부대비용률", "pct", "중개·법무·감정 등, 매입비 대비")}</Adv>
      </Group>
      <Group title={presale ? "분양" : "매각"} errors={e("salesArea", "salesPricePerPy", "sellThroughPct", "stabilizedNoi", "exitCapPct")}>
        <Labeled label="수익 방식"><Select value={i.revenueMode} onChange={(x) => set({ revenueMode: x.target.value as DevInput["revenueMode"] })}><option value="presale">선분양 (호실별 분양)</option><option value="exit">준공 후 통매각</option></Select></Labeled>
        {f("salesArea", presale ? "분양면적" : "임대면적", "area", "전용+공용 기준. 총연면적과 다릅니다.")}
        {presale ? <>{f("salesPricePerPy", "분양가격", "rate")}{f("sellThroughPct", "준공까지 분양률", "pct")}</> : <>{f("stabilizedNoi", "안정화 NOI (연)", "money")}{f("exitCapPct", "매각 Cap Rate", "pct")}</>}
      </Group>
      <Group title="사업비" errors={e("constructionPerPy", "belowPerPy", "designCost", "permitCost", "demolitionCost", "supervisionCost", "levyCost", "marketingPct", "trustCost", "otherCost", "contingencyPct")}>
        {f("constructionPerPy", i.belowPerPy > 0 ? "지상 공사비" : "공사비", "rate", i.belowPerPy > 0 ? "지상 연면적 기준" : "지하를 포함한 총연면적 기준")}
        <Adv errors={e("belowPerPy", "designCost", "permitCost", "demolitionCost", "supervisionCost", "levyCost", "marketingPct", "trustCost", "otherCost", "contingencyPct")} summary="간접비·예비비">
          {f("belowPerPy", "지하 공사비", "rate", "0이면 지상과 같은 단가")}{f("designCost", "설계비", "money")}{f("permitCost", "인허가 비용", "money")}{f("demolitionCost", "철거비", "money")}{f("supervisionCost", "감리비", "money")}{f("levyCost", "각종 부담금", "money", "광역교통·학교용지·상하수도 등. 지역별로 확인")}
          {f("marketingPct", "마케팅비 (매출 대비)", "pct")}{f("trustCost", "신탁·관리 보수", "money")}{f("otherCost", "기타 사업비", "money")}{f("contingencyPct", "예비비율", "pct", "공사·설계·인허가·철거·감리·기타비 기준")}</Adv>
      </Group>
      <Group title="자금조달" errors={e("equity", "loanLimit", "loanRatePct", "loanFeePct", "manualFinanceCost", "bridgeLimit", "bridgeRatePct", "bridgeFeePct", "mezzLimit", "mezzRatePct", "juniorLimit", "juniorRatePct", "subFeePct")}>
        {f("equity", "자기자본", "money")}{f("loanLimit", "본PF 한도 (선순위)", "money")}{auto && f("loanRatePct", "본PF 금리(연)", "pct")}
        <Adv errors={e("loanFeePct", "manualFinanceCost", "bridgeLimit", "bridgeRatePct", "bridgeFeePct", "mezzLimit", "mezzRatePct", "juniorLimit", "juniorRatePct", "subFeePct")} summary={i.bridgeLimit + i.mezzLimit + i.juniorLimit > 0 ? "브릿지·중후순위 사용" : "브릿지론·중후순위 없음"}>
          <Labeled label="금융비용 계산"><Select value={i.financeMode} onChange={(x) => set({ financeMode: x.target.value as DevInput["financeMode"] })}><option value="auto">월별 잔액으로 자동 계산</option><option value="manual">금액 직접 입력</option></Select></Labeled>
          {auto ? f("loanFeePct", "본PF 수수료율", "pct", "약정한도 기준") : f("manualFinanceCost", "총금융비용", "money", "사업기간에 균등 배분")}
          {f("bridgeLimit", "브릿지론 한도", "money", "토지 매입부터 착공까지 쓰고 본PF로 갚음. 0이면 처음부터 본PF 사용")}{auto && i.bridgeLimit > 0 && <>{f("bridgeRatePct", "브릿지론 금리(연)", "pct")}{f("bridgeFeePct", "브릿지론 수수료율", "pct")}</>}
          {f("mezzLimit", "중순위 한도", "money")}{auto && i.mezzLimit > 0 && f("mezzRatePct", "중순위 금리(연)", "pct")}{f("juniorLimit", "후순위 한도", "money")}{auto && i.juniorLimit > 0 && f("juniorRatePct", "후순위 금리(연)", "pct")}{auto && i.mezzLimit + i.juniorLimit > 0 && f("subFeePct", "중·후순위 수수료율", "pct")}</Adv>
      </Group>
      <Group title="사업 일정" errors={e("preMonths", "buildMonths", "salesStart", "salesMonths", "contractPct", "middlePct", "middleCount", "closingLag")}>
        {f("preMonths", "착공 전 준비기간", "months")}{f("buildMonths", "공사기간", "months")}
        <Adv errors={e("salesStart", "salesMonths", "contractPct", "middlePct", "middleCount", "closingLag")} summary={presale ? `계약금 ${fmtNum(i.contractPct)}% · 중도금 ${fmtNum(i.middlePct)}% · 잔금 ${fmtNum(100 - i.contractPct - i.middlePct)}%` : "공사비 집행·매각 시점"}>
          <Labeled label="공사비 집행" hint="S곡선은 초반과 막바지에 적고 중간에 몰립니다."><Select value={i.curve} onChange={(x) => set({ curve: x.target.value as DevInput["curve"] })}><option value="even">매월 균등</option><option value="s">S곡선</option></Select></Labeled>
          {presale && <>{f("salesStart", "분양 개시 (착공 후)", "months")}{f("salesMonths", "분양 소진기간", "months")}{f("contractPct", "계약금 비율", "pct")}{f("middlePct", "중도금 비율", "pct", `잔금 ${fmtNum(100 - i.contractPct - i.middlePct)}%`)}<NumField label="중도금 횟수" kind="number" suffix="회" value={i.middleCount} error={err.middleCount} hint="준공 전까지 남은 기간이 짧으면 자동으로 줄어듭니다." onChange={(v) => set({ middleCount: v })} /></>}
          {f("closingLag", presale ? "준공 후 잔금 입금" : "준공 후 매각대금 입금", "months", "0이면 준공하는 달에 입금")}</Adv>
      </Group>
    </div>
  );
  return (
    <>
      <PageHead title="개발사업 수지분석" desc="유형을 고르면 연습용 예시값이 채워집니다. 실제 시세나 견적이 아니므로 검토할 때는 모두 바꿔 입력하세요."><ModeToggle /></PageHead>
      <div role="group" aria-label="개발 유형" className="mb-4 grid grid-cols-3 gap-1.5 sm:flex">{(Object.keys(DEV_TYPE_LABEL) as DevType[]).map((t) => <button key={t} type="button" aria-pressed={i.type === t} onClick={() => pick(t)} className={cn("h-10 rounded-md border px-4 text-sm text-ink-2 hover:bg-raised", i.type === t && "border-gold bg-gold/10 font-semibold text-gold")}>{DEV_TYPE_LABEL[t]}</button>)}</div>
      {ask && <Notice tone="warn" className="mb-4 flex flex-wrap items-center justify-between gap-3"><span>{DEV_TYPE_LABEL[ask]} 유형으로 바꿉니다. 지금 입력한 값을 유지할까요?</span><span className="flex gap-2"><Button size="sm" onClick={() => { set({ type: ask }); setAsk(null); }}>입력값 유지</Button><Button size="sm" onClick={() => { setI(DEV_PRESETS[ask]); setAsk(null); }}>예시값으로 바꾸기</Button></span></Notice>}
      <ProjectBar body={{ type: "dev", data: i }} project={project} defaultName={`${DEV_TYPE_LABEL[i.type]} 개발 수지분석`} invalid={n > 0} />
      <Split errors={n} input={input} result={n === 0 ? <Result i={i} /> : null} />
    </>
  );
}

function Result({ i }: { i: DevInput }) {
  const area = useVault((s) => s.settings.areaUnit);
  const r = useMemo(() => analyzeDev(i), [i]);
  const grid = useMemo(() => devSensitivity(i), [i]);
  const tor = useMemo(() => devTornado(i), [i]);
  const q = useMemo(() => quarterly(r.months), [r]);
  const presale = i.revenueMode === "presale";
  const c = r.costs;
  const b = useMemo(() => buildable(i), [i]);
  const share = (v: number) => fmtPct(v / r.totalCost, 1);
  const costs = costRows(r);
  const u = area === "평" ? 1 : SQM_PER_PYEONG;
  return (
    <div className="space-y-4">
      {r.warnings.map((w) => <Notice key={w} tone="warn">{w}</Notice>)}
      <StatStrip items={[
        { label: presale ? "총분양수익" : "예상 매각가", value: fmtMoney(r.revenue) }, { label: "총사업비", value: fmtMoney(r.totalCost) },
        { label: "사업이익 (세전)", value: fmtMoney(r.profit), tone: r.profit >= 0 ? "good" : "bad" }, { label: "사업수익률", value: fmtPct(r.marginOnRevenue, 1), sub: `매출 대비 · 사업비 대비 ${fmtPct(r.marginOnCost, 1)}`, tone: r.profit >= 0 ? "good" : "bad" },
        { label: "자기자본수익률", value: fmtPct(r.roe, 1), sub: `누적 · IRR ${fmtPct(r.equityIrr, 1)}` },
        presale ? { label: "손익분기 분양가", value: r.breakEvenPricePerPy == null ? "—" : `${fmtNum(r.breakEvenPricePerPy / u / 1e4, 0)}만원/${area}`, sub: r.breakEvenPricePerPy == null ? undefined : `현재가의 ${fmtPct(r.breakEvenPricePerPy / i.salesPricePerPy, 0)}` } : { label: "손익분기 매각가", value: fmtMoney(r.breakEvenExitValue) },
        { label: "최대 대출잔액", value: fmtMoney(r.peakLoan), sub: r.peakBridge > 0 ? `브릿지 최대 ${fmtMoney(r.peakBridge)}` : `자기자본비율 ${fmtPct(i.equity / r.totalCost, 1)}` }, { label: "최대 자금 부족액", value: r.funding.shortfall > 0 ? fmtMoney(r.funding.shortfall) : "없음", tone: r.funding.shortfall > 0 ? "bad" : "good", sub: presale ? r.breakEvenSellThrough == null ? "100% 분양해도 손실" : `손익분기 분양률 ${fmtPct(r.breakEvenSellThrough, 1)}` : undefined },
      ]} />
      <Tabs defaultValue="cost">
        <TabsList><TabsTrigger value="cost">사업비</TabsTrigger><TabsTrigger value="fund">자금조달</TabsTrigger><TabsTrigger value="cash">현금흐름</TabsTrigger><TabsTrigger value="sens">민감도</TabsTrigger><TabsTrigger value="stress">위험 시뮬레이션</TabsTrigger><TabsTrigger value="trace">계산 근거</TabsTrigger><TabsTrigger value="risk">위험 요소</TabsTrigger></TabsList>
        <TabsContent value="cost" className="space-y-4">
          <Card title="총사업비 구성"><HBars rows={[...costs].sort((a, b) => b[1] - a[1]).map(([label, v]) => ({ label, value: v, display: `${fmtEok(v)}억 (${share(v)})` }))} /></Card>
          <Card title="건축 가능 규모 검토"><DataTable head={["항목", "값", "설명"]} rows={[["최대 건축면적", fmtArea(b.footprint, area), `토지면적 × 건폐율 ${fmtNum(i.bcrPct)}%`], ["최대 지상 연면적", fmtArea(b.maxAbove, area), `토지면적 × 용적률 ${fmtNum(i.farPct)}%`], ["계획 용적률", `${fmtNum(r.actualFarPct, 1)}%`, `지상 연면적 ${fmtArea(i.gfaAbove, area)} ÷ 토지면적. 지하는 제외`], [b.spare >= -0.01 ? "남는 용적" : "초과 용적", fmtArea(Math.abs(b.spare), area), b.spare >= -0.01 ? "더 지을 수 있는 지상 연면적" : "계획을 줄이거나 용적률 근거가 필요"], ["최소 지상 층수", b.minFloors == null ? "—" : `${b.minFloors}층`, "건폐율을 모두 썼을 때"], ["지하 비중", fmtPct(b.belowShare, 1), `총연면적 ${fmtArea(r.totalGfa, area)} 중`], [presale ? "분양면적 비율" : "임대면적 비율", fmtPct(b.efficiency, 1), "총연면적 대비"]]} /><p className="mt-3 text-[13px] text-ink-3">높이 제한, 일조권 사선, 주차 대수, 지구단위계획은 반영하지 않은 산술 검토입니다. 실제 규모는 건축사의 가설계로 확인하세요.</p></Card>
        </TabsContent>
        <TabsContent value="fund" className="space-y-4">
          <Card title="자금조달 구조"><HBars max={r.totalCost} rows={([["자기자본", r.funding.equity, "var(--c1)"], ["대출", r.funding.loan, "var(--c2)"], ["분양수입 충당", r.funding.receipts, "var(--c3)"], ["부족자금", r.funding.shortfall, "var(--c4)"]] as const).filter(([, v]) => v > 1).map(([label, value, color]) => ({ label, value, color, display: `${fmtEok(value)}억 (${share(value)})` }))} /><p className="mt-4 text-[13px] text-ink-3">대출은 누적 인출액이며(브릿지론 차환 제외) 최대 잔액과 다를 수 있습니다. 비용은 분양수입, 자기자본, 대출 순으로 충당합니다.</p></Card>
          <Card title="대출 잔액 추이 (억원)"><LinesChart data={r.months.map((m) => ({ m: `${m.month}개월`, br: m.bridge / 1e8, se: m.senior / 1e8, me: m.mezz / 1e8, ju: m.junior / 1e8 }))} x="m" series={[...(i.bridgeLimit > 0 ? [{ key: "br", name: "브릿지론", color: "var(--c1)" }] : []), { key: "se", name: "선순위", color: "var(--c2)" }, ...(i.mezzLimit > 0 ? [{ key: "me", name: "중순위", color: "var(--c3)" }] : []), ...(i.juniorLimit > 0 ? [{ key: "ju", name: "후순위", color: "var(--c4)" }] : [])]} format={(v) => fmtNum(v, 0)} /></Card>
          <Card title="대출별 정리"><DataTable head={["구분", "한도", "최대 잔액", "이자 합계"]} rows={([["브릿지론", i.bridgeLimit, "bridge"], ["본PF 선순위", i.loanLimit, "senior"], ["본PF 중순위", i.mezzLimit, "mezz"], ["본PF 후순위", i.juniorLimit, "junior"]] as const).filter(([, lim]) => lim > 0).map(([l, lim, k]) => [l, fmtMoney(lim), fmtMoney(Math.max(...r.months.map((m) => m[k]))), i.financeMode === "auto" ? fmtMoney(r.interestBy[k]) : "—"])} /><p className="mt-3 text-[13px] text-ink-3">본PF는 후순위부터 인출하고 선순위부터 갚는다고 가정했습니다. 실제 순서는 대출약정에 따릅니다.</p></Card>
        </TabsContent>
        <TabsContent value="cash" className="space-y-4">
          <Card title="분기별 수입과 지출 (억원)"><BarsChart data={q.map((x) => ({ q: x.label, in: x.revenue / 1e8, out: -(x.land + x.construction + x.soft + x.finance) / 1e8 }))} x="q" stacked zero series={[{ key: "in", name: "수입", color: "var(--c1)" }, { key: "out", name: "지출", color: "var(--c2)" }]} format={(v) => fmtNum(v, 0)} height={280} /></Card>
          <Card title="사업 일정별 자금수지 (억원)"><DataTable head={["분기", "수입", "토지비", "공사비", "기타", "금융비", "자기자본 투입", "대출 잔액"]} rows={q.map((x) => [x.label, fmtEok(x.revenue), fmtEok(x.land), fmtEok(x.construction), fmtEok(x.soft), fmtEok(x.finance), fmtEok(x.equityIn), fmtEok(x.loanBalance)])} /></Card>
        </TabsContent>
        <TabsContent value="sens" className="space-y-4">
          <Card title="사업이익 민감도 (억원)"><Heatmap grid={grid} format={(v) => fmtEok(v, 0)} threshold={0} /><p className="mt-3 text-[13px] text-ink-3">금색은 이익, 파란색은 손실입니다. 테두리 칸이 현재 가정입니다.</p></Card>
          <Card title="변수별 사업이익 영향"><Tornado rows={tor} base={r.profit} format={(v) => `${fmtEok(v, 0)}억`} /></Card>
        </TabsContent>
        <TabsContent value="stress"><Stress i={i} /></TabsContent>
        <TabsContent value="trace"><TraceList title="공식과 계산 과정" rows={devTrace(i, r)} /></TabsContent>
        <TabsContent value="risk"><Card title="사업 위험 요소"><Risks risks={r.risks} /></Card></TabsContent>
      </Tabs>
      <p className="text-[13px] text-ink-3">세전 분석이며 법인세와 부가가치세는 반영하지 않았습니다. 분양 중도금은 계약 다음 달부터 준공 전까지 최대 {i.middleCount}회로 나눠 들어온다고 가정합니다.</p>
    </div>
  );
}

const SPEC: [keyof StressSpec, string, string][] = [["cost", "공사비 상승", "%"], ["price", "가격 하락", "%"], ["unsold", "분양률 하락", "%p"], ["rate", "금리 상승", "%p"], ["permit", "인허가 지연", "개월"], ["completion", "준공 지연", "개월"]];
function Stress({ i }: { i: DevInput }) {
  const [d, setD] = useState(STRESS_DEFAULT);
  const rows = useMemo(() => devStress(i, d), [i, d]);
  const diff = (v: number, bad: boolean) => (Math.abs(v) < 1e4 ? "변화 없음" : <span className={bad ? "text-bad" : "text-good"}>{v > 0 ? "+" : "−"}{fmtMoney(Math.abs(v))}</span>);
  return (
    <Card title="위험이 생기면 이익과 자금은 어떻게 바뀌나">
      <div className="mb-4 grid grid-cols-2 gap-3 sm:grid-cols-3">{SPEC.filter(([k]) => (k !== "unsold" || i.revenueMode === "presale") && (k !== "rate" || i.financeMode === "auto")).map(([k, l, u]) => <NumField key={k} label={l} kind="number" suffix={u} value={d[k]} onChange={(v) => { if (Number.isFinite(v) && v >= 0 && v <= 100) setD({ ...d, [k]: u === "개월" ? Math.min(36, Math.round(v)) : v }); }} />)}</div>
      <DataTable head={["상황", "사업이익", "이익 변화", "자금 부족액", "부족액 변화", "미상환 대출"]} rows={rows.map((x) => [<span key="n">{x.name}<span className="block text-xs text-ink-3">{x.change}</span></span>, <span key="p" className={x.profit < 0 ? "text-bad" : undefined}>{fmtMoney(x.profit)}</span>, diff(x.dProfit, x.dProfit < 0), x.shortfall > 0 ? fmtMoney(x.shortfall) : "없음", diff(x.dShortfall, x.dShortfall > 0), x.endLoan > 1 ? fmtMoney(x.endLoan) : "없음"])} />
      <p className="mt-3 text-[13px] text-ink-3">자금 부족액은 자기자본과 대출 한도로 메우지 못한 금액입니다. 지연은 이자와 자금 투입 시점에만 반영하고 물가상승과 지체상금은 제외했습니다. 팔리지 않은 물량의 가치는 0으로 봅니다.</p>
    </Card>
  );
}
