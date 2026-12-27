"use client";
import { useMemo, useState } from "react";
import { BarsChart, Heatmap, LinesChart, Tornado } from "@/components/charts";
import { NumField, type NumKind } from "@/components/num-field";
import { Group, Missing, ProjectBar, Risks, Split, useLoaded } from "@/components/project";
import { Card, DataTable, Labeled, PageHead, Select, StatStrip, Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui";
import { analyzeCre, CRE_DEFAULT, creSensitivity, creTornado, priceForTargetIrr, validateCre, type CreInput, type CreResult } from "@/lib/engine/cre";
import { REPAYMENT_LABEL, type RepaymentType } from "@/lib/engine/finance";
import type { Project } from "@/lib/projects";
import { useVault } from "@/lib/store";
import { fmtArea, fmtEok, fmtMoney, fmtNum, fmtPct, fmtX, SQM_PER_PYEONG } from "@/lib/units";

export default function Page() {
  const l = useLoaded("cre");
  if (l.missing) return <Missing href="/invest" />;
  return <Invest key={l.key} project={l.project} />;
}
type NumKey = { [K in keyof CreInput]: CreInput[K] extends number ? K : never }[keyof CreInput];

function Invest({ project }: { project?: Extract<Project, { type: "cre" }> }) {
  const [i, setI] = useState<CreInput>(project ? { ...CRE_DEFAULT, ...project.data } : CRE_DEFAULT);
  const err = validateCre(i);
  const n = Object.keys(err).length;
  const f = (k: NumKey, label: string, kind: NumKind, hint?: string) => <NumField key={k} label={label} kind={kind} value={i[k]} error={err[k]} hint={hint} onChange={(v) => setI((s) => ({ ...s, [k]: v }))} />;
  const e = (...ks: (keyof CreInput)[]) => ks.filter((k) => err[k]).length;
  const input = (
    <div className="rounded-lg border bg-surface">
      <Group title="매입" errors={e("purchasePrice", "acquisitionCostPct", "initialCapex", "deposit")}>
        {f("purchasePrice", "매입가격", "money")}{f("acquisitionCostPct", "취득 부대비용률", "pct", "취득세 4.6% + 중개·실사 비용 등. 대도시 중과 여부는 별도 확인")}
        {f("initialCapex", "초기 CAPEX", "money")}{f("deposit", "승계 임차보증금", "money", "매입 때 승계해 자기자본을 줄이고 매각 때 인계")}
      </Group>
      <Group title="임대" errors={e("leasableArea", "rentPerPy", "mgmtFeePerPy", "otherIncome", "vacancyPct", "rentGrowthPct")}>
        {f("leasableArea", "임대면적", "area")}{f("rentPerPy", "월 임대료", "rate")}{f("mgmtFeePerPy", "월 관리비", "rate")}{f("otherIncome", "연간 기타수입", "money")}{f("vacancyPct", "공실률", "pct")}{f("rentGrowthPct", "임대료 상승률(연)", "pct")}
      </Group>
      <Group title="운영비·CAPEX" errors={e("opex", "opexGrowthPct", "annualCapex")}>{f("opex", "연간 운영비", "money", "1년차 기준")}{f("opexGrowthPct", "운영비 상승률(연)", "pct")}{f("annualCapex", "연간 CAPEX", "money")}</Group>
      <Group title="대출" errors={e("loanAmount", "loanRatePct", "loanFeePct", "amortYears", "graceYears")}>
        {f("loanAmount", "대출금액", "money")}{f("loanRatePct", "대출금리(연)", "pct")}{f("loanFeePct", "대출수수료율", "pct")}
        <Labeled label="상환방식"><Select value={i.repayment} onChange={(x) => setI({ ...i, repayment: x.target.value as RepaymentType })}>{Object.entries(REPAYMENT_LABEL).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</Select></Labeled>
        {i.repayment !== "bullet" && <>{f("amortYears", "분할상환 기간", "years", "거치기간 제외")}{f("graceYears", "거치기간", "years")}</>}
      </Group>
      <Group title="보유·매각" errors={e("holdYears", "exitCapPct", "sellingCostPct", "assetDiscountPct", "equityDiscountPct")}>
        {f("holdYears", "보유기간", "years")}{f("exitCapPct", "매각 Cap Rate", "pct")}
        <Labeled label="매각가 기준 NOI"><Select value={i.exitBasis} onChange={(x) => setI({ ...i, exitBasis: x.target.value as CreInput["exitBasis"] })}><option value="forward">매각 다음 해 NOI</option><option value="trailing">매각 연도 NOI</option></Select></Labeled>
        {f("sellingCostPct", "매각비용률", "pct")}{f("assetDiscountPct", "자산 할인율", "pct", "무차입 현금흐름에 적용")}{f("equityDiscountPct", "자기자본 요구수익률", "pct")}
      </Group>
    </div>
  );
  return (
    <>
      <PageHead title="상업용 부동산 투자분석" desc="처음 표시되는 값은 연습용 예시입니다. 실제 검토에는 모든 값을 바꿔 입력하세요." />
      <ProjectBar body={{ type: "cre", data: i }} project={project} defaultName="상업용 투자분석" invalid={n > 0} />
      <Split errors={n} input={input} result={n === 0 ? <Result i={i} /> : null} />
    </>
  );
}

function Result({ i }: { i: CreInput }) {
  const area = useVault((s) => s.settings.areaUnit);
  const [target, setTarget] = useState(9);
  const r = useMemo(() => analyzeCre(i), [i]);
  const grid = useMemo(() => creSensitivity(i), [i]);
  const tor = useMemo(() => creTornado(i), [i]);
  const maxPrice = useMemo(() => (Number.isFinite(target) && target > -100 ? priceForTargetIrr(i, target) : null), [i, target]);
  const u = area === "평" ? 1 : SQM_PER_PYEONG;
  return (
    <div className="space-y-4">
      <StatStrip items={[
        { label: "자기자본 IRR", value: fmtPct(r.leveredIrr), sub: `요구수익률 ${i.equityDiscountPct}%`, tone: r.leveredIrr != null && r.leveredIrr * 100 >= i.equityDiscountPct ? "good" : "bad" },
        { label: "자기자본 NPV", value: fmtMoney(r.equityNpv), tone: r.equityNpv >= 0 ? "good" : "bad" },
        { label: "매입 Cap Rate", value: fmtPct(r.goingInCap), sub: `NOI ${fmtMoney(r.years[0].noi)}` },
        { label: "DSCR (1년차)", value: fmtX(r.dscr), sub: `LTV ${fmtPct(r.ltv, 1)}` },
        { label: "투자수익률 (ROI)", value: fmtPct(r.roi, 1), sub: "보유기간 누적, 무차입" },
        { label: "자기자본수익률", value: fmtPct(r.roe, 1), sub: `누적 · 평균 CoC ${fmtPct(r.avgCoc, 1)}` },
        { label: "투입 자기자본", value: fmtMoney(r.equity), sub: `총투자비 ${fmtMoney(r.totalUses)}` },
        { label: "예상 매각가격", value: fmtMoney(r.exit.grossPrice), sub: `${i.holdYears}년 후` },
      ]} />
      {r.irrNote && <p className="text-[13px] text-warn">{r.irrNote}</p>}
      <Tabs defaultValue="cf">
        <TabsList><TabsTrigger value="cf">현금흐름</TabsTrigger><TabsTrigger value="exit">매각·손익분기</TabsTrigger><TabsTrigger value="loan">대출 상환</TabsTrigger><TabsTrigger value="sens">민감도</TabsTrigger><TabsTrigger value="risk">위험 요소</TabsTrigger></TabsList>
        <TabsContent value="cf" className="space-y-4">
          <Card title="연도별 NOI와 세전현금흐름 (억원)"><BarsChart data={r.years.map((y) => ({ y: `${y.year}년`, noi: y.noi / 1e8, cf: y.btcf / 1e8 }))} x="y" zero series={[{ key: "noi", name: "NOI", color: "var(--c1)" }, { key: "cf", name: "세전현금흐름", color: "var(--c2)" }]} format={(v) => fmtNum(v, 1)} /></Card>
          <Card title="연도별 현금흐름표 (억원)"><CashTable r={r} /></Card>
          <Formulas i={i} r={r} />
        </TabsContent>
        <TabsContent value="exit" className="grid gap-4 xl:grid-cols-2">
          <Card title="매각 분석"><DataTable head={["항목", "금액"]} strongRows={[5]} rows={[[`기준 NOI (${i.exitBasis === "forward" ? `${i.holdYears + 1}` : i.holdYears}년차)`, fmtMoney(r.exit.noiBasis)], [`매각가격 = NOI ÷ ${i.exitCapPct}%`, fmtMoney(r.exit.grossPrice)], ["− 매각비용", fmtMoney(r.exit.sellingCost)], ["− 대출 상환", fmtMoney(r.exit.loanPayoff)], ["− 보증금 인계", fmtMoney(r.exit.depositReturn)], ["자기자본 회수액", fmtMoney(r.exit.netToEquity)]]} /></Card>
          <Card title="손익분기점"><DataTable head={["기준", "값"]} rows={[["현금흐름 손익분기 점유율", fmtPct(r.breakEven.occupancy, 1)], [`손익분기 임대료 (${area}당 월)`, r.breakEven.rentPerPy == null ? "—" : `${fmtNum(r.breakEven.rentPerPy / u, 0)}원`], ["자기자본 원금회수 매각가", fmtMoney(r.breakEven.exitPrice)], ["그때의 매각 Cap Rate", fmtPct(r.breakEven.exitCap)]]} /><p className="mt-3 text-[13px] text-ink-3">점유율과 임대료는 1년차 운영비와 원리금을 임대수입으로 충당하는 지점이며, CAPEX는 제외했습니다.</p></Card>
          <Card title="적정 매입가격 역산" className="xl:col-span-2"><div className="grid items-end gap-4 sm:grid-cols-[14rem_1fr]"><NumField label="목표 자기자본 IRR" kind="pct" value={target} onChange={setTarget} /><p className="text-sm text-ink-2">{maxPrice == null ? "이 조건에서는 매입가격을 구할 수 없습니다." : <>LTV를 {fmtPct(r.ltv, 1)}로 유지할 때 목표를 만족하는 최대 매입가격은 <b className="num text-lg text-gold">{fmtMoney(maxPrice)}</b>입니다. 현재 가격보다 {fmtPct(Math.abs(maxPrice / i.purchasePrice - 1), 1)} {maxPrice >= i.purchasePrice ? "높습니다" : "낮습니다"}.</>}</p></div></Card>
        </TabsContent>
        <TabsContent value="loan" className="space-y-4">
          {i.loanAmount > 0 ? <><Card title="대출 잔액 (억원)"><LinesChart data={[{ y: "실행", b: i.loanAmount / 1e8 }, ...r.loan.map((l) => ({ y: `${l.year}년`, b: l.closing / 1e8 }))]} x="y" series={[{ key: "b", name: "기말잔액", color: "var(--c1)" }]} format={(v) => fmtNum(v, 1)} /></Card>
            <Card title="원리금 상환 내역 (억원)"><DataTable head={["연차", "기초잔액", "이자", "원금", "원리금", "기말잔액", "DSCR"]} rows={r.loan.map((l, k) => [`${l.year}년차`, fmtEok(l.opening, 2), fmtEok(l.interest, 2), fmtEok(l.principal, 2), fmtEok(l.payment, 2), fmtEok(l.closing, 2), fmtX(r.years[k].dscr)])} /></Card></> : <Card><p className="text-sm text-ink-2">대출 없이 분석 중입니다.</p></Card>}
        </TabsContent>
        <TabsContent value="sens" className="space-y-4">
          <Card title="자기자본 IRR 민감도"><Heatmap grid={grid} format={(v) => fmtPct(v, 1)} threshold={i.equityDiscountPct / 100} /><p className="mt-3 text-[13px] text-ink-3">금색은 요구수익률 {i.equityDiscountPct}% 이상, 파란색은 미만입니다. 테두리 칸이 현재 가정입니다.</p></Card>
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
function Formulas({ i, r }: { i: CreInput; r: CreResult }) {
  const y = r.years[0];
  const rows: [string, string, string][] = [
    ["GPI", `(${fmtNum(i.rentPerPy)} + ${fmtNum(i.mgmtFeePerPy)})원 × ${fmtNum(i.leasableArea / SQM_PER_PYEONG, 1)}평 × 12 + ${fmtMoney(i.otherIncome)}`, fmtMoney(y.gpi)],
    ["EGI", `${fmtMoney(y.gpi)} × (1 − ${i.vacancyPct}%)`, fmtMoney(y.egi)], ["NOI", `${fmtMoney(y.egi)} − ${fmtMoney(y.opex)}`, fmtMoney(y.noi)],
    ["Cap Rate", `${fmtMoney(y.noi)} ÷ ${fmtMoney(i.purchasePrice)}`, fmtPct(r.goingInCap)],
    ["투입 자기자본", `${fmtMoney(i.purchasePrice)} + 부대비용 ${fmtMoney(r.acquisitionCost)} + 초기 CAPEX ${fmtMoney(i.initialCapex)} + 대출수수료 ${fmtMoney(r.loanFee)} − 대출 ${fmtMoney(i.loanAmount)} − 보증금 ${fmtMoney(i.deposit)}`, fmtMoney(r.equity)],
    ["DSCR", `${fmtMoney(y.noi)} ÷ ${fmtMoney(y.debtService)}`, fmtX(r.dscr)], ["Debt Yield", `${fmtMoney(y.noi)} ÷ ${fmtMoney(i.loanAmount)}`, fmtPct(r.debtYield)],
    ["자기자본 IRR", `0년 ${fmtEok(r.leveredFlows[0])} → ${r.leveredFlows.slice(1).map((v) => fmtEok(v)).join(", ")} (억원)의 NPV를 0으로 만드는 할인율`, fmtPct(r.leveredIrr)],
  ];
  return <Card title="1년차 계산 과정"><ol className="divide-y">{rows.map(([a, b, c]) => <li key={a} className="grid gap-x-4 gap-y-0.5 py-2.5 text-sm first:pt-0 last:pb-0 sm:grid-cols-[7.5rem_1fr_auto]"><span className="text-ink-2">{a}</span><span className="num text-[13.5px] text-ink-3">{b}</span><span className="num font-semibold sm:text-right">{c}</span></li>)}</ol></Card>;
}
