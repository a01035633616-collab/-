import ExcelJS from "exceljs";
import { analyzeCre, normalizeCre, type CreInput } from "../engine/cre";
import { analyzeDev, COST_LABEL, DEV_TYPE_LABEL, normalizeDev, type DevInput, type DevResult } from "../engine/dev";
import { pmt, REPAYMENT_LABEL } from "../engine/finance";
import type { Project } from "../projects";
import { buildReport } from "../report";
import { SQM_PER_PYEONG, type AreaUnit } from "../units";
import { download, fileName } from "./download";

const WON = '#,##0;[Red]-#,##0;"-"', PCT = "0.00%", NUM = "#,##0.##", X = '0.00"배"';
const FONT = "맑은 고딕";
type Val = number | string | null;
type Sheet = ExcelJS.Worksheet;
const col = (n: number): string => (n > 26 ? col(Math.floor((n - 1) / 26)) : "") + String.fromCharCode(65 + ((n - 1) % 26));

function style(c: ExcelJS.Cell, o: { bold?: boolean; input?: boolean; head?: boolean; fmt?: string } = {}) {
  c.font = { name: FONT, size: 10, bold: o.bold || o.head, color: { argb: o.input ? "FF1F4FB5" : "FF182030" } };
  if (o.input) c.fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FFFFF9E6" } };
  if (o.head) { c.fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FFE4E8F0" } }; c.alignment = { horizontal: "center", vertical: "middle", wrapText: true }; }
  if (o.fmt) c.numFmt = o.fmt;
}
/** 수식과 엔진 계산값을 함께 넣어, 재계산하지 않는 뷰어에서도 값이 보이게 합니다. */
function fx(ws: Sheet, a: string, formula: string, result: Val, fmt?: string, bold?: boolean) {
  const c = ws.getCell(a); c.value = { formula, result: result ?? undefined } as ExcelJS.CellFormulaValue; style(c, { fmt, bold });
}
const put = (ws: Sheet, a: string, v: Val, o?: Parameters<typeof style>[1]) => { const c = ws.getCell(a); c.value = v; style(c, o); };
const widths = (ws: Sheet, w: number[]) => w.forEach((x, i) => { ws.getColumn(i + 1).width = x; });

/** 입력 시트를 만들고 이름 → 절대참조 맵을 돌려줍니다. */
function inputs(wb: ExcelJS.Workbook, rows: [string, string, number | string, string?][], note: string) {
  const ws = wb.addWorksheet("입력값"); widths(ws, [30, 20, 60]);
  put(ws, "A1", "입력값", { bold: true }); put(ws, "A2", note); 
  ["항목", "값", "비고"].forEach((h, i) => put(ws, `${col(i + 1)}4`, h, { head: true }));
  const ref: Record<string, string> = {};
  rows.forEach(([key, label, v, fmt], i) => { const r = i + 5; put(ws, `A${r}`, label); put(ws, `B${r}`, v, { input: true, fmt }); ref[key] = `입력값!$B$${r}`; });
  ws.views = [{ state: "frozen", ySplit: 4 }];
  return ref;
}

const YES = "적용", NO = "미적용";
function creSheets(wb: ExcelJS.Workbook, raw: CreInput) {
  const i = normalizeCre(raw);
  const r = analyzeCre(i);
  const N = i.holdYears;
  const I = inputs(wb, [
    ["price", "매입가격 (원)", i.purchasePrice, WON], ["acq", "취득 부대비용률", i.acquisitionCostPct / 100, PCT], ["capex0", "초기 CAPEX (원)", i.initialCapex, WON], ["py", "임대면적 (평)", i.leasableArea / SQM_PER_PYEONG, NUM],
    ["rent", "월 임대료 (원/평)", i.rentPerPy, WON], ["mgmt", "월 관리비 (원/평)", i.mgmtFeePerPy, WON], ["other", "연간 기타수입 (원)", i.otherIncome, WON], ["dep", "승계 보증금 (원)", i.deposit, WON], ["vac", "공실률", i.vacancyPct / 100, PCT], ["vR", "임대료에 공실 적용", i.vacRent ? YES : NO], ["vM", "관리비에 공실 적용", i.vacMgmt ? YES : NO], ["vO", "기타수입에 공실 적용", i.vacOther ? YES : NO],
    ["opex", "연간 운영비 (원)", i.opex, WON], ["opexG", "운영비 상승률", i.opexGrowthPct / 100, PCT], ["capex", "연간 CAPEX (원)", i.annualCapex, WON], ["rentG", "임대료 상승률", i.rentGrowthPct / 100, PCT],
    ["loan", "대출금액 (원)", i.loanAmount, WON], ["rate", "대출금리", i.loanRatePct / 100, PCT], ["fee", "대출수수료율", i.loanFeePct / 100, PCT], ["rep", "상환방식", REPAYMENT_LABEL[i.repayment]], ["am", "일부상환율 (최초 원금 대비, 연)", i.annualAmortPct / 100, PCT], ["term", "대출 만기 (개월, 0 = 보유기간과 같음)", Math.round(i.loanTermYears * 12), NUM], ["refi", "만기 뒤 재대출 금리", i.refiRatePct / 100, PCT], ["n", "분할상환 기간 (개월)", Math.round(i.amortYears * 12), NUM], ["grace", "거치기간 (개월)", Math.round(i.graceYears * 12), NUM],
    ["cap", "매각 Cap Rate", i.exitCapPct / 100, PCT], ["basis", "매각가 기준 (다음해 / 당해)", i.exitBasis === "forward" ? "다음해" : "당해"], ["sell", "매각비용률", i.sellingCostPct / 100, PCT], ["dA", "자산 할인율", i.assetDiscountPct / 100, PCT], ["dE", "자기자본 요구수익률", i.equityDiscountPct / 100, PCT],
  ], `노란색 칸을 바꾸면 다른 시트가 다시 계산됩니다. 보유기간(${N}년)은 앱에서 바꿔 다시 내보내세요.`);
  put(wb.getWorksheet("입력값")!, I.rep.replace("입력값!", "").replace(/\$/g, "").replace("B", "C"), `${Object.values(REPAYMENT_LABEL).join(" / ")} 중 하나`);

  // 월별 대출
  const L = wb.addWorksheet("대출 월별"); widths(L, [9, 18, 16, 16, 18]);
  ["개월", "기초잔액", "이자", "원금", "기말잔액"].forEach((h, k) => put(L, `${col(k + 1)}1`, h, { head: true }));
  const P = i.loanAmount, term = Math.round(i.loanTermYears * 12), nM = Math.round(i.amortYears * 12), g = Math.round(i.graceYears * 12);
  let bal = P;
  for (let m = 1; m <= N * 12; m++) {
    const x = m + 1, rm = (term > 0 && m > term ? i.refiRatePct : i.loanRatePct) / 1200, int = bal * rm, left = g + nM - m + 1, R = `IF(AND(${I.term}>0,A${x}>${I.term}),${I.refi},${I.rate})/12`;
    let prin = 0;
    if (i.repayment === "partial" && m > g) prin = Math.min(bal, (P * i.annualAmortPct) / 1200);
    else if (i.repayment !== "bullet" && m > g) prin = left <= 1 ? bal : Math.min(bal, i.repayment === "annuity" ? pmt(rm, left, bal) - int : P / nM);
    put(L, `A${x}`, m); fx(L, `B${x}`, m === 1 ? I.loan : `E${x - 1}`, bal, WON); fx(L, `C${x}`, `B${x}*${R}`, int, WON);
    fx(L, `D${x}`, `IF(OR(${I.rep}="${REPAYMENT_LABEL.bullet}",A${x}<=${I.grace}),0,IF(${I.rep}="${REPAYMENT_LABEL.partial}",MIN(B${x},${I.loan}*${I.am}/12),IF(A${x}>=${I.grace}+${I.n},B${x},MIN(B${x},IF(${I.rep}="${REPAYMENT_LABEL.annuity}",IF(${R}=0,B${x}/(${I.grace}+${I.n}-A${x}+1),-PMT(${R},${I.grace}+${I.n}-A${x}+1,B${x}))-C${x},${I.loan}/${I.n})))))`, prin, WON);
    bal = Math.max(0, bal - prin); if (bal < 1e-6) bal = 0;
    fx(L, `E${x}`, `B${x}-D${x}`, bal, WON);
  }
  L.views = [{ state: "frozen", ySplit: 1 }];

  // 현금흐름: B=0년, C..=1..N년, 마지막=매각 다음해(NOI만)
  const C = wb.addWorksheet("현금흐름"); widths(C, [26, 18, ...Array(N + 1).fill(18)]);
  put(C, "A1", "(단위: 원)", { head: true });
  for (let y = 0; y <= N + 1; y++) put(C, `${col(y + 2)}1`, y === 0 ? "0년(매입)" : y === N + 1 ? `${y}년차(매각 기준)` : `${y}년차`, { head: true });
  const labels = ["GPI", "공실손실", "EGI", "운영비", "NOI", "CAPEX", "이자", "원금상환", "세전현금흐름", "DSCR", "CoC", "무차입 현금흐름", "자기자본 현금흐름"];
  labels.forEach((l, k) => put(C, `A${k + 2}`, l, { bold: ["EGI", "NOI", "세전현금흐름", "자기자본 현금흐름"].includes(l) }));
  const S = "요약!$B$";
  const lastC = col(N + 2);
  for (let y = 1; y <= N + 1; y++) {
    const c = col(y + 2), d = r.years[y - 1];
    const gpi = d?.gpi ?? ((i.rentPerPy + i.mgmtFeePerPy) * (i.leasableArea / SQM_PER_PYEONG) * 12 + i.otherIncome) * (1 + i.rentGrowthPct / 100) ** (y - 1);
    const vac = ((((i.vacRent ? i.rentPerPy : 0) + (i.vacMgmt ? i.mgmtFeePerPy : 0)) * (i.leasableArea / SQM_PER_PYEONG) * 12 + (i.vacOther ? i.otherIncome : 0)) * (1 + i.rentGrowthPct / 100) ** (y - 1) * i.vacancyPct) / 100, op = i.opex * (1 + i.opexGrowthPct / 100) ** (y - 1);
    fx(C, `${c}2`, `((${I.rent}+${I.mgmt})*${I.py}*12+${I.other})*(1+${I.rentG})^${y - 1}`, gpi, WON); fx(C, `${c}3`, `-((IF(${I.vR}="${YES}",${I.rent},0)+IF(${I.vM}="${YES}",${I.mgmt},0))*${I.py}*12+IF(${I.vO}="${YES}",${I.other},0))*(1+${I.rentG})^${y - 1}*${I.vac}`, -vac, WON); fx(C, `${c}4`, `${c}2+${c}3`, gpi - vac, WON, true);
    fx(C, `${c}5`, `-${I.opex}*(1+${I.opexG})^${y - 1}`, -op, WON); fx(C, `${c}6`, `${c}4+${c}5`, gpi - vac - op, WON, true);
    if (!d) continue;
    const a = (y - 1) * 12 + 2, b = y * 12 + 1;
    fx(C, `${c}7`, `-${I.capex}`, -d.capex, WON); fx(C, `${c}8`, `-SUM('대출 월별'!C${a}:C${b})`, -d.interest, WON); fx(C, `${c}9`, `-SUM('대출 월별'!D${a}:D${b})`, -d.principal, WON);
    fx(C, `${c}10`, `SUM(${c}6:${c}9)`, d.btcf, WON, true); fx(C, `${c}11`, `IF(${c}8+${c}9=0,"-",-${c}6/(${c}8+${c}9))`, d.dscr ?? "-", X); fx(C, `${c}12`, `${c}10/${S}5`, d.coc, PCT);
    fx(C, `${c}13`, `${c}6+${c}7${y === N ? `+${S}8-${S}9` : ""}`, r.unleveredFlows[y], WON); fx(C, `${c}14`, `${c}10${y === N ? `+${S}12` : ""}`, r.leveredFlows[y], WON, true);
  }
  fx(C, "B13", `-(${I.price}*(1+${I.acq})+${I.capex0})`, r.unleveredFlows[0], WON); fx(C, "B14", `-${S}5`, r.leveredFlows[0], WON, true);
  C.views = [{ state: "frozen", xSplit: 1, ySplit: 1 }];

  const Z = wb.addWorksheet("요약"); widths(Z, [30, 22, 60]);
  ["항목", "값", "계산식"].forEach((h, k) => put(Z, `${col(k + 1)}1`, h, { head: true }));
  const f = (row: number, l: string, formula: string, v: Val, fmt: string, d: string) => { put(Z, `A${row}`, l); fx(Z, `B${row}`, formula, v, fmt, true); put(Z, `C${row}`, d); };
  const U = `현금흐름!B13:${lastC}13`, E = `현금흐름!B14:${lastC}14`, U1 = `현금흐름!C13:${lastC}13`, E1 = `현금흐름!C14:${lastC}14`;
  f(2, "취득 부대비용", `${I.price}*${I.acq}`, r.acquisitionCost, WON, "매입가격 × 부대비용률");
  f(3, "대출수수료", `${I.loan}*${I.fee}`, r.loanFee, WON, "대출금액 × 수수료율");
  f(4, "총투자비", `${I.price}+B2+${I.capex0}+B3`, r.totalUses, WON, "매입가격 + 부대비용 + 초기 CAPEX + 대출수수료");
  f(5, "투입 자기자본", `B4-${I.loan}-${I.dep}`, r.equity, WON, "총투자비 − 대출 − 승계 보증금");
  f(6, "매입 Cap Rate", `현금흐름!C6/${I.price}`, r.goingInCap, PCT, "1년차 NOI ÷ 매입가격");
  f(7, "매각 기준 NOI", `IF(${I.basis}="다음해",현금흐름!${col(N + 3)}6,현금흐름!${col(N + 2)}6)`, r.exit.noiBasis, WON, "입력값의 매각가 기준에 따름");
  f(8, "매각가격", `MAX(0,B7/${I.cap})`, r.exit.grossPrice, WON, "기준 NOI ÷ 매각 Cap Rate"); f(9, "매각비용", `B8*${I.sell}`, r.exit.sellingCost, WON, "매각가격 × 매각비용률");
  f(10, "대출 상환", `'대출 월별'!E${N * 12 + 1}`, r.exit.loanPayoff, WON, "매각 시점 대출 잔액"); f(11, "보증금 인계", I.dep, r.exit.depositReturn, WON, "승계 보증금");
  f(12, "자기자본 회수액", "B8-B9-B10-B11", r.exit.netToEquity, WON, "매각가격 − 매각비용 − 대출 − 보증금");
  f(13, "자산(무차입) IRR", `IFERROR(IRR(${U}),"계산 불가")`, r.unleveredIrr ?? "계산 불가", PCT, "무차입 현금흐름의 IRR"); f(14, "자기자본 IRR", `IFERROR(IRR(${E}),"계산 불가")`, r.leveredIrr ?? "계산 불가", PCT, "자기자본 현금흐름의 IRR");
  f(15, "자산 NPV", `NPV(${I.dA},${U1})+현금흐름!B13`, r.assetNpv, WON, "자산 할인율 적용"); f(16, "자기자본 NPV", `NPV(${I.dE},${E1})+현금흐름!B14`, r.equityNpv, WON, "자기자본 요구수익률 적용");
  f(17, "Equity Multiple", `SUM(${E1})/B5`, r.equityMultiple, X, "총회수액 ÷ 자기자본"); f(18, "자기자본수익률(누적)", "B17-1", r.roe, PCT, "총이익 ÷ 자기자본");
  f(19, "LTV", `${I.loan}/${I.price}`, r.ltv, PCT, "대출금액 ÷ 매입가격"); f(20, "Debt Yield", `IF(${I.loan}=0,"-",현금흐름!C6/${I.loan})`, r.debtYield ?? "-", PCT, "1년차 NOI ÷ 대출금액");
  f(21, "투자수익률(ROI)", `SUM(${U})/-현금흐름!B13`, r.roi, PCT, "무차입 총이익 ÷ 자산 투자비");
}

function devSheets(wb: ExcelJS.Workbook, raw: DevInput) {
  const i = normalizeDev(raw), r = analyzeDev(i), c = r.costs, N = r.months.length - 1, pre = i.revenueMode === "presale", auto = i.financeMode === "auto", start = i.preMonths;
  type Row = [string, string, number | string, string?];
  const I = inputs(wb, [
    ["type", "개발 유형", DEV_TYPE_LABEL[i.type]], ["land", "토지 매입비 (원)", i.landPrice, WON], ["tax", "취득세율 등", i.landTaxPct / 100, PCT], ["lx", "토지 부대비용률", i.landExtraPct / 100, PCT],
    ["gA", "지상 연면적 (평)", i.gfaAbove / SQM_PER_PYEONG, NUM], ["gB", "지하 연면적 (평)", i.gfaBelow / SQM_PER_PYEONG, NUM], ["cA", "지상 공사비 (원/평)", i.constructionPerPy, WON], ["cB", "지하 공사비 (원/평)", i.belowPerPy || i.constructionPerPy, WON],
    ...(pre ? ([["area", "분양면적 (평)", i.salesArea / SQM_PER_PYEONG, NUM], ["price", "분양가 (원/평)", i.salesPricePerPy, WON], ["sold", "준공까지 분양률", i.sellThroughPct / 100, PCT]] as Row[]) : ([["noi", "안정화 NOI (원/년)", i.stabilizedNoi, WON], ["cap", "매각 Cap Rate", i.exitCapPct / 100, PCT]] as Row[])),
    ["design", "설계비 (원)", i.designCost, WON], ["permit", "인허가 비용 (원)", i.permitCost, WON], ["demo", "철거비 (원)", i.demolitionCost, WON], ["sup", "감리비 (원)", i.supervisionCost, WON], ["levy", "각종 부담금 (원)", i.levyCost, WON], ["mkt", "마케팅비율 (매출 대비)", i.marketingPct / 100, PCT], ["trust", "신탁·관리 보수 (원)", i.trustCost, WON], ["other", "기타 사업비 (원)", i.otherCost, WON], ["cont", "예비비율", i.contingencyPct / 100, PCT],
    ["eq", "자기자본 (원)", i.equity, WON], ["bL", "브릿지론 한도 (원)", start > 0 ? i.bridgeLimit : 0, WON], ["sL", "본PF 선순위 한도 (원)", i.loanLimit, WON], ["mL", "본PF 중순위 한도 (원)", i.mezzLimit, WON], ["jL", "본PF 후순위 한도 (원)", i.juniorLimit, WON],
    ...(auto ? ([["bR", "브릿지론 금리", i.bridgeRatePct / 100, PCT], ["sR", "선순위 금리", i.loanRatePct / 100, PCT], ["mR", "중순위 금리", i.mezzRatePct / 100, PCT], ["jR", "후순위 금리", i.juniorRatePct / 100, PCT], ["bF", "브릿지론 수수료율", i.bridgeFeePct / 100, PCT], ["sF", "선순위 수수료율", i.loanFeePct / 100, PCT], ["xF", "중·후순위 수수료율", i.subFeePct / 100, PCT]] as Row[]) : ([["fin", "총금융비용 (원)", i.manualFinanceCost, WON]] as Row[])),
  ], `노란색 칸을 바꾸면 다른 시트가 다시 계산됩니다. 사업 일정(준비 ${i.preMonths}개월, 공사 ${i.buildMonths}개월)은 앱에서 바꿔 다시 내보내세요.`);
  const last = N + 3, W0 = "'월별 자금수지'!";
  const pfFee = `(${I.sL}*${I.sF}+(${I.mL}+${I.jL})*${I.xF})`, brFee = `${I.bL}*${I.bF}`;
  const Z = wb.addWorksheet("수지분석"); widths(Z, [28, 22, 14, 56]);
  ["항목", "금액 / 값", "사업비 비중", "계산식"].forEach((h, k) => put(Z, `${col(k + 1)}1`, h, { head: true }));
  // 항목 순서를 배열로 관리하고, 다른 시트는 K[항목]으로 셀을 참조합니다.
  const COSTS: [keyof DevResult["costs"], () => string, string][] = [
    ["land", () => I.land, "입력값"], ["landTax", () => `${I.land}*${I.tax}`, "토지매입비 × 세율"], ["landExtra", () => `${I.land}*${I.lx}`, "토지매입비 × 부대비용률"], ["construction", () => `${I.gA}*${I.cA}+${I.gB}*${I.cB}`, "지상 연면적 × 단가 + 지하 연면적 × 단가"], ["design", () => I.design, "입력값"], ["permit", () => I.permit, "입력값"], ["demolition", () => I.demo, "입력값"], ["supervision", () => I.sup, "입력값"], ["levy", () => I.levy, "입력값"],
    ["marketing", () => `B2*${I.mkt}`, "매출 × 비율"], ["trust", () => I.trust, "입력값"], ["other", () => I.other, "입력값"], ["contingency", () => `(${K.construction}+${K.design}+${K.permit}+${K.demolition}+${K.supervision}+${K.other})*${I.cont}`, "(공사 + 설계 + 인허가 + 철거 + 감리 + 기타) × 예비비율"],
    ["interest", () => (auto ? `SUM(${W0}F3:F${last})-${K.fee}` : I.fin), auto ? "월별 자금수지의 이자 합계" : "직접 입력"], ["fee", () => (auto ? `${pfFee}+${brFee}` : "0"), "약정한도 × 수수료율"],
  ];
  const K = Object.fromEntries(COSTS.map(([k], n) => [k, `B${n + 3}`])) as Record<keyof DevResult["costs"], string>;
  const f = (row: number, l: string, formula: string, v: Val, d: string, fmt = WON, bold = false) => { put(Z, `A${row}`, l, { bold }); fx(Z, `B${row}`, formula, v, fmt, bold); put(Z, `D${row}`, d); };
  const T = COSTS.length + 3; // 총사업비 행
  f(2, pre ? "총분양수익" : "예상 매각가", pre ? `${I.area}*${I.price}*${I.sold}` : `${I.noi}/${I.cap}`, r.revenue, pre ? "분양면적 × 분양가 × 분양률" : "안정화 NOI ÷ 매각 Cap Rate", WON, true);
  COSTS.forEach(([k, formula, d], n) => { f(n + 3, COST_LABEL[k], formula(), c[k], d); fx(Z, `C${n + 3}`, `B${n + 3}/$B$${T}`, c[k] / r.totalCost, PCT); });
  fx(Z, `C${T}`, `B${T}/$B$${T}`, 1, PCT);
  f(T, "총사업비", `SUM(B3:B${T - 1})`, r.totalCost, "위 항목 합계", WON, true); f(T + 1, "사업이익(세전)", `B2-B${T}`, r.profit, "매출 − 총사업비", WON, true); f(T + 2, "사업수익률(매출 대비)", `IF(B2=0,"-",B${T + 1}/B2)`, r.marginOnRevenue ?? "-", "사업이익 ÷ 매출", PCT); f(T + 3, "사업수익률(사업비 대비)", `B${T + 1}/B${T}`, r.marginOnCost, "사업이익 ÷ 총사업비", PCT);
  f(T + 4, "자기자본수익률(누적)", `B${T + 1}/SUM(${W0}G3:G${last},${W0}K3:K${last})`, r.roe, "사업이익 ÷ 실제 투입 자기자본(부족분 포함)", PCT); f(T + 5, "자기자본 IRR(연환산)", `IFERROR((1+IRR(${W0}M3:M${last},0.01))^12-1,"계산 불가")`, r.equityIrr ?? "계산 불가", "(1 + 월 IRR)^12 − 1", PCT); f(T + 6, "최대 대출잔액", `MAX(${W0}J3:J${last})`, r.peakLoan, "월별 대출 잔액 합계의 최댓값"); f(T + 7, "최대 자금 부족액", `SUM(${W0}K3:K${last})`, r.funding.shortfall, "월별 부족자금의 누적액"); f(T + 8, "자기자본비율", `${I.eq}/B${T}`, i.equity / r.totalCost, "자기자본 ÷ 총사업비", PCT);

  const W = wb.addWorksheet("월별 자금수지"); widths(W, [9, ...Array(12).fill(17), 3, 12, 12, 12, 12, 12, ...Array(8).fill(17)]);
  put(W, "A1", "단위: 원. 오른쪽 일정 비율(O~S)은 앱에서 입력한 사업 일정으로 계산한 고정값입니다. 본PF는 후순위 → 중순위 → 선순위로 인출하고 반대 순서로 갚습니다.");
  ["개월", "수입", "토지비", "공사비", "기타 사업비", "금융비", "자기자본 투입", "대출 인출", "대출 상환", "대출 잔액 합계", "부족자금", "보유현금", "자기자본 현금흐름", "", "수입 비율", "착공 전 비용 비율", "마케팅 비율", "공정률", "공사기간 균등 비율", "브릿지론 차환", "브릿지론 잔액", "후순위 인출", "중순위 인출", "선순위 인출", "후순위 잔액", "중순위 잔액", "선순위 잔액"].forEach((h, k) => h && put(W, `${col(k + 1)}2`, h, { head: true }));
  const sm = pre ? i.preMonths + i.salesStart : i.preMonths, sl = pre ? i.salesMonths : i.buildMonths, S = (k: keyof DevResult["costs"]) => `수지분석!$B$${K[k].slice(1)}`;
  let prev = { bridge: 0, senior: 0, mezz: 0, junior: 0 };
  r.months.forEach((m, k) => {
    const x = k + 3, p = x - 1, z = k === 0, on = k > start && k <= start + i.buildMonths, P4 = { fmt: "0.0000%" }, was = (cl: string) => (z ? "0" : `${cl}${p}`);
    put(W, `A${x}`, k);
    put(W, `O${x}`, r.revenue ? m.revenue / r.revenue : 0, P4); put(W, `P${x}`, start === 0 ? (z ? 1 : 0) : k >= 1 && k <= start ? 1 / start : 0, P4); put(W, `Q${x}`, k > sm && k <= sm + sl ? 1 / sl : 0, P4); put(W, `R${x}`, c.construction ? m.construction / c.construction : 0, P4); put(W, `S${x}`, on ? 1 / i.buildMonths : 0, P4);
    fx(W, `B${x}`, `수지분석!$B$2*O${x}`, m.revenue, WON); fx(W, `C${x}`, z ? `${S("land")}+${S("landTax")}+${S("landExtra")}` : "0", m.land, WON); fx(W, `D${x}`, `${S("construction")}*R${x}`, m.construction, WON);
    fx(W, `E${x}`, `(${S("design")}+${S("permit")}+${S("demolition")}+${S("levy")})*P${x}+${S("marketing")}*Q${x}+(${S("other")}+${S("contingency")}+${S("supervision")}+${S("trust")})*S${x}`, m.soft, WON);
    // 이자는 전월 잔액에 부과하므로 순환참조가 없습니다. 수수료는 입력값을 바로 참조합니다.
    const interest = `U${p}*${I.bR}/12+Z${p}*${I.mR}/12+Y${p}*${I.jR}/12+AA${p}*${I.sR}/12`;
    fx(W, `F${x}`, !auto ? (z ? "0" : `${I.fin}/${N}`) : z ? (start === 0 ? pfFee : `IF(${I.bL}>0,${brFee},${pfFee})`) : k === start ? `${interest}+IF(${I.bL}>0,${pfFee},0)` : interest, m.finance, WON);
    fx(W, `T${x}`, k === start && !z ? `U${p}` : "0", m.takeout, WON);
    const net = `(${z ? "" : `L${p}+`}B${x}-C${x}-D${x}-E${x}-F${x}-T${x})`, early = k < start, need = `MAX(0,-${net}-G${x})`, sur = `MAX(0,${net})`;
    const pf = (e: string) => (early ? `IF(${I.bL}>0,0,${e})` : e), dB = early ? `IF(${I.bL}>0,MAX(0,MIN(${need},${I.bL}-${was("U")})),0)` : "0";
    // 상환 순서: 브릿지 → 선순위 → 중순위 → 후순위. 앞 순위 잔액을 뺀 나머지로 갚습니다.
    const pay = (before: string[], own: string) => `MAX(0,MIN(${sur}${before.map((q) => `-${was(q)}`).join("")},${was(own)}))`;
    const drawn = (b: number, a: number, y: number) => Math.max(0, b - a + y);
    const surplus = Math.max(0, m.loanRepay - m.takeout), rb = Math.min(surplus, prev.bridge - m.takeout), rs = Math.min(surplus - rb, prev.senior), rm = Math.min(surplus - rb - rs, prev.mezz), rj = Math.min(surplus - rb - rs - rm, prev.junior);
    fx(W, `G${x}`, `MAX(0,MIN(-${net},${I.eq}${z ? "" : `-SUM(G$3:G${p})`}))`, m.equityIn, WON);
    fx(W, `V${x}`, pf(`MAX(0,MIN(${need},${I.jL}-${was("Y")}))`), drawn(m.junior, prev.junior, rj), WON); fx(W, `W${x}`, pf(`MAX(0,MIN(${need}-V${x},${I.mL}-${was("Z")}))`), drawn(m.mezz, prev.mezz, rm), WON); fx(W, `X${x}`, pf(`MAX(0,MIN(${need}-V${x}-W${x},${I.sL}-${was("AA")}))`), drawn(m.senior, prev.senior, rs), WON);
    fx(W, `U${x}`, k >= start ? "0" : `${was("U")}+${dB}-${pay([], "U")}`, m.bridge, WON);
    fx(W, `AA${x}`, `${was("AA")}+X${x}-${pay(early ? ["U"] : [], "AA")}`, m.senior, WON); fx(W, `Z${x}`, `${was("Z")}+W${x}-${pay(early ? ["U", "AA"] : ["AA"], "Z")}`, m.mezz, WON); fx(W, `Y${x}`, `${was("Y")}+V${x}-${pay(early ? ["U", "AA", "Z"] : ["AA", "Z"], "Y")}`, m.junior, WON);
    fx(W, `H${x}`, `V${x}+W${x}+X${x}+${dB}`, m.loanDraw, WON); fx(W, `J${x}`, `U${x}+Y${x}+Z${x}+AA${x}`, m.loanBalance, WON); fx(W, `I${x}`, `${was("J")}+H${x}-J${x}`, m.loanRepay, WON);
    fx(W, `K${x}`, `ROUND(MAX(0,-${net}-G${x}-H${x}),2)`, m.shortfall, WON); fx(W, `L${x}`, `MAX(0,${net}-(I${x}-T${x}))`, m.cash, WON);
    fx(W, `M${x}`, `-(G${x}+K${x})${k === N ? `+L${x}-J${x}` : ""}`, -(m.equityIn + m.shortfall) + (k === N ? m.cash - m.loanBalance : 0), WON, true);
    prev = m;
  });
  W.views = [{ state: "frozen", xSplit: 1, ySplit: 2 }];
}

export function buildWorkbook(p: Project, area: AreaUnit): ExcelJS.Workbook {
  const wb = new ExcelJS.Workbook();
  wb.creator = "REALTY VAULT PRO"; wb.calcProperties.fullCalcOnLoad = true;
  const r = buildReport(p, area);
  const ws = wb.addWorksheet("보고서"); widths(ws, [30, 24, 22, ...Array(12).fill(16)]);
  let y = 1;
  put(ws, `A${y}`, r.title, { bold: true }); ws.getCell(`A${y++}`).font = { name: FONT, size: 16, bold: true };
  put(ws, `A${y++}`, `${r.type} | 작성일 ${r.date}`);
  if (r.sample) { put(ws, `A${y}`, "예시·연습용 데이터"); ws.getCell(`A${y++}`).font = { name: FONT, size: 10, bold: true, color: { argb: "FFB03C28" } }; }
  for (const s of r.sections) {
    y++; put(ws, `A${y}`, s.heading, { bold: true }); ws.getCell(`A${y++}`).font = { name: FONT, size: 12, bold: true, color: { argb: "FF8A6414" } };
    for (const t of s.text ?? []) put(ws, `A${y++}`, t);
    for (const [k, v] of s.kv ?? []) { put(ws, `A${y}`, k); put(ws, `B${y++}`, v, { bold: true }); }
    for (const b of s.bars ?? []) { put(ws, `A${y}`, b.label); put(ws, `B${y++}`, b.value, { fmt: WON }); }
    if (s.table) { s.table.head.forEach((h, k) => put(ws, `${col(k + 1)}${y}`, h, { head: true })); y++; for (const row of s.table.rows) { row.forEach((v, k) => put(ws, `${col(k + 1)}${y}`, v)); y++; } }
  }
  y++; put(ws, `A${y}`, r.disclaimer);
  if (p.type === "cre") creSheets(wb, p.data);
  if (p.type === "dev") devSheets(wb, p.data);
  return wb;
}
export async function exportXlsx(p: Project, area: AreaUnit) {
  const buf = await buildWorkbook(p, area).xlsx.writeBuffer();
  await download(new Blob([buf as BlobPart], { type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" }), fileName(p.name, "xlsx"));
}
