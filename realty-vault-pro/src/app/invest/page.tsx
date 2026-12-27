"use client";
import { useMemo, useState } from "react";
import { BarsChart, Heatmap, LinesChart, Tornado } from "@/components/charts";
import { NumField, type NumKind } from "@/components/num-field";
import { Adv, Group, Missing, ModeToggle, ProjectBar, Risks, Split, TraceList, useLoaded } from "@/components/project";
import { Button, Card, DataTable, Labeled, PageHead, Select, StatStrip, Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui";
import { analyzeCre, CRE_DEFAULT, CRE_VARS, creScenarios, creSensitivity, creTornado, creTrace, normalizeCre, priceForAssetReturn, priceForTargetIrr, SCENARIO_DEFAULT, SCENARIO_LABEL, validateCre, type CreInput, type CreResult, type CreVar, type ScenarioDelta } from "@/lib/engine/cre";
import { REPAYMENT_LABEL, type RepaymentType } from "@/lib/engine/finance";
import type { Project } from "@/lib/projects";
import { useVault } from "@/lib/store";
import { fmtArea, fmtEok, fmtMoney, fmtNum, fmtPct, fmtX, SQM_PER_PYEONG } from "@/lib/units";

export default function Page() {
  const l = useLoaded("cre");
  if (l.missing) return <Missing href="/invest" />;
  return <Invest key={l.key} project={l.project} />;
}
type NumKey = { [K in keyof CreInput]-?: CreInput[K] extends number ? K : never }[keyof CreInput];

function Invest({ project }: { project?: Extract<Project, { type: "cre" }> }) {
  const [i, setI] = useState<CreInput>(project ? normalizeCre(project.data) : CRE_DEFAULT);
  const err = validateCre(i);
  const n = Object.keys(err).length;
  const f = (k: NumKey, label: string, kind: NumKind, hint?: string) => <NumField key={k} label={label} kind={kind} value={i[k]} error={err[k]} hint={hint} onChange={(v) => setI((s) => ({ ...s, [k]: v }))} />;
  const e = (...ks: (keyof CreInput)[]) => ks.filter((k) => err[k]).length;
  const check = (k: "vacRent" | "vacMgmt" | "vacOther", l: string) => <label className="flex min-h-9 items-center gap-2 text-sm"><input type="checkbox" checked={i[k]} onChange={(x) => setI({ ...i, [k]: x.target.checked })} className="size-4 accent-[#c0912f]" />{l}</label>;
  const amort = i.repayment === "annuity" || i.repayment === "linear";
  const input = (
    <div className="rounded-lg border bg-surface">
      <Group title="매입" errors={e("purchasePrice", "acquisitionCostPct", "initialCapex", "deposit")}>
        {f("purchasePrice", "매입가격", "money")}{f("deposit", "승계 임차보증금", "money", "매입 때 승계해 자기자본을 줄이고, 매각 때 매수인에게 넘기거나 반환")}
        <Adv errors={e("acquisitionCostPct", "initialCapex")} summary={`부대비용 ${fmtNum(i.acquisitionCostPct)}%, 초기 CAPEX ${fmtMoney(i.initialCapex)}`}>
          {f("acquisitionCostPct", "취득 부대비용률", "pct", "취득세 4.6% + 중개·실사 비용 등. 대도시 중과 여부는 별도 확인")}{f("initialCapex", "초기 CAPEX", "money", "매입 직후 한 번 쓰는 자본적 지출")}</Adv>
      </Group>
      <Group title="임대" errors={e("leasableArea", "rentPerPy", "mgmtFeePerPy", "otherIncome", "vacancyPct", "rentGrowthPct")}>
        {f("leasableArea", "임대면적", "area")}{f("rentPerPy", "월 임대료", "rate")}{f("mgmtFeePerPy", "월 관리비", "rate")}{f("vacancyPct", "공실률", "pct")}
        <Adv errors={e("otherIncome", "rentGrowthPct")} summary={`상승률 ${fmtNum(i.rentGrowthPct)}%, 공실 적용 ${[i.vacRent, i.vacMgmt, i.vacOther].filter(Boolean).length}개 항목`}>
          {f("otherIncome", "연간 기타수입", "money", "주차·광고 등")}{f("rentGrowthPct", "임대료 상승률(연)", "pct", "관리비와 기타수입에도 적용")}
          <fieldset className="min-w-0"><legend className="mb-0.5 text-[13px] text-ink-2">공실률을 적용할 수입</legend>{check("vacRent", "임대료")}{check("vacMgmt", "관리비")}{check("vacOther", "기타수입")}</fieldset></Adv>
      </Group>
      <Group title="운영비·CAPEX" errors={e("opex", "opexGrowthPct", "annualCapex")}>{f("opex", "연간 운영비", "money", "1년차 OPEX. 관리·수선·보험·재산세 등으로 NOI에서 차감")}
        <Adv errors={e("opexGrowthPct", "annualCapex")} summary={`상승률 ${fmtNum(i.opexGrowthPct)}%, 연간 CAPEX ${fmtMoney(i.annualCapex)}`}>{f("opexGrowthPct", "운영비 상승률(연)", "pct")}{f("annualCapex", "연간 CAPEX", "money", "설비 교체처럼 가치를 늘리는 지출. NOI에는 넣지 않고 현금흐름에서 차감")}</Adv></Group>
      <Group title="대출" errors={e("loanAmount", "loanRatePct", "loanFeePct", "amortYears", "graceYears", "annualAmortPct", "loanTermYears", "refiRatePct")}>
        {f("loanAmount", "대출금액", "money")}{f("loanRatePct", "대출금리(연)", "pct")}
        <Adv errors={e("loanFeePct", "amortYears", "graceYears", "annualAmortPct", "loanTermYears", "refiRatePct")} summary={REPAYMENT_LABEL[i.repayment]}>
          <Labeled label="상환방식"><Select value={i.repayment} onChange={(x) => setI({ ...i, repayment: x.target.value as RepaymentType })}>{Object.entries(REPAYMENT_LABEL).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</Select></Labeled>
          {i.repayment === "partial" && f("annualAmortPct", "연간 상환율", "pct", "최초 원금 대비. 나머지는 만기에 상환")}
          {amort && f("amortYears", "분할상환 기간", "years", "거치기간 제외")}{i.repayment !== "bullet" && f("graceYears", "거치기간", "years")}
          {f("loanFeePct", "대출수수료율", "pct")}{f("loanTermYears", "대출 만기", "years", "0이면 보유기간과 같음. 더 짧으면 만기에 재대출한다고 가정")}
          {i.loanTermYears > 0 && i.loanTermYears < i.holdYears && f("refiRatePct", "재대출 금리(연)", "pct")}</Adv>
      </Group>
      <Group title="보유·매각" errors={e("holdYears", "exitCapPct", "sellingCostPct", "assetDiscountPct", "equityDiscountPct")}>
        {f("holdYears", "보유기간", "years")}{f("exitCapPct", "매각 Cap Rate", "pct")}
        <Adv errors={e("sellingCostPct", "assetDiscountPct", "equityDiscountPct")} summary={`할인율 ${fmtNum(i.assetDiscountPct)}%, 요구수익률 ${fmtNum(i.equityDiscountPct)}%`}>
          <Labeled label="매각가 기준 NOI" hint="다음 매수자는 보통 앞으로 받을 NOI를 기준으로 가격을 봅니다."><Select value={i.exitBasis} onChange={(x) => setI({ ...i, exitBasis: x.target.value as CreInput["exitBasis"] })}><option value="forward">매각 다음 해 NOI</option><option value="trailing">매각 연도 NOI</option></Select></Labeled>
          {f("sellingCostPct", "매각비용률", "pct")}{f("assetDiscountPct", "자산 할인율", "pct", "무차입 현금흐름에 적용")}{f("equityDiscountPct", "자기자본 요구수익률", "pct", "대출 위험까지 지므로 보통 자산 할인율보다 높게 봅니다.")}</Adv>
      </Group>
    </div>
  );
  return (
    <>
      <PageHead title="상업용 부동산 투자분석" desc="처음 표시되는 값은 연습용 예시입니다. 실제 검토에는 모든 값을 바꿔 입력하세요."><ModeToggle /></PageHead>
      <ProjectBar body={{ type: "cre", data: i }} project={project} defaultName="상업용 투자분석" invalid={n > 0} />
      <Split errors={n} input={input} result={n === 0 ? <Result i={i} onScenarios={(scenarios) => setI((s) => ({ ...s, scenarios }))} /> : null} />
    </>
  );
}

type Scenarios = { up: ScenarioDelta; down: ScenarioDelta };
function Result({ i, onScenarios }: { i: CreInput; onScenarios: (s?: Scenarios) => void }) {
  const area = useVault((s) => s.settings.areaUnit);
  const [target, setTarget] = useState(i.equityDiscountPct);
  const [row, setRow] = useState<CreVar>("exitCap");
  const [col, setCol] = useState<CreVar>("growth");
  const r = useMemo(() => analyzeCre(i), [i]);
  const grid = useMemo(() => creSensitivity(i, row, col), [i, row, col]);
  const tor = useMemo(() => creTornado(i), [i]);
  const maxPrice = useMemo(() => (Number.isFinite(target) && target > -100 ? priceForTargetIrr(i, target) : null), [i, target]);
  const [be, assetPrice] = useMemo(() => [priceForTargetIrr(i, 0), priceForAssetReturn(i)], [i]);
  const vs = (p: number | null) => (p == null ? "계산 불가" : `${fmtMoney(p)} (현재의 ${fmtPct(p / i.purchasePrice, 1)})`);
  const u = area === "평" ? 1 : SQM_PER_PYEONG;
  return (
    <div className="space-y-4">
      <StatStrip items={[
        { label: "자기자본 IRR", value: r.leveredIrr == null ? "계산 불가" : fmtPct(r.leveredIrr), sub: `차입 · 요구수익률 ${i.equityDiscountPct}%`, tone: r.leveredIrr != null && r.leveredIrr * 100 >= i.equityDiscountPct ? "good" : "bad" },
        { label: "자산 IRR", value: r.unleveredIrr == null ? "계산 불가" : fmtPct(r.unleveredIrr), sub: `무차입 · 할인율 ${i.assetDiscountPct}%`, tone: r.unleveredIrr != null && r.unleveredIrr * 100 >= i.assetDiscountPct ? "good" : "bad" },
        { label: "자기자본 NPV", value: fmtMoney(r.equityNpv), tone: r.equityNpv >= 0 ? "good" : "bad" },
        { label: "매입 Cap Rate", value: fmtPct(r.goingInCap), sub: `NOI ${fmtMoney(r.years[0].noi)}` },
        { label: "DSCR (1년차)", value: fmtX(r.dscr), sub: `LTV ${fmtPct(r.ltv, 1)}` },
        { label: "Equity Multiple", value: fmtX(r.equityMultiple), sub: `평균 CoC ${fmtPct(r.avgCoc, 1)}` },
        { label: "투입 자기자본", value: fmtMoney(r.equity), sub: `총투자비 ${fmtMoney(r.totalUses)}` },
        { label: "예상 매각가격", value: fmtMoney(r.exit.grossPrice), sub: `${i.holdYears}년 후` },
      ]} />
      {r.irrNote && <p className="text-[13px] text-warn">{r.irrNote}</p>}
      <Tabs defaultValue="cf">
        <TabsList><TabsTrigger value="cf">현금흐름</TabsTrigger><TabsTrigger value="exit">매각·손익분기</TabsTrigger><TabsTrigger value="loan">대출 상환</TabsTrigger><TabsTrigger value="sens">민감도·시나리오</TabsTrigger><TabsTrigger value="trace">계산 근거</TabsTrigger><TabsTrigger value="risk">위험 요소</TabsTrigger></TabsList>
        <TabsContent value="cf" className="space-y-4">
          <Card title="연도별 NOI와 세전현금흐름 (억원)"><BarsChart data={r.years.map((y) => ({ y: `${y.year}년`, noi: y.noi / 1e8, cf: y.btcf / 1e8 }))} x="y" zero series={[{ key: "noi", name: "NOI", color: "var(--c1)" }, { key: "cf", name: "세전현금흐름", color: "var(--c2)" }]} format={(v) => fmtNum(v, 1)} /></Card>
          <Card title="연도별 현금흐름표 (억원)"><CashTable r={r} /></Card>
        </TabsContent>
        <TabsContent value="exit" className="grid gap-4 xl:grid-cols-2">
          <Card title="매각 분석"><DataTable head={["항목", "금액"]} strongRows={[5]} rows={[[`기준 NOI (${i.exitBasis === "forward" ? `${i.holdYears + 1}` : i.holdYears}년차)`, fmtMoney(r.exit.noiBasis)], [`매각가격 = NOI ÷ ${i.exitCapPct}%`, fmtMoney(r.exit.grossPrice)], ["− 매각비용", fmtMoney(r.exit.sellingCost)], ["− 대출 상환", fmtMoney(r.exit.loanPayoff)], ["− 보증금 인계", fmtMoney(r.exit.depositReturn)], ["자기자본 회수액", fmtMoney(r.exit.netToEquity)]]} /></Card>
          <Card title="손익분기점"><DataTable head={["기준", "값"]} rows={[["현금흐름 손익분기 점유율", fmtPct(r.breakEven.occupancy, 1)], [`손익분기 임대료 (${area}당 월)`, r.breakEven.rentPerPy == null ? "—" : `${fmtNum(r.breakEven.rentPerPy / u, 0)}원`], ["자기자본 원금회수 매각가", fmtMoney(r.breakEven.exitPrice)], ["그때의 매각 Cap Rate", fmtPct(r.breakEven.exitCap)]]} /><p className="mt-3 text-[13px] text-ink-3">점유율과 임대료는 1년차 운영비와 원리금을 임대수입으로 충당하는 지점이며, CAPEX는 제외했습니다.</p></Card>
          <Card title="손익분기 매입가격" className="xl:col-span-2"><DataTable head={["기준", "매입가격"]} rows={[["자기자본 원금만 회수 (IRR 0%)", vs(be)], [`자산 할인율 ${fmtNum(i.assetDiscountPct)}% 충족 (무차입, 자산 NPV 0)`, vs(assetPrice)]]} /><p className="mt-3 text-[13px] text-ink-3">다른 가정은 그대로 두고 매입가격만 바꿔 다시 계산한 값입니다. 첫 줄은 LTV를 {fmtPct(r.ltv, 1)}로 유지합니다.</p></Card>
          <Card title="목표 수익률로 매입가격 역산" className="xl:col-span-2"><div className="grid items-end gap-4 sm:grid-cols-[14rem_1fr]"><NumField label="목표 자기자본 IRR" kind="pct" value={target} onChange={setTarget} /><p className="text-sm text-ink-2">{maxPrice == null ? "이 조건에서는 매입가격을 구할 수 없습니다." : <>LTV를 {fmtPct(r.ltv, 1)}로 유지할 때 목표를 만족하는 최대 매입가격은 <b className="num text-lg text-gold">{fmtMoney(maxPrice)}</b>입니다. 현재 가격보다 {fmtPct(Math.abs(maxPrice / i.purchasePrice - 1), 1)} {maxPrice >= i.purchasePrice ? "높습니다" : "낮습니다"}.</>}</p></div></Card>
        </TabsContent>
        <TabsContent value="loan" className="space-y-4">
          {i.loanAmount > 0 ? <><Card title="대출 잔액 (억원)"><LinesChart data={[{ y: "실행", b: i.loanAmount / 1e8 }, ...r.loan.map((l) => ({ y: `${l.year}년`, b: l.closing / 1e8 }))]} x="y" series={[{ key: "b", name: "기말잔액", color: "var(--c1)" }]} format={(v) => fmtNum(v, 1)} /></Card>
            <Card title="원리금 상환 내역 (억원)"><DataTable head={["연차", "기초잔액", "이자", "원금", "원리금", "기말잔액", "DSCR"]} rows={r.loan.map((l, k) => [`${l.year}년차`, fmtEok(l.opening, 2), fmtEok(l.interest, 2), fmtEok(l.principal, 2), fmtEok(l.payment, 2), fmtEok(l.closing, 2), fmtX(r.years[k].dscr)])} /></Card></> : <Card><p className="text-sm text-ink-2">대출 없이 분석 중입니다.</p></Card>}
        </TabsContent>
        <TabsContent value="trace"><TraceList title="공식과 계산 과정 (1년차 기준)" rows={creTrace(i, r)} /></TabsContent>
        <TabsContent value="sens" className="space-y-4">
          <ScenarioCard i={i} onChange={onScenarios} />
          <Card title="자기자본 IRR 민감도"><div className="mb-3 grid grid-cols-2 gap-3 sm:max-w-md"><Labeled label="세로 변수"><Select value={row} onChange={(e) => { const v = e.target.value as CreVar; if (v === col) setCol(row); setRow(v); }}>{Object.entries(CRE_VARS).map(([k, v]) => <option key={k} value={k}>{v.name}</option>)}</Select></Labeled><Labeled label="가로 변수"><Select value={col} onChange={(e) => { const v = e.target.value as CreVar; if (v === row) setRow(col); setCol(v); }}>{Object.entries(CRE_VARS).map(([k, v]) => <option key={k} value={k}>{v.name}</option>)}</Select></Labeled></div><Heatmap grid={grid} format={(v) => fmtPct(v, 1)} threshold={i.equityDiscountPct / 100} /><p className="mt-3 text-[13px] text-ink-3">금색은 요구수익률 {i.equityDiscountPct}% 이상, 파란색은 미만입니다. 테두리 칸이 현재 가정입니다.</p></Card>
          {r.leveredIrr != null && <Card title="변수별 IRR 영향"><Tornado rows={tor} base={r.leveredIrr} format={(v) => fmtPct(v, 1)} /></Card>}
        </TabsContent>
        <TabsContent value="risk"><Card title="투자 위험 요소"><Risks risks={r.risks} /></Card></TabsContent>
      </Tabs>
      <p className="text-[13px] text-ink-3">임대면적 {fmtArea(i.leasableArea, area)} 기준. 세전 분석이며 법인세·소득세, 부가가치세, 공실에 따른 보증금 반환은 반영하지 않았습니다.</p>
    </div>
  );
}
function CashTable({ r }: { r: CreResult }) {
  const row = (l: string, k: "gpi" | "vacancyLoss" | "egi" | "opex" | "noi" | "capex" | "interest" | "principal" | "btcf") => [l, ...r.years.map((y) => fmtEok(y[k], 2))];
  return <DataTable head={["항목", ...r.years.map((y) => `${y.year}년차`)]} strongRows={[4, 8]} rows={[row("GPI", "gpi"), row("− 공실손실", "vacancyLoss"), row("EGI", "egi"), row("− 운영비", "opex"), row("NOI", "noi"), row("− CAPEX", "capex"), row("− 이자", "interest"), row("− 원금상환", "principal"), row("세전현금흐름", "btcf"), ["CoC", ...r.years.map((y) => fmtPct(y.coc, 1))]]} />;
}
const DELTAS: [keyof ScenarioDelta, string, string][] = [["rent", "임대료", "%"], ["vacancy", "공실률", "%p"], ["opex", "운영비", "%"], ["rate", "대출금리", "%p"], ["cap", "매각 Cap Rate", "%p"], ["growth", "임대료 상승률", "%p"]];
function ScenarioCard({ i, onChange }: { i: CreInput; onChange: (s?: Scenarios) => void }) {
  const list = useMemo(() => creScenarios(i), [i]);
  const s = i.scenarios ?? SCENARIO_DEFAULT;
  const line = (l: string, f: (x: (typeof list)[number]) => string) => [l, ...list.map(f)];
  return (
    <Card title="낙관·기준·비관 시나리오">
      <DataTable head={["항목", ...list.map((x) => SCENARIO_LABEL[x.id])]} strongRows={[1]} rows={[line("자산 IRR (무차입)", (x) => fmtPct(x.result.unleveredIrr, 1)), line("자기자본 IRR (차입)", (x) => fmtPct(x.result.leveredIrr, 1)), line("자기자본 NPV", (x) => fmtMoney(x.result.equityNpv)), line("DSCR (1년차)", (x) => fmtX(x.result.dscr)), line("예상 매각가격", (x) => fmtMoney(x.result.exit.grossPrice)), line("공실률", (x) => `${fmtNum(x.input.vacancyPct)}%`), line("매각 Cap Rate", (x) => `${fmtNum(x.input.exitCapPct)}%`)]} />
      <details className="mt-3"><summary className="py-1.5 text-[13px] text-ink-2">시나리오 가정 바꾸기</summary>
        <p className="mb-3 text-[13px] text-ink-3">현재 입력값에 더하는 변화입니다. 처음 값은 연습용이므로 시장 자료를 근거로 고쳐 쓰세요.</p>
        <div className="grid gap-5 md:grid-cols-2">{(["up", "down"] as const).map((k) => <fieldset key={k} className="min-w-0"><legend className="mb-2 text-sm font-semibold">{SCENARIO_LABEL[k]}</legend><div className="grid grid-cols-2 gap-3">{DELTAS.map(([d, l, unit]) => <NumField key={d} label={l} kind="number" suffix={unit} value={s[k][d]} onChange={(v) => { if (Number.isFinite(v)) onChange({ ...s, [k]: { ...s[k], [d]: v } }); }} />)}</div></fieldset>)}</div>
        {i.scenarios && <Button size="sm" className="mt-3" onClick={() => onChange(undefined)}>처음 값으로</Button>}
      </details>
    </Card>
  );
}
