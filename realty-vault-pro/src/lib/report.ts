import { analyzeCre, creScenarios, creSensitivity, creTornado, creTrace, normalizeCre, priceForAssetReturn, priceForTargetIrr, SCENARIO_LABEL, type Grid, type TornadoRow, type Trace } from "./engine/cre";
import { analyzeDev, buildable, costRows, DEV_TYPE_LABEL, devSensitivity, devStress, devTornado, devTrace, normalizeDev } from "./engine/dev";
import { REPAYMENT_LABEL } from "./engine/finance";
import { LAND_CHOICES, LAND_CRITERIA, LAND_GROUPS, PLAN_STATUS_LABEL, scoreLand, type ChoiceKey, type Fact, type SourceStatus } from "./engine/land";
import { analyzeRent, validateRent } from "./engine/rent";
import { amSummary, PROJECT_LABEL, SITE_CHECKS, type Project } from "./projects";
import { fmtArea, fmtEok, fmtMoney, fmtNum, fmtPct, fmtX, type AreaUnit } from "./units";

export interface Section {
  heading: string;
  text?: string[];
  kv?: [string, string][];
  table?: { head: string[]; rows: string[][]; note?: string };
  bars?: { label: string; value: number; display: string }[];
}
export interface ReportDoc { title: string; type: string; date: string; sample: boolean; sections: Section[]; disclaimer: string }

const RISK = { high: "높음", mid: "보통", low: "낮음" } as const;
const riskTable = (rs: { level: keyof typeof RISK; title: string; detail: string }[]): Section => ({
  heading: "투자 위험 요소",
  ...(rs.length ? { table: { head: ["수준", "항목", "내용"], rows: rs.map((r) => [RISK[r.level], r.title, r.detail]) } } : { text: ["자동 점검에서 발견된 위험 요소가 없습니다. 별도 실사가 필요합니다."] }),
});
const gridTable = (heading: string, g: Grid, f: (v: number | null) => string): Section => ({
  heading, table: { head: [`${g.rowLabel} \\ ${g.colLabel}`, ...g.cols.map((c) => fmtNum(c))], rows: g.rows.map((r, i) => [fmtNum(r), ...g.values[i].map(f)]) },
});
const tornado = (heading: string, rows: TornadoRow[], f: (v: number | null) => string): Section => ({
  heading, table: { head: ["변수", "변동폭", "불리", "유리"], rows: rows.map((t) => [t.name, t.change, f(t.low), f(t.high)]) },
});
const STATUS: Record<SourceStatus, string> = { live: "실데이터", demo: "데모", manual: "직접 입력" };

export function buildReport(p: Project, area: AreaUnit): ReportDoc {
  const doc: ReportDoc = {
    title: p.name, type: PROJECT_LABEL[p.type], date: p.updatedAt.slice(0, 10), sample: !!p.isSample, sections: [],
    disclaimer: "이 보고서는 입력한 가정에 따라 계산한 학습·검토용 자료이며 투자 권유나 감정평가가 아닙니다. 세금·법규·시세는 최신 원자료로 확인하세요.",
  };
  const s = doc.sections;
  const para = (t?: string) => (t ?? "").trim().split(/\n+/).filter(Boolean);
  const opinion: Section[] = para(p.memo).length ? [{ heading: "검토 의견", text: para(p.memo) }] : [];
  const market: Section[] = para(p.notes?.market).length ? [{ heading: "입지·시장분석", text: para(p.notes?.market) }] : [];
  // 직접 쓴 출처와, 이 보고서가 다루지 못한 범위를 함께 밝힙니다.
  const limits = (engine: string[]): Section => ({ heading: "자료 출처와 분석 한계", text: [...(para(p.notes?.sources).length ? para(p.notes?.sources) : ["입력값의 출처를 따로 적지 않았습니다. 제출 전에 임대차계약서, 견적서, 시세 자료 등 근거를 적어 주세요."]), ...(market.length ? [] : ["입지·시장분석은 작성하지 않았습니다."]), ...engine] });
  const trace = (t: Trace[]): Section => ({ heading: "산출 근거", table: { head: ["항목", "공식", "대입한 값", "결과"], rows: t.map((x) => [x.name, x.formula, x.values, x.result]) } });
  const ordered = p.type === "cre" || p.type === "dev" || p.type === "land";
  if (!ordered) s.push(...opinion);

  if (p.type === "cre") {
    const i = normalizeCre(p.data), r = analyzeCre(i), sc = creScenarios(i), be = priceForTargetIrr(i, 0), req = priceForTargetIrr(i, i.equityDiscountPct);
    s.push(
      { heading: "투자 개요", text: para(p.notes?.overview).length ? para(p.notes?.overview) : [`임대면적 ${fmtArea(i.leasableArea, area)}의 수익형 부동산을 ${fmtMoney(i.purchasePrice)}에 매입해 ${i.holdYears}년간 보유한 뒤 매각하는 투자입니다. ${i.loanAmount > 0 ? `대출 ${fmtMoney(i.loanAmount)}과 ` : ""}자기자본 ${fmtMoney(r.equity)}을 투입합니다.`] },
      { heading: "핵심 지표", kv: [["매입가격", fmtMoney(i.purchasePrice)], ["총투자비", fmtMoney(r.totalUses)], ["투입 자기자본", fmtMoney(r.equity)], ["1년차 NOI", fmtMoney(r.years[0].noi)], ["매입 Cap Rate", fmtPct(r.goingInCap)], ["자산 IRR(무차입)", fmtPct(r.unleveredIrr)], ["자기자본 IRR(차입)", fmtPct(r.leveredIrr)], ["Equity Multiple", fmtX(r.equityMultiple)], ["총투자수익률(ROI)", fmtPct(r.roi)], ["자기자본수익률(누적)", fmtPct(r.roe)], [`자산 NPV(할인율 ${i.assetDiscountPct}%)`, fmtMoney(r.assetNpv)], [`자기자본 NPV(요구수익률 ${i.equityDiscountPct}%)`, fmtMoney(r.equityNpv)], ["평균 CoC", fmtPct(r.avgCoc)], ["LTV", fmtPct(r.ltv, 1)], ["DSCR(1년차)", fmtX(r.dscr)], ["Debt Yield", fmtPct(r.debtYield)]] },
      { heading: "입력 데이터", kv: [["임대면적", fmtArea(i.leasableArea, area)], ["월 임대료 / 관리비(평당)", `${fmtNum(i.rentPerPy)}원 / ${fmtNum(i.mgmtFeePerPy)}원`], ["공실률", `${i.vacancyPct}%`], ["공실 적용 항목", [i.vacRent && "임대료", i.vacMgmt && "관리비", i.vacOther && "기타수입"].filter(Boolean).join(", ") || "없음"], ["1년차 운영비(OPEX)", fmtMoney(i.opex)], ["초기 / 연간 CAPEX", `${fmtMoney(i.initialCapex)} / ${fmtMoney(i.annualCapex)}`], ["임대료 / 운영비 상승률", `${i.rentGrowthPct}% / ${i.opexGrowthPct}%`], ["승계 보증금", fmtMoney(i.deposit)], ["대출", `${fmtMoney(i.loanAmount)}, 연 ${i.loanRatePct}%, ${REPAYMENT_LABEL[i.repayment]}`], ["대출 만기", i.loanTermYears > 0 ? `${i.loanTermYears}년, 이후 ${i.refiRatePct}%로 재대출` : "보유기간과 같음"], ["보유기간 / 매각 Cap Rate", `${i.holdYears}년 / ${i.exitCapPct}%`], ["매각가 기준 NOI", i.exitBasis === "forward" ? "매각 다음 해" : "매각 연도"]] },
      trace(creTrace(i, r)),
      ...market,
      { heading: "연도별 NOI", bars: r.years.map((y) => ({ label: `${y.year}년차`, value: y.noi, display: fmtMoney(y.noi) })) },
      { heading: "연도별 현금흐름표 (단위: 억원)", table: { head: ["항목", ...r.years.map((y) => `${y.year}년차`)], rows: ([["GPI", "gpi"], ["공실손실", "vacancyLoss"], ["EGI", "egi"], ["운영비", "opex"], ["NOI", "noi"], ["CAPEX", "capex"], ["이자", "interest"], ["원금상환", "principal"], ["세전현금흐름", "btcf"]] as const).map(([l, k]) => [l, ...r.years.map((y) => fmtEok(y[k], 2))]).concat([["DSCR(배)", ...r.years.map((y) => (y.dscr == null ? "—" : y.dscr.toFixed(2)))]]) } },
      { heading: "매각 분석", kv: [["기준 NOI", fmtMoney(r.exit.noiBasis)], ["예상 매각가격", fmtMoney(r.exit.grossPrice)], ["매각비용", fmtMoney(r.exit.sellingCost)], ["대출 상환", fmtMoney(r.exit.loanPayoff)], ["보증금 인계", fmtMoney(r.exit.depositReturn)], ["자기자본 회수액", fmtMoney(r.exit.netToEquity)]] },
      { heading: "대출 상환표 (단위: 억원)", table: { head: ["연차", "기초잔액", "이자", "원금", "원리금", "기말잔액"], rows: r.loan.map((l) => [`${l.year}`, fmtEok(l.opening, 2), fmtEok(l.interest, 2), fmtEok(l.principal, 2), fmtEok(l.payment, 2), fmtEok(l.closing, 2)]) } },
      { heading: "손익분기점", kv: [["손익분기 점유율(1년차)", fmtPct(r.breakEven.occupancy, 1)], ["손익분기 임대료(평당 월)", r.breakEven.rentPerPy == null ? "—" : `${fmtNum(r.breakEven.rentPerPy, 0)}원`], ["원금회수 매각가", fmtMoney(r.breakEven.exitPrice)], ["원금회수 매각 Cap Rate", fmtPct(r.breakEven.exitCap)], ["원금회수 매입가(IRR 0%)", fmtMoney(be)], [`요구수익률 충족 매입가(IRR ${i.equityDiscountPct}%)`, fmtMoney(req)], [`자산 할인율 충족 매입가(${i.assetDiscountPct}%)`, fmtMoney(priceForAssetReturn(i))]] },
      { heading: "시나리오 비교", table: { head: ["항목", ...sc.map((x) => SCENARIO_LABEL[x.id])], rows: [["임대료(평당 월)", ...sc.map((x) => `${fmtNum(x.input.rentPerPy, 0)}원`)], ["공실률", ...sc.map((x) => `${fmtNum(x.input.vacancyPct)}%`)], ["운영비(1년차)", ...sc.map((x) => fmtMoney(x.input.opex))], ["대출금리", ...sc.map((x) => `${fmtNum(x.input.loanRatePct)}%`)], ["매각 Cap Rate", ...sc.map((x) => `${fmtNum(x.input.exitCapPct)}%`)], ["임대료 상승률", ...sc.map((x) => `${fmtNum(x.input.rentGrowthPct)}%`)], ["자산 IRR", ...sc.map((x) => fmtPct(x.result.unleveredIrr))], ["자기자본 IRR", ...sc.map((x) => fmtPct(x.result.leveredIrr))], ["자기자본 NPV", ...sc.map((x) => fmtMoney(x.result.equityNpv))], ["DSCR(1년차)", ...sc.map((x) => fmtX(x.result.dscr))], ["예상 매각가격", ...sc.map((x) => fmtMoney(x.result.exit.grossPrice))]] } },
      gridTable("민감도: 자기자본 IRR", creSensitivity(i), (v) => fmtPct(v, 1)),
      tornado("변수별 IRR 영향", creTornado(i), (v) => fmtPct(v, 1)),
      riskTable(r.risks),
      ...opinion,
      limits(["법인세·소득세, 부가가치세, 공실에 따른 보증금 반환은 반영하지 않은 세전 분석입니다.", ...(r.irrNote ? [r.irrNote] : [])]),
    );
  } else if (p.type === "dev") {
    const i = normalizeDev(p.data), r = analyzeDev(i), pct = (v: number) => fmtPct(v / r.totalCost, 1), b = buildable(i), presale = i.revenueMode === "presale";
    const loan = (l: string, lim: number, rate: number, peak: number, int: number) => [l, fmtMoney(lim), i.financeMode === "auto" ? `${rate}%` : "—", fmtMoney(peak), i.financeMode === "auto" ? fmtMoney(int) : "—"];
    const top = (k: "senior" | "mezz" | "junior") => Math.max(...r.months.map((m) => m[k]));
    s.push(
      { heading: "사업 개요", text: para(p.notes?.overview).length ? para(p.notes?.overview) : [`대지 ${fmtArea(i.siteArea, area)}(${i.zone})에 총연면적 ${fmtArea(r.totalGfa, area)}의 ${DEV_TYPE_LABEL[i.type]}을(를) 개발해 ${presale ? "분양하는" : "준공 후 통매각하는"} 사업입니다. 총사업비는 ${fmtMoney(r.totalCost)}, 착공 준비 ${i.preMonths}개월과 공사 ${i.buildMonths}개월을 가정했습니다.`] },
      { heading: "핵심 지표", kv: [["개발 유형", DEV_TYPE_LABEL[i.type]], [presale ? "총분양수익" : "예상 매각가", fmtMoney(r.revenue)], ["총사업비", fmtMoney(r.totalCost)], ["사업이익(세전)", fmtMoney(r.profit)], ["사업수익률(매출 대비)", fmtPct(r.marginOnRevenue, 1)], ["사업수익률(사업비 대비)", fmtPct(r.marginOnCost, 1)], ["자기자본수익률(누적)", fmtPct(r.roe, 1)], ["자기자본 IRR(연환산)", fmtPct(r.equityIrr, 1)], ["자기자본비율", fmtPct(i.equity / r.totalCost, 1)], ["최대 대출잔액", fmtMoney(r.peakLoan)], ["최대 자금 부족액", fmtMoney(r.funding.shortfall)], ...(presale ? [["손익분기 분양가(평당)", fmtMoney(r.breakEvenPricePerPy)], ["손익분기 분양률", fmtPct(r.breakEvenSellThrough, 1)]] : [["손익분기 매각가", fmtMoney(r.breakEvenExitValue)]]) as [string, string][]] },
      { heading: "건축 규모 검토", kv: [["대지면적", fmtArea(i.siteArea, area)], ["용도지역", i.zone], ["건폐율 / 용적률(입력)", `${i.bcrPct}% / ${i.farPct}%`], ["시행령상 상한", b.legalFar == null ? "—" : `${b.legalBcr}% / ${b.legalFar}%`], ["최대 지상 연면적", fmtArea(b.maxAbove, area)], ["지상 / 지하 연면적(계획)", `${fmtArea(i.gfaAbove, area)} / ${fmtArea(i.gfaBelow, area)}`], ["계획 용적률", `${fmtNum(r.actualFarPct, 1)}%`], ["남는 용적", fmtArea(b.spare, area)], [presale ? "분양면적" : "임대면적", fmtArea(i.salesArea, area)], ["분양·임대면적 비율", fmtPct(b.efficiency, 1)]] },
      trace(devTrace(i, r)),
      ...market,
      { heading: "총사업비 구성", table: { head: ["항목", "금액", "비중"], rows: [...costRows(r), ["합계", r.totalCost] as [string, number]].map(([l, v]) => [l, fmtMoney(v), pct(v)]) } },
      { heading: "자금조달 구조", bars: ([["자기자본", r.funding.equity], ["대출(누적 인출, 차환 제외)", r.funding.loan], ["분양수입 충당", r.funding.receipts], ["부족자금", r.funding.shortfall]] as [string, number][]).filter(([, v]) => v > 0).map(([label, value]) => ({ label, value, display: `${fmtMoney(value)} (${pct(value)})` })) },
      { heading: "대출 구조", table: { head: ["구분", "약정한도", "금리", "최대 잔액", "이자 합계"], rows: [...(i.bridgeLimit > 0 ? [loan("브릿지론", i.bridgeLimit, i.bridgeRatePct, r.peakBridge, r.interestBy.bridge)] : []), loan("본PF 선순위", i.loanLimit, i.loanRatePct, top("senior"), r.interestBy.senior), ...(i.mezzLimit > 0 ? [loan("본PF 중순위", i.mezzLimit, i.mezzRatePct, top("mezz"), r.interestBy.mezz)] : []), ...(i.juniorLimit > 0 ? [loan("본PF 후순위", i.juniorLimit, i.juniorRatePct, top("junior"), r.interestBy.junior)] : [])] } },
      { heading: "분기별 자금수지 (단위: 억원)", table: { head: ["분기", "수입", "토지비", "공사비", "기타", "금융비", "대출 잔액"], rows: quarterly(r.months).map((q) => [q.label, fmtEok(q.revenue), fmtEok(q.land), fmtEok(q.construction), fmtEok(q.soft), fmtEok(q.finance), fmtEok(q.loanBalance)]) } },
      gridTable("민감도: 사업이익 (억원)", devSensitivity(i), (v) => fmtEok(v)),
      tornado("변수별 사업이익 영향", devTornado(i), (v) => fmtMoney(v)),
      { heading: "위험 시뮬레이션", table: { head: ["상황", "변화", "사업이익", "이익 변화", "자금 부족액", "최대 대출잔액", "자기자본 IRR"], rows: devStress(i).map((x) => [x.name, x.change, fmtMoney(x.profit), x.dProfit ? fmtMoney(x.dProfit) : "—", fmtMoney(x.shortfall), fmtMoney(x.peakLoan), fmtPct(x.equityIrr, 1)]) } },
      riskTable(r.risks),
    );
    if (r.warnings.length) s.push({ heading: "입력값 점검", text: r.warnings });
    s.push(...opinion, limits(["법인세와 부가가치세는 반영하지 않은 세전 분석이며, 준공까지 팔리지 않은 물량의 가치는 0으로 봅니다.", "세율, 부담금, 용적률 상한은 지역과 시점에 따라 다릅니다. 관할 지자체 조례와 최신 법령으로 확인하세요.", "지연 시나리오는 이자와 자금 투입 시점만 반영하고 물가상승과 지체상금은 제외했습니다."]));
  } else if (p.type === "land") {
    const f = p.data; const r = scoreLand(f);
    const facts: [string, Fact<unknown> | undefined, string][] = [
      ["용도지역", f.zone, f.zone?.value ?? ""], ["개발제한구역", f.greenbelt, f.greenbelt?.value ? "해당" : "해당 없음"], ["건폐율", f.bcr, `${f.bcr?.value}%`], ["용적률", f.far, `${f.far?.value}%`],
      ["최근접 역 거리", f.stationDistance, `${fmtNum(f.stationDistance?.value)}m`], ["접도 폭", f.roadWidth, `${f.roadWidth?.value}m`], ["건축물 경과연수", f.buildingAge, `${f.buildingAge?.value}년`], ["토지 이용 현황", f.landUse, f.landUse?.value ?? ""],
      ["공시지가", f.officialPrice, `${fmtNum(f.officialPrice?.value)}원/㎡`], ["실거래", f.deals, `${f.deals?.value.length}건`], ["규제", f.regulations, f.regulations?.value.join(", ") || "등록된 규제 없음"],
      ...(Object.keys(LAND_CHOICES) as ChoiceKey[]).map((k): [string, Fact<unknown> | undefined, string] => [LAND_CRITERIA.find((c) => c.key === k)!.label, f[k], LAND_CHOICES[k].options[f[k]?.value ?? ""]?.[0] ?? ""]),
    ];
    s.push(
      { heading: "검토 개요", text: para(p.notes?.overview).length ? para(p.notes?.overview) : [`${f.address || "주소 미입력"} 토지의 개발 여건을 확인된 자료만으로 평가했습니다.`] },
      { heading: "평가 결과", kv: [["주소", f.address], ["개발 잠재력 점수", r.score == null ? "자료 부족으로 산정 보류" : `${r.score}점 (${r.grade})`], ["가능한 점수 범위", `${r.range[0]}~${r.range[1]}점`], ["자료 확보율", fmtPct(r.completeness, 0)], ["실제 개발 확률", "산출하지 않음 (점수는 확률이 아님)"]] },
      { heading: "구분별 평가", table: { head: ["구분", "배점", "점수", "자료 확보율", "읽는 법"], rows: r.groups.map((g) => [g.label, `${g.weight}`, g.score == null ? "보류" : `${g.score}`, fmtPct(g.completeness, 0), LAND_GROUPS[g.id].note]) } },
      ...market,
      { heading: "평가 근거와 배점 이유", table: { head: ["항목", "배점", "점수", "근거", "배점 이유"], rows: r.factors.map((x) => [x.label, `${x.weight}`, x.score == null ? "제외" : `${Math.round(x.score)}`, x.reason, LAND_CRITERIA.find((c) => c.key === x.key)!.why]) } },
      { heading: "확인 자료와 출처", table: { head: ["항목", "값", "구분", "출처", "기준일"], rows: facts.map(([l, x, v]) => (x ? [l, v, STATUS[x.status], x.source, x.asOf] : [l, "미확인", "—", "—", "—"])) } },
    );
    if (f.plans?.value.length) s.push({ heading: "주변 개발·도시계획", table: { head: ["계획", "단계", "출처", "발표일"], rows: f.plans.value.map((x) => [x.name, PLAN_STATUS_LABEL[x.status], x.source, x.date]) } });
    s.push({ heading: "긍정 요인", text: r.positives.length ? r.positives : ["없음"] }, { heading: "부정 요인", text: r.negatives.length ? r.negatives : ["없음"] }, { heading: "불확실성", text: r.uncertainties.length ? r.uncertainties : ["없음"] }, { heading: "개발사업 위험", text: r.risks }, ...opinion, limits(["배점은 통계로 추정한 값이 아니라 실무 검토 순서를 반영한 이 앱의 기준입니다.", "공식 발표가 없는 계획은 추론으로 표시하고 점수에 반영하지 않았습니다."]));
  } else if (p.type === "site") {
    const f = p.data; const g = { good: "양호", fair: "보통", poor: "미흡", none: "미확인" };
    s.push({ heading: "조사 개요", kv: [["주소", f.address || "—"], ["방문일", f.visitDate || "—"], ["조사자", f.visitors || "—"], ["조사 목적", f.purpose || "—"], ["자산 유형", f.assetType || "—"]] },
      { heading: "현장 점검표", table: { head: ["항목", "평가"], rows: SITE_CHECKS.map((c) => [c, g[f.checks[c] ?? "none"]]) } });
    ([["교통·접근성", f.access], ["주변 환경·상권", f.surroundings], ["건물 현황", f.building], ["임차 현황", f.tenants], ["임대료 조사", f.rentSurvey], ["강점", f.positives], ["약점", f.negatives], ["종합 의견", f.opinion]] as const).forEach(([heading, t]) => t.trim() && s.push({ heading, text: t.trim().split(/\n+/) }));
  } else if (p.type === "rent") {
    const f = p.data; const errs = validateRent(f);
    if (errs.length) { s.push({ heading: "입력값 점검", text: errs }); return doc; }
    const r = analyzeRent(f); const yr = (v: number | null) => (v == null ? "—" : `${v.toFixed(2)}년`);
    s.push(
      { heading: "핵심 지표", kv: [["자산", f.asset || "—"], ["기준일", f.asOf], ["전체 임대가능면적", fmtArea(f.totalArea, area)], ["임대 중 면적", fmtArea(r.area, area)], ["공실률", fmtPct(1 - r.occupancy, 1)], ["WALE(임대료 기준)", yr(r.waleRent)], ["WALE(면적 기준)", yr(r.waleArea)], ["월 임대료", fmtMoney(r.rent)], ["월 관리비", fmtMoney(r.mgmt)], ["보증금 합계", fmtMoney(r.deposit)]] },
      { heading: "임차인별 계약", table: { head: ["임차인", "층·호", "면적", "보증금", "월 임대료", "월 관리비", "시작일", "만기일", "상태"], rows: r.rows.map((l) => [l.tenant || "—", l.floor || "—", fmtArea(l.area, area), fmtMoney(l.deposit), fmtMoney(l.rent), fmtMoney(l.mgmt), l.start, l.end, { active: "임대 중", future: "시작 전", expired: "만기 지남" }[l.state]]), note: "합계와 WALE은 기준일에 임대 중인 계약만 포함합니다." } },
      { heading: "연도별 만기", table: { head: ["만기 연도", "계약", "면적", "월 임대료", "임대료 비중"], rows: r.years.map((y) => [`${y.year}년`, `${y.count}건`, fmtArea(y.area, area), fmtMoney(y.rent), fmtPct(y.rentShare, 1)]) } },
      riskTable(r.risks),
    );
  } else {
    const f = p.data; const a = amSummary(f);
    s.push({ heading: "가치제고 효과", kv: [["대상 자산", f.asset || "—"], ["현재 NOI", fmtMoney(f.currentNoi)], ["적용 Cap Rate", `${f.capRatePct}%`], ["현재 환원가치", fmtMoney(a.before)], ["개선 후 환원가치", fmtMoney(a.after)], ["총 CAPEX", fmtMoney(a.capex)], ["순가치 창출", fmtMoney(a.net)]] },
      { heading: "개선 과제", table: { head: ["과제", "CAPEX", "연 NOI 증가", "가치 상승분", "순가치", "회수기간", "소요기간"], rows: a.rows.map((x) => [x.name || "—", fmtMoney(x.capex), fmtMoney(x.noiDelta), fmtMoney(x.uplift), fmtMoney(x.net), x.payback == null ? "—" : `${x.payback.toFixed(1)}년`, `${fmtNum(x.months)}개월`]) } });
    ([["현황", f.situation], ["문제 진단", f.diagnosis], ["개선 전략", f.strategy], ["실행 계획", f.plan], ["위험과 대응", f.risks]] as const).forEach(([heading, t]) => t.trim() && s.push({ heading, text: t.trim().split(/\n+/) }));
  }
  return doc;
}

export function quarterly(ms: ReturnType<typeof analyzeDev>["months"]) {
  const out: { label: string; revenue: number; land: number; construction: number; soft: number; finance: number; loanBalance: number; equityIn: number }[] = [];
  ms.forEach((m) => {
    const q = m.month === 0 ? 0 : Math.ceil(m.month / 3);
    const row = (out[q] ??= { label: q === 0 ? "토지매입" : `${q}분기`, revenue: 0, land: 0, construction: 0, soft: 0, finance: 0, loanBalance: 0, equityIn: 0 });
    row.revenue += m.revenue; row.land += m.land; row.construction += m.construction; row.soft += m.soft; row.finance += m.finance; row.equityIn += m.equityIn; row.loanBalance = m.loanBalance;
  });
  return out;
}

/** AI에 전달할 텍스트. 계산 엔진 결과만 담습니다. */
export function reportToText(d: ReportDoc): string {
  return [`# ${d.title} (${d.type}${d.sample ? ", 예시 데이터" : ""}, ${d.date})`, ...d.sections.map((s) => [`## ${s.heading}`, ...(s.text ?? []), ...(s.kv ?? []).map(([k, v]) => `- ${k}: ${v}`), ...(s.bars ?? []).map((b) => `- ${b.label}: ${b.display}`), ...(s.table ? [s.table.head.join(" | "), ...s.table.rows.map((r) => r.join(" | "))] : [])].join("\n"))].join("\n\n");
}
