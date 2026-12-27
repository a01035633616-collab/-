import ExcelJS from "exceljs";
import { analyzeCre, type CreInput } from "../engine/cre";
import { analyzeDev, DEV_TYPE_LABEL, type DevInput } from "../engine/dev";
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

function creSheets(wb: ExcelJS.Workbook, i: CreInput) {
  const r = analyzeCre(i);
  const N = i.holdYears;
  const I = inputs(wb, [
    ["price", "매입가격 (원)", i.purchasePrice, WON], ["acq", "취득 부대비용률", i.acquisitionCostPct / 100, PCT], ["capex0", "초기 CAPEX (원)", i.initialCapex, WON], ["py", "임대면적 (평)", i.leasableArea / SQM_PER_PYEONG, NUM],
    ["rent", "월 임대료 (원/평)", i.rentPerPy, WON], ["mgmt", "월 관리비 (원/평)", i.mgmtFeePerPy, WON], ["other", "연간 기타수입 (원)", i.otherIncome, WON], ["dep", "승계 보증금 (원)", i.deposit, WON], ["vac", "공실률", i.vacancyPct / 100, PCT],
    ["opex", "연간 운영비 (원)", i.opex, WON], ["opexG", "운영비 상승률", i.opexGrowthPct / 100, PCT], ["capex", "연간 CAPEX (원)", i.annualCapex, WON], ["rentG", "임대료 상승률", i.rentGrowthPct / 100, PCT],
    ["loan", "대출금액 (원)", i.loanAmount, WON], ["rate", "대출금리", i.loanRatePct / 100, PCT], ["fee", "대출수수료율", i.loanFeePct / 100, PCT], ["rep", "상환방식", REPAYMENT_LABEL[i.repayment]], ["n", "분할상환 기간 (개월)", Math.round(i.amortYears * 12), NUM], ["grace", "거치기간 (개월)", Math.round(i.graceYears * 12), NUM],
    ["cap", "매각 Cap Rate", i.exitCapPct / 100, PCT], ["basis", "매각가 기준 (다음해 / 당해)", i.exitBasis === "forward" ? "다음해" : "당해"], ["sell", "매각비용률", i.sellingCostPct / 100, PCT], ["dA", "자산 할인율", i.assetDiscountPct / 100, PCT], ["dE", "자기자본 요구수익률", i.equityDiscountPct / 100, PCT],
  ], `노란색 칸을 바꾸면 다른 시트가 다시 계산됩니다. 보유기간(${N}년)은 앱에서 바꿔 다시 내보내세요.`);
  put(wb.getWorksheet("입력값")!, I.rep.replace("입력값!", "").replace(/\$/g, "").replace("B", "C"), `${Object.values(REPAYMENT_LABEL).join(" / ")} 중 하나`);

  // 월별 대출
  const L = wb.addWorksheet("대출 월별"); widths(L, [9, 18, 16, 16, 18]);
  ["개월", "기초잔액", "이자", "원금", "기말잔액"].forEach((h, k) => put(L, `${col(k + 1)}1`, h, { head: true }));
  const P = i.loanAmount, rm = i.loanRatePct / 1200, nM = Math.round(i.amortYears * 12), g = Math.round(i.graceYears * 12);
  const level = i.repayment === "annuity" ? pmt(rm, nM, P) : 0;
  let bal = P;
  for (let m = 1; m <= N * 12; m++) {
    const x = m + 1, int = bal * rm;
    let prin = 0;
    if (i.repayment !== "bullet" && m > g) prin = m >= g + nM ? bal : Math.min(bal, i.repayment === "annuity" ? level - int : P / nM);
    put(L, `A${x}`, m); fx(L, `B${x}`, m === 1 ? I.loan : `E${x - 1}`, bal, WON); fx(L, `C${x}`, `B${x}*${I.rate}/12`, int, WON);
    fx(L, `D${x}`, `IF(OR(${I.rep}="${REPAYMENT_LABEL.bullet}",A${x}<=${I.grace}),0,IF(A${x}>=${I.grace}+${I.n},B${x},MIN(B${x},IF(${I.rep}="${REPAYMENT_LABEL.annuity}",IF(${I.rate}=0,${I.loan}/${I.n},-PMT(${I.rate}/12,${I.n},${I.loan}))-C${x},${I.loan}/${I.n}))))`, prin, WON);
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
    const vac = (gpi * i.vacancyPct) / 100, op = i.opex * (1 + i.opexGrowthPct / 100) ** (y - 1);
    fx(C, `${c}2`, `((${I.rent}+${I.mgmt})*${I.py}*12+${I.other})*(1+${I.rentG})^${y - 1}`, gpi, WON); fx(C, `${c}3`, `-${c}2*${I.vac}`, -vac, WON); fx(C, `${c}4`, `${c}2+${c}3`, gpi - vac, WON, true);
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

function devSheets(wb: ExcelJS.Workbook, i: DevInput) {
  const r = analyzeDev(i), c = r.costs, N = r.months.length - 1, pre = i.revenueMode === "presale", auto = i.financeMode === "auto";
  const I = inputs(wb, [
    ["type", "개발 유형", DEV_TYPE_LABEL[i.type]], ["land", "토지 매입비 (원)", i.landPrice, WON], ["tax", "취득세율 등", i.landTaxPct / 100, PCT], ["gfa", "총연면적 (평, 지하 포함)", (i.gfaAbove + i.gfaBelow) / SQM_PER_PYEONG, NUM], ["cons", "공사비 (원/평)", i.constructionPerPy, WON],
    ...(pre ? ([["area", "분양면적 (평)", i.salesArea / SQM_PER_PYEONG, NUM], ["price", "분양가 (원/평)", i.salesPricePerPy, WON], ["sold", "준공까지 분양률", i.sellThroughPct / 100, PCT]] as [string, string, number, string][]) : ([["noi", "안정화 NOI (원/년)", i.stabilizedNoi, WON], ["cap", "매각 Cap Rate", i.exitCapPct / 100, PCT]] as [string, string, number, string][])),
    ["design", "설계비 (원)", i.designCost, WON], ["permit", "인허가 비용 (원)", i.permitCost, WON], ["mkt", "마케팅비율 (매출 대비)", i.marketingPct / 100, PCT], ["other", "기타 사업비 (원)", i.otherCost, WON], ["cont", "예비비율", i.contingencyPct / 100, PCT],
    ["eq", "자기자본 (원)", i.equity, WON], ["limit", "PF 약정한도 (원)", i.loanLimit, WON],
    ...(auto ? ([["rate", "PF 금리", i.loanRatePct / 100, PCT], ["fee", "PF 수수료율", i.loanFeePct / 100, PCT]] as [string, string, number, string][]) : ([["fin", "총금융비용 (원)", i.manualFinanceCost, WON]] as [string, string, number, string][])),
  ], `노란색 칸을 바꾸면 다른 시트가 다시 계산됩니다. 사업 일정(준비 ${i.preMonths}개월, 공사 ${i.buildMonths}개월)은 앱에서 바꿔 다시 내보내세요.`);
  const last = N + 3;
  const Z = wb.addWorksheet("수지분석"); widths(Z, [28, 22, 14, 56]);
  ["항목", "금액 / 값", "사업비 비중", "계산식"].forEach((h, k) => put(Z, `${col(k + 1)}1`, h, { head: true }));
  const f = (row: number, l: string, formula: string, v: Val, d: string, fmt = WON, bold = false) => { put(Z, `A${row}`, l, { bold }); fx(Z, `B${row}`, formula, v, fmt, bold); put(Z, `D${row}`, d); };
  f(2, pre ? "총분양수익" : "예상 매각가", pre ? `${I.area}*${I.price}*${I.sold}` : `${I.noi}/${I.cap}`, r.revenue, pre ? "분양면적 × 분양가 × 분양률" : "안정화 NOI ÷ 매각 Cap Rate", WON, true);
  f(3, "토지매입비", I.land, c.land, "입력값"); f(4, "취득세 등", `B3*${I.tax}`, c.landTax, "토지매입비 × 세율"); f(5, "공사비", `${I.gfa}*${I.cons}`, c.construction, "총연면적 × 평당 공사비"); f(6, "설계비", I.design, c.design, "입력값"); f(7, "인허가비", I.permit, c.permit, "입력값");
  f(8, "마케팅비", `B2*${I.mkt}`, c.marketing, "매출 × 비율"); f(9, "기타사업비", I.other, c.other, "입력값"); f(10, "예비비", `(B5+B6+B7+B9)*${I.cont}`, c.contingency, "(공사 + 설계 + 인허가 + 기타) × 예비비율");
  f(11, "금융이자", auto ? `SUM('월별 자금수지'!F3:F${last})-B12` : I.fin, c.interest, auto ? "월별 자금수지의 이자 합계" : "직접 입력"); f(12, "금융수수료", auto ? `${I.limit}*${I.fee}` : "0", c.fee, "약정한도 × 수수료율");
  f(13, "총사업비", "SUM(B3:B12)", r.totalCost, "위 항목 합계", WON, true); f(14, "사업이익(세전)", "B2-B13", r.profit, "매출 − 총사업비", WON, true); f(15, "사업수익률(매출 대비)", 'IF(B2=0,"-",B14/B2)', r.marginOnRevenue ?? "-", "사업이익 ÷ 매출", PCT); f(16, "사업수익률(사업비 대비)", "B14/B13", r.marginOnCost, "사업이익 ÷ 총사업비", PCT);
  f(17, "자기자본수익률(누적)", `B14/SUM('월별 자금수지'!G3:G${last},'월별 자금수지'!K3:K${last})`, r.roe, "사업이익 ÷ 실제 투입 자기자본(부족분 포함)", PCT); f(18, "자기자본 IRR(연환산)", `IFERROR((1+IRR('월별 자금수지'!M3:M${last},0.01))^12-1,"계산 불가")`, r.equityIrr ?? "계산 불가", "(1 + 월 IRR)^12 − 1", PCT); f(19, "PF 최대 잔액", `MAX('월별 자금수지'!J3:J${last})`, r.peakLoan, "월별 PF 잔액의 최댓값");
  for (let k = 3; k <= 13; k++) fx(Z, `C${k}`, `B${k}/$B$13`, [c.land, c.landTax, c.construction, c.design, c.permit, c.marketing, c.other, c.contingency, c.interest, c.fee, r.totalCost][k - 3] / r.totalCost, PCT);

  const W = wb.addWorksheet("월별 자금수지"); widths(W, [9, ...Array(12).fill(17), 3, 12, 12, 12, 12]);
  put(W, "A1", "단위: 원. 오른쪽 일정 비율은 앱에서 입력한 사업 일정으로 계산한 고정값입니다.");
  ["개월", "수입", "토지비", "공사비", "기타 사업비", "금융비", "자기자본 투입", "PF 인출", "PF 상환", "PF 잔액", "부족자금", "보유현금", "자기자본 현금흐름", "", "수입 비율", "설계·인허가 비율", "마케팅 비율", "공사기간 비율"].forEach((h, k) => h && put(W, `${col(k + 1)}2`, h, { head: true }));
  const sm = i.revenueMode === "exit" ? i.preMonths : i.preMonths + i.salesStart, sl = i.revenueMode === "exit" ? i.buildMonths : i.salesMonths;
  const S = "수지분석!$B$";
  r.months.forEach((m, k) => {
    const x = k + 3, p = x - 1, z = k === 0, build = k > i.preMonths ? 1 / i.buildMonths : 0;
    put(W, `A${x}`, k);
    put(W, `O${x}`, r.revenue ? m.revenue / r.revenue : 0, { fmt: "0.0000%" }); put(W, `P${x}`, i.preMonths === 0 ? (z ? 1 : 0) : k >= 1 && k <= i.preMonths ? 1 / i.preMonths : 0, { fmt: "0.0000%" }); put(W, `Q${x}`, k > sm && k <= sm + sl ? 1 / sl : 0, { fmt: "0.0000%" }); put(W, `R${x}`, build, { fmt: "0.0000%" });
    fx(W, `B${x}`, `${S}2*O${x}`, m.revenue, WON); fx(W, `C${x}`, z ? `${S}3+${S}4` : "0", m.land, WON); fx(W, `D${x}`, `${S}5*R${x}`, m.construction, WON); fx(W, `E${x}`, `(${S}6+${S}7)*P${x}+${S}8*Q${x}+(${S}9+${S}10)*R${x}`, m.soft, WON);
    // 이자는 전월 잔액에 부과하므로 순환참조가 없습니다. 수수료는 요약 시트가 아닌 입력값을 참조합니다.
    fx(W, `F${x}`, auto ? (z ? `${I.limit}*${I.fee}` : `J${p}*${I.rate}/12`) : z ? "0" : `${I.fin}/${N}`, m.finance, WON);
    const net = `(${z ? "" : `L${p}+`}B${x}-C${x}-D${x}-E${x}-F${x})`, prevBal = z ? "0" : `J${p}`;
    fx(W, `G${x}`, `MAX(0,MIN(-${net},${I.eq}${z ? "" : `-SUM(G$3:G${p})`}))`, m.equityIn, WON); fx(W, `H${x}`, `MAX(0,MIN(-${net}-G${x},${I.limit}-${prevBal}))`, m.loanDraw, WON); fx(W, `I${x}`, `MAX(0,MIN(${net},${prevBal}))`, m.loanRepay, WON);
    fx(W, `J${x}`, `${prevBal}+H${x}-I${x}`, m.loanBalance, WON); fx(W, `K${x}`, `ROUND(MAX(0,-${net}-G${x}-H${x}),2)`, m.shortfall, WON); fx(W, `L${x}`, `MAX(0,${net}-I${x})`, m.cash, WON);
    fx(W, `M${x}`, `-(G${x}+K${x})${k === N ? `+L${x}-J${x}` : ""}`, -(m.equityIn + m.shortfall) + (k === N ? m.cash - m.loanBalance : 0), WON, true);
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
