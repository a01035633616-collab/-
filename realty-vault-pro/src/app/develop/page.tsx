"use client";
import { useMemo, useState } from "react";
import { BarsChart, HBars, Heatmap, LinesChart, Tornado } from "@/components/charts";
import { NumField, type NumKind } from "@/components/num-field";
import { Group, Missing, ProjectBar, Risks, Split, useLoaded } from "@/components/project";
import { Button, Card, DataTable, Labeled, Notice, PageHead, Select, StatStrip, Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui";
import { cn } from "@/lib/cn";
import { analyzeDev, DEV_PRESETS, DEV_TYPE_LABEL, devSensitivity, devTornado, validateDev, type DevInput, type DevType } from "@/lib/engine/dev";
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
  const [i, setI] = useState<DevInput>(project ? { ...DEV_PRESETS[project.data.type], ...project.data } : DEV_PRESETS.apartment);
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
  const input = (
    <div className="rounded-lg border bg-surface">
      <Group title="토지·건축" errors={e("siteArea", "landPrice", "landTaxPct", "bcrPct", "farPct", "gfaAbove", "gfaBelow")}>
        {f("siteArea", "토지면적", "area")}{f("landPrice", "토지 매입비", "money")}{f("landTaxPct", "취득세율 등", "pct", "일반 4.6%. 중과 여부 확인")}
        <Labeled label="용도지역" hint={zone && `시행령 상한: 건폐율 ${zone.bcr}%, 용적률 ${zone.farMax}%`}><Select value={i.zone} onChange={(x) => set({ zone: x.target.value })}>{ZONES.map((z) => <option key={z.name}>{z.name}</option>)}</Select></Labeled>
        {f("bcrPct", "건폐율", "pct")}{f("farPct", "용적률", "pct")}
        <div>{f("gfaAbove", "지상 연면적", "area")}<button type="button" className="mt-1.5 min-h-8 text-[13px] text-gold underline-offset-2 hover:underline" onClick={() => set({ gfaAbove: (i.siteArea * i.farPct) / 100 })}>토지면적 × 용적률로 채우기</button></div>
        {f("gfaBelow", "지하 연면적", "area")}
      </Group>
      <Group title={presale ? "분양" : "매각"} errors={e("salesArea", "salesPricePerPy", "sellThroughPct", "stabilizedNoi", "exitCapPct")}>
        <Labeled label="수익 방식"><Select value={i.revenueMode} onChange={(x) => set({ revenueMode: x.target.value as DevInput["revenueMode"] })}><option value="presale">선분양 (호실별 분양)</option><option value="exit">준공 후 통매각</option></Select></Labeled>
        {f("salesArea", presale ? "분양면적" : "임대면적", "area")}
        {presale ? <>{f("salesPricePerPy", "분양가격", "rate")}{f("sellThroughPct", "준공까지 분양률", "pct")}</> : <>{f("stabilizedNoi", "안정화 NOI (연)", "money")}{f("exitCapPct", "매각 Cap Rate", "pct")}</>}
      </Group>
      <Group title="사업비" errors={e("constructionPerPy", "designCost", "permitCost", "marketingPct", "otherCost", "contingencyPct")}>
        {f("constructionPerPy", "공사비", "rate", "지하를 포함한 총연면적 기준")}{f("designCost", "설계비", "money")}{f("permitCost", "인허가 비용", "money")}{f("marketingPct", "마케팅비 (매출 대비)", "pct")}{f("otherCost", "기타 사업비", "money")}{f("contingencyPct", "예비비율", "pct", "공사·설계·인허가·기타비 기준")}
      </Group>
      <Group title="자금조달" errors={e("equity", "loanLimit", "loanRatePct", "loanFeePct", "manualFinanceCost")}>
        {f("equity", "자기자본", "money")}{f("loanLimit", "PF 약정한도", "money")}
        <Labeled label="금융비용 계산"><Select value={i.financeMode} onChange={(x) => set({ financeMode: x.target.value as DevInput["financeMode"] })}><option value="auto">월별 잔액으로 자동 계산</option><option value="manual">금액 직접 입력</option></Select></Labeled>
        {i.financeMode === "auto" ? <>{f("loanRatePct", "PF 금리(연)", "pct")}{f("loanFeePct", "PF 수수료율", "pct", "약정한도 기준")}</> : f("manualFinanceCost", "총금융비용", "money", "사업기간에 균등 배분")}
      </Group>
      <Group title="사업 일정" open={false} errors={e("preMonths", "buildMonths", "salesStart", "salesMonths", "contractPct", "middlePct")}>
        {f("preMonths", "착공 전 준비기간", "months")}{f("buildMonths", "공사기간", "months")}
        {presale && <>{f("salesStart", "분양 개시 (착공 후)", "months")}{f("salesMonths", "분양 소진기간", "months")}{f("contractPct", "계약금 비율", "pct")}{f("middlePct", "중도금 비율", "pct", `잔금 ${fmtNum(100 - i.contractPct - i.middlePct)}%는 준공 때 입금`)}</>}
      </Group>
    </div>
  );
  return (
    <>
      <PageHead title="개발사업 수지분석" desc="유형을 고르면 연습용 예시값이 채워집니다. 실제 시세나 견적이 아니므로 검토할 때는 모두 바꿔 입력하세요." />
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
  const share = (v: number) => fmtPct(v / r.totalCost, 1);
  const costs: [string, number][] = [["토지매입비", c.land], ["취득세 등", c.landTax], ["공사비", c.construction], ["설계비", c.design], ["인허가비", c.permit], ["마케팅비", c.marketing], ["기타사업비", c.other], ["예비비", c.contingency], ["금융이자", c.interest], ["금융수수료", c.fee]];
  const u = area === "평" ? 1 : SQM_PER_PYEONG;
  return (
    <div className="space-y-4">
      {r.warnings.map((w) => <Notice key={w} tone="warn">{w}</Notice>)}
      <StatStrip items={[
        { label: presale ? "총분양수익" : "예상 매각가", value: fmtMoney(r.revenue) }, { label: "총사업비", value: fmtMoney(r.totalCost) },
        { label: "사업이익 (세전)", value: fmtMoney(r.profit), tone: r.profit >= 0 ? "good" : "bad" }, { label: "사업수익률", value: fmtPct(r.marginOnRevenue, 1), sub: `매출 대비 · 사업비 대비 ${fmtPct(r.marginOnCost, 1)}`, tone: r.profit >= 0 ? "good" : "bad" },
        { label: "자기자본수익률", value: fmtPct(r.roe, 1), sub: `누적 · IRR ${fmtPct(r.equityIrr, 1)}` },
        presale ? { label: "손익분기 분양가", value: r.breakEvenPricePerPy == null ? "—" : `${fmtNum(r.breakEvenPricePerPy / u / 1e4, 0)}만원/${area}`, sub: r.breakEvenPricePerPy == null ? undefined : `현재가의 ${fmtPct(r.breakEvenPricePerPy / i.salesPricePerPy, 0)}` } : { label: "손익분기 매각가", value: fmtMoney(r.breakEvenExitValue) },
        { label: "PF 최대 잔액", value: fmtMoney(r.peakLoan), sub: `한도 ${fmtMoney(i.loanLimit)}` }, presale ? { label: "손익분기 분양률", value: fmtPct(r.breakEvenSellThrough, 1) } : { label: "자기자본비율", value: fmtPct(i.equity / r.totalCost, 1) },
      ]} />
      <Tabs defaultValue="cost">
        <TabsList><TabsTrigger value="cost">사업비</TabsTrigger><TabsTrigger value="fund">자금조달</TabsTrigger><TabsTrigger value="cash">현금흐름</TabsTrigger><TabsTrigger value="sens">민감도</TabsTrigger><TabsTrigger value="risk">위험 요소</TabsTrigger></TabsList>
        <TabsContent value="cost" className="space-y-4">
          <Card title="총사업비 구성"><HBars rows={costs.filter(([, v]) => v > 0).sort((a, b) => b[1] - a[1]).map(([label, v]) => ({ label, value: v, display: `${fmtEok(v)}억 (${share(v)})` }))} /></Card>
          <Card title="수지 계산 과정"><DataTable head={["항목", "계산식", "금액"]} strongRows={[4, 6]} rows={[
            presale ? ["총분양수익", `${fmtNum(i.salesArea / SQM_PER_PYEONG, 1)}평 × ${fmtNum(i.salesPricePerPy / 1e4)}만원 × ${i.sellThroughPct}%`, fmtMoney(r.revenue)] : ["예상 매각가", `안정화 NOI ${fmtMoney(i.stabilizedNoi)} ÷ ${i.exitCapPct}%`, fmtMoney(r.revenue)],
            ["공사비", `총연면적 ${fmtNum(r.totalGfa / SQM_PER_PYEONG, 1)}평 × ${fmtNum(i.constructionPerPy / 1e4)}만원`, fmtMoney(c.construction)], ["토지비", `매입비 ${fmtMoney(c.land)} + 세금 ${fmtMoney(c.landTax)}`, fmtMoney(c.land + c.landTax)],
            ["금융비", i.financeMode === "auto" ? `월별 잔액 이자 ${fmtMoney(c.interest)} + 수수료 ${fmtMoney(c.fee)}` : "직접 입력", fmtMoney(r.financeCost)], ["총사업비", "위 구성 항목 합계", fmtMoney(r.totalCost)], ["사업이익", "매출 − 총사업비", fmtMoney(r.profit)], ["사업수익률", `${fmtMoney(r.profit)} ÷ ${fmtMoney(r.revenue)}`, fmtPct(r.marginOnRevenue, 1)]]} /></Card>
          <Card title="건축 규모 점검"><DataTable head={["항목", "값"]} rows={[["최대 건축면적", `${fmtArea(r.footprintMax, area)} (건폐율 ${i.bcrPct}%)`], ["최대 지상 연면적", `${fmtArea((i.siteArea * i.farPct) / 100, area)} (용적률 ${i.farPct}%)`], ["계획 용적률", `${fmtNum(r.actualFarPct, 1)}%`], ["총연면적", fmtArea(r.totalGfa, area)]]} /></Card>
        </TabsContent>
        <TabsContent value="fund" className="space-y-4">
          <Card title="자금조달 구조"><HBars max={r.totalCost} rows={([["자기자본", r.funding.equity, "var(--c1)"], ["PF 대출", r.funding.loan, "var(--c2)"], ["분양수입 충당", r.funding.receipts, "var(--c3)"], ["부족자금", r.funding.shortfall, "var(--c4)"]] as const).filter(([, v]) => v > 1).map(([label, value, color]) => ({ label, value, color, display: `${fmtEok(value)}억 (${share(value)})` }))} /><p className="mt-4 text-[13px] text-ink-3">PF 대출은 누적 인출액이며 최대 잔액과 다를 수 있습니다. 비용은 분양수입, 자기자본, PF 순으로 충당합니다.</p></Card>
          <Card title="PF 대출 잔액 추이 (억원)"><LinesChart data={r.months.map((m) => ({ m: `${m.month}개월`, b: m.loanBalance / 1e8 }))} x="m" series={[{ key: "b", name: "PF 잔액", color: "var(--c2)" }]} format={(v) => fmtNum(v, 0)} /></Card>
        </TabsContent>
        <TabsContent value="cash" className="space-y-4">
          <Card title="분기별 수입과 지출 (억원)"><BarsChart data={q.map((x) => ({ q: x.label, in: x.revenue / 1e8, out: -(x.land + x.construction + x.soft + x.finance) / 1e8 }))} x="q" stacked zero series={[{ key: "in", name: "수입", color: "var(--c1)" }, { key: "out", name: "지출", color: "var(--c2)" }]} format={(v) => fmtNum(v, 0)} height={280} /></Card>
          <Card title="사업 일정별 자금수지 (억원)"><DataTable head={["분기", "수입", "토지비", "공사비", "기타", "금융비", "자기자본 투입", "PF 잔액"]} rows={q.map((x) => [x.label, fmtEok(x.revenue), fmtEok(x.land), fmtEok(x.construction), fmtEok(x.soft), fmtEok(x.finance), fmtEok(x.equityIn), fmtEok(x.loanBalance)])} /></Card>
        </TabsContent>
        <TabsContent value="sens" className="space-y-4">
          <Card title="사업이익 민감도 (억원)"><Heatmap grid={grid} format={(v) => fmtEok(v, 0)} threshold={0} /><p className="mt-3 text-[13px] text-ink-3">금색은 이익, 파란색은 손실입니다. 테두리 칸이 현재 가정입니다.</p></Card>
          <Card title="변수별 사업이익 영향"><Tornado rows={tor} base={r.profit} format={(v) => `${fmtEok(v, 0)}억`} /></Card>
        </TabsContent>
        <TabsContent value="risk"><Card title="사업 위험 요소"><Risks risks={r.risks} /></Card></TabsContent>
      </Tabs>
      <p className="text-[13px] text-ink-3">세전 분석이며 법인세와 부가가치세는 반영하지 않았습니다. 분양 중도금은 계약 다음 달부터 준공 전까지 최대 6회로 나눠 들어온다고 가정합니다.</p>
    </div>
  );
}
