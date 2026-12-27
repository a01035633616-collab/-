import { irr, npv } from "./finance";
import { fmtMoney, fmtNum, fmtPct, fmtX } from "../units";

export type FieldKind = "money" | "pct" | "area" | "rate" | "number";
export interface Field { key: string; label: string; kind: FieldKind; def: number; hint?: string; allowNegative?: boolean }
export interface CalcStep { label: string; expr: string; result: string }
export interface CalcOut { value: number | null; display: string; steps: CalcStep[]; meaning: string }
export interface Metric { id: string; name: string; full: string; formula: string; desc: string; fields: Field[]; check?: (v: Vals) => string | null; compute: (v: Vals) => CalcOut }
/** 금액=원, 면적=㎡, rate=원/평·월, pct=% 숫자 */
export type Vals = Record<string, number>;
type V = Record<string, number>;

const m = fmtMoney;
const p = (x: number) => `${fmtNum(x, 3)}%`;
const money = (key: string, label: string, def: number, hint?: string, allowNegative?: boolean): Field => ({ key, label, kind: "money", def, hint, allowNegative });
const pct = (key: string, label: string, def: number, hint?: string, allowNegative?: boolean): Field => ({ key, label, kind: "pct", def, hint, allowNegative });
const positive = (keys: Record<string, string>) => (v: V) => {
  for (const k in keys) if (!(v[k] > 0)) return `${keys[k]}은(는) 0보다 커야 합니다.`;
  return null;
};
const PY = 400 / 121;

/** 연도별 현금흐름은 cf1..cf10 키에 저장하며 n(기간)까지만 사용합니다. */
const cfFields = (def: number[]): Field[] => def.map((d, i) => money(`cf${i + 1}`, `${i + 1}년차 현금흐름`, d, undefined, true));
const cfOf = (v: V, n: number) => Array.from({ length: n }, (_, i) => v[`cf${i + 1}`]);
const def5 = [22e8, 23e8, 24e8, 25e8, 580e8];

export const METRICS: Metric[] = [
  {
    id: "gpi", name: "GPI", full: "잠재총수입 (Potential Gross Income)", formula: "GPI = (월 임대료 + 월 관리비) × 임대면적(평) × 12 + 기타수입",
    desc: "공실이 전혀 없다고 가정했을 때 1년간 벌 수 있는 최대 수입입니다.",
    fields: [{ key: "area", label: "임대면적", kind: "area", def: 3305.785123966942 }, { key: "rent", label: "월 임대료(평당)", kind: "rate", def: 80000 }, { key: "fee", label: "월 관리비(평당)", kind: "rate", def: 35000 }, money("other", "연간 기타수입", 0.5e8, "주차·광고·통신 임대 등")],
    check: positive({ area: "임대면적" }),
    compute: (v) => {
      const py = v.area / PY; const mo = (v.rent + v.fee) * py; const g = mo * 12 + v.other;
      return { value: g, display: m(g), steps: [
        { label: "임대면적 환산", expr: `${fmtNum(v.area)}㎡ ÷ 3.305785`, result: `${fmtNum(py)}평` },
        { label: "월 임대수입", expr: `(${fmtNum(v.rent)} + ${fmtNum(v.fee)})원 × ${fmtNum(py)}평`, result: m(mo) },
        { label: "연간 GPI", expr: `${m(mo)} × 12 + ${m(v.other)}`, result: m(g) }],
        meaning: `만실이라면 연 ${m(g)}을 벌 수 있습니다. 실제 수입은 여기서 공실과 미수금을 빼야 합니다.` };
    },
  },
  {
    id: "egi", name: "EGI", full: "유효총수입 (Effective Gross Income)", formula: "EGI = GPI − 공실손실 − 대손손실", desc: "공실과 임대료 미수를 반영해 실제로 들어올 것으로 예상하는 수입입니다.",
    fields: [money("gpi", "GPI", 14.3e8), pct("vac", "공실률", 5), pct("bad", "대손율", 0.5, "공실 차감 후 수입 기준")],
    check: (v) => (v.vac > 100 || v.bad > 100 ? "비율은 100% 이하여야 합니다." : null),
    compute: (v) => {
      const a = (v.gpi * v.vac) / 100; const b = ((v.gpi - a) * v.bad) / 100; const e = v.gpi - a - b;
      return { value: e, display: m(e), steps: [
        { label: "공실손실", expr: `${m(v.gpi)} × ${p(v.vac)}`, result: m(a) },
        { label: "대손손실", expr: `(${m(v.gpi)} − ${m(a)}) × ${p(v.bad)}`, result: m(b) },
        { label: "EGI", expr: `${m(v.gpi)} − ${m(a)} − ${m(b)}`, result: m(e) }],
        meaning: v.gpi > 0 ? `잠재수입의 ${fmtPct(e / v.gpi, 1)}가 실제 수입으로 이어지는 구조입니다.` : "GPI가 0입니다." };
    },
  },
  {
    id: "noi", name: "NOI", full: "순영업소득 (Net Operating Income)", formula: "NOI = EGI − 운영비(OPEX)", desc: "부동산 자체가 벌어들이는 영업이익입니다. 대출이자·원금, 자본적지출(CAPEX), 감가상각, 법인세는 빼지 않습니다.",
    fields: [money("egi", "EGI", 13.5e8), money("mgmt", "관리·용역비", 2e8, "PM·FM 수수료, 청소·경비"), money("util", "수도광열·수선비", 1.3e8), money("tax", "보유세·보험료", 0.9e8)],
    compute: (v) => {
      const o = v.mgmt + v.util + v.tax; const n = v.egi - o;
      return { value: n, display: m(n), steps: [
        { label: "운영비 합계", expr: `${m(v.mgmt)} + ${m(v.util)} + ${m(v.tax)}`, result: m(o) },
        { label: "NOI", expr: `${m(v.egi)} − ${m(o)}`, result: m(n) }],
        meaning: v.egi > 0 ? `운영비율(OPEX/EGI)은 ${fmtPct(o / v.egi, 1)}입니다. NOI는 Cap Rate, DSCR, 매각가 산정의 출발점입니다.` : "EGI가 0입니다." };
    },
  },
  {
    id: "cap", name: "Cap Rate", full: "자본환원율 (Capitalization Rate)", formula: "Cap Rate = 연간 NOI ÷ 매입가격", desc: "대출 없이 전액 현금으로 샀을 때의 1년차 운영수익률입니다.",
    fields: [money("noi", "연간 NOI", 24e8, undefined, true), money("price", "매입가격", 500e8)], check: positive({ price: "매입가격" }),
    compute: (v) => { const c = v.noi / v.price; return { value: c, display: fmtPct(c), steps: [{ label: "Cap Rate", expr: `${m(v.noi)} ÷ ${m(v.price)}`, result: fmtPct(c) }], meaning: `매입가 100원당 연 ${(c * 100).toFixed(2)}원의 NOI가 나옵니다. 같은 NOI라면 Cap Rate가 낮을수록 가격이 비쌉니다.${c > 0 ? ` 단순 회수기간은 약 ${(1 / c).toFixed(1)}년입니다.` : ""}` }; },
  },
  {
    id: "roi", name: "ROI", full: "총투자수익률 (Return on Investment)", formula: "ROI = (총회수액 − 총투자액) ÷ 총투자액", desc: "투자기간 전체에서 투입 금액 대비 얼마를 벌었는지 보는 누적 수익률입니다.",
    fields: [money("inv", "총투자액", 540e8, "매입가 + 취득비용 + CAPEX"), money("inc", "보유기간 누적 순수입", 120e8, undefined, true), money("sale", "순매각대금", 580e8), { key: "yrs", label: "보유기간(년)", kind: "number", def: 5 }],
    check: positive({ inv: "총투자액", yrs: "보유기간" }),
    compute: (v) => {
      const pr = v.inc + v.sale - v.inv; const r = pr / v.inv; const ann = 1 + r > 0 ? Math.pow(1 + r, 1 / v.yrs) - 1 : NaN;
      return { value: r, display: fmtPct(r), steps: [
        { label: "총이익", expr: `${m(v.inc)} + ${m(v.sale)} − ${m(v.inv)}`, result: m(pr) },
        { label: "ROI", expr: `${m(pr)} ÷ ${m(v.inv)}`, result: fmtPct(r) },
        { label: "연환산(복리)", expr: `(1 + ${fmtPct(r)})^(1/${fmtNum(v.yrs)}) − 1`, result: fmtPct(ann) }],
        meaning: "ROI는 현금이 들어오는 시점을 반영하지 않습니다. 기간이 다른 투자안은 IRR로 비교하세요." };
    },
  },
  {
    id: "coc", name: "CoC Return", full: "자기자본 현금수익률 (Cash-on-Cash)", formula: "CoC = (NOI − CAPEX − 연간 원리금) ÷ 투입 자기자본", desc: "내가 실제로 넣은 돈 대비 1년 동안 손에 쥐는 현금의 비율입니다.",
    fields: [money("noi", "연간 NOI", 24e8, undefined, true), money("capex", "연간 CAPEX", 1e8), money("ds", "연간 원리금 상환액", 12.6e8), money("eq", "투입 자기자본", 260e8)], check: positive({ eq: "투입 자기자본" }),
    compute: (v) => { const c = v.noi - v.capex - v.ds; const r = c / v.eq; return { value: r, display: fmtPct(r), steps: [
      { label: "세전현금흐름", expr: `${m(v.noi)} − ${m(v.capex)} − ${m(v.ds)}`, result: m(c) },
      { label: "CoC", expr: `${m(c)} ÷ ${m(v.eq)}`, result: fmtPct(r) }], meaning: r < 0 ? "운영 중 현금이 부족해 추가 출자가 필요한 상태입니다." : "매각차익을 제외한 운영 단계의 배당 여력을 보여줍니다." }; },
  },
  {
    id: "ltv", name: "LTV", full: "담보인정비율 (Loan to Value)", formula: "LTV = (선순위 + 후순위 대출) ÷ 담보가치", desc: "담보가치 대비 대출 비중으로, 대주의 손실 완충력을 봅니다.",
    fields: [money("sr", "선순위 대출", 280e8), money("jr", "후순위 대출", 30e8), money("val", "담보가치(감정가 또는 매입가)", 500e8)], check: positive({ val: "담보가치" }),
    compute: (v) => { const l = v.sr + v.jr; const r = l / v.val; return { value: r, display: fmtPct(r), steps: [
      { label: "총대출", expr: `${m(v.sr)} + ${m(v.jr)}`, result: m(l) }, { label: "LTV", expr: `${m(l)} ÷ ${m(v.val)}`, result: fmtPct(r) }],
      meaning: r >= 1 ? "대출이 담보가치 이상입니다. 담보로 원금을 회수할 수 없습니다." : `담보가치가 ${fmtPct(1 - r, 1)} 하락하면 대출 원금이 담보가치와 같아집니다.` }; },
  },
  {
    id: "ltc", name: "LTC", full: "총사업비 대비 대출비율 (Loan to Cost)", formula: "LTC = 대출금 ÷ 총사업비", desc: "개발사업에서 실제 투입비용 중 대출이 차지하는 비중입니다.",
    fields: [money("loan", "대출금", 700e8), money("land", "토지비", 420e8), money("con", "공사비", 480e8), money("etc", "기타·금융비용", 150e8)], check: (v) => (v.land + v.con + v.etc > 0 ? null : "총사업비는 0보다 커야 합니다."),
    compute: (v) => { const c = v.land + v.con + v.etc; const r = v.loan / c; return { value: r, display: fmtPct(r), steps: [
      { label: "총사업비", expr: `${m(v.land)} + ${m(v.con)} + ${m(v.etc)}`, result: m(c) }, { label: "LTC", expr: `${m(v.loan)} ÷ ${m(c)}`, result: fmtPct(r) }],
      meaning: `나머지 ${fmtPct(1 - r, 1)}는 자기자본이나 분양수입금으로 조달해야 합니다.` }; },
  },
  {
    id: "dscr", name: "DSCR", full: "부채상환비율 (Debt Service Coverage Ratio)", formula: "DSCR = 연간 NOI ÷ 연간 원리금 상환액", desc: "영업소득으로 대출 원리금을 몇 번 갚을 수 있는지 보는 지표입니다.",
    fields: [money("noi", "연간 NOI", 24e8, undefined, true), money("int", "연간 이자", 12.6e8), money("prin", "연간 원금상환", 3e8)], check: (v) => (v.int + v.prin > 0 ? null : "연간 원리금은 0보다 커야 합니다."),
    compute: (v) => { const d = v.int + v.prin; const r = v.noi / d; return { value: r, display: fmtX(r), steps: [
      { label: "연간 원리금", expr: `${m(v.int)} + ${m(v.prin)}`, result: m(d) }, { label: "DSCR", expr: `${m(v.noi)} ÷ ${m(d)}`, result: fmtX(r) }],
      meaning: r < 1 ? "NOI로 원리금을 다 갚지 못합니다." : r < 1.2 ? `상환은 가능하지만 NOI가 ${fmtPct(1 - 1 / r, 1)} 줄면 부족해집니다. 통상 요구 수준(1.2~1.3배)에 못 미칩니다.` : `NOI가 ${fmtPct(1 - 1 / r, 1)} 줄어도 원리금을 낼 수 있습니다.` }; },
  },
  {
    id: "dy", name: "Debt Yield", full: "부채수익률 (Debt Yield)", formula: "Debt Yield = 연간 NOI ÷ 대출금", desc: "금리와 상환조건에 영향받지 않고 대출 안전성을 보는 지표입니다.",
    fields: [money("noi", "연간 NOI", 24e8, undefined, true), money("loan", "대출금", 280e8)], check: positive({ loan: "대출금" }),
    compute: (v) => { const r = v.noi / v.loan; return { value: r, display: fmtPct(r), steps: [{ label: "Debt Yield", expr: `${m(v.noi)} ÷ ${m(v.loan)}`, result: fmtPct(r) }], meaning: `대주가 담보를 넘겨받으면 대출금 대비 연 ${fmtPct(r)}의 NOI를 얻습니다. 시장 관행상 8~10% 이상을 선호하는 경우가 많지만 자산·대주마다 다릅니다.` }; },
  },
  {
    id: "npv", name: "NPV", full: "순현재가치 (Net Present Value)", formula: "NPV = −초기투자 + Σ CFₜ ÷ (1 + r)ᵗ", desc: "미래 현금흐름을 요구수익률로 할인해 초기 투자액과 비교합니다.",
    fields: [money("inv", "초기 투자액", 540e8), pct("r", "할인율", 6.5), { key: "n", label: "기간(년, 최대 5)", kind: "number", def: 5 }, ...cfFields(def5)],
    check: (v) => (Number.isInteger(v.n) && v.n >= 1 && v.n <= 5 ? null : "기간은 1~5 사이의 정수여야 합니다."),
    compute: (v) => {
      const cf = cfOf(v, v.n); const r = v.r / 100; const val = npv(r, [-v.inv, ...cf]);
      return { value: val, display: m(val), steps: [
        ...cf.map((c, i) => ({ label: `${i + 1}년차 현재가치`, expr: `${m(c)} ÷ (1 + ${p(v.r)})^${i + 1}`, result: m(c / Math.pow(1 + r, i + 1)) })),
        { label: "현재가치 합계", expr: "연차별 현재가치의 합", result: m(val + v.inv) }, { label: "NPV", expr: `${m(val + v.inv)} − ${m(v.inv)}`, result: m(val) }],
        meaning: val >= 0 ? `요구수익률 ${p(v.r)}를 충족하고도 ${m(val)}의 가치가 남습니다.` : `요구수익률 ${p(v.r)}를 충족하려면 매입가를 최소 ${m(-val)} 낮춰야 합니다.` };
    },
  },
  {
    id: "irr", name: "IRR", full: "내부수익률 (Internal Rate of Return)", formula: "0 = −초기투자 + Σ CFₜ ÷ (1 + IRR)ᵗ", desc: "NPV를 0으로 만드는 할인율로, 현금흐름의 시점을 반영한 연평균 수익률입니다.",
    fields: [money("inv", "초기 투자액", 540e8), { key: "n", label: "기간(년, 최대 5)", kind: "number", def: 5 }, ...cfFields(def5)],
    check: (v) => (Number.isInteger(v.n) && v.n >= 1 && v.n <= 5 ? null : "기간은 1~5 사이의 정수여야 합니다."),
    compute: (v) => {
      const flows = [-v.inv, ...cfOf(v, v.n)]; const r = irr(flows);
      if (r.rate == null) return { value: null, display: "계산 불가", steps: [], meaning: r.note ?? "" };
      const lo = Math.floor(r.rate * 100) / 100; const hi = lo + 0.01; const a = npv(lo, flows); const b = npv(hi, flows);
      return { value: r.rate, display: fmtPct(r.rate), steps: [
        { label: `할인율 ${fmtPct(lo, 0)}일 때 NPV`, expr: "부호 확인", result: m(a) }, { label: `할인율 ${fmtPct(hi, 0)}일 때 NPV`, expr: "부호 확인", result: m(b) },
        { label: "보간 근사", expr: `${fmtPct(lo, 0)} + 1% × ${m(a)} ÷ (${m(a)} − ${m(b)})`, result: fmtPct(lo + (0.01 * a) / (a - b)) },
        { label: "반복계산 확정", expr: "NPV = 0이 되는 할인율(이분법)", result: fmtPct(r.rate, 3) }],
        meaning: `${r.note ? r.note + " " : ""}IRR이 요구수익률보다 높으면 투자 검토 대상입니다. 중간 현금을 같은 IRR로 재투자한다는 가정이 숨어 있습니다.` };
    },
  },
  {
    id: "dcf", name: "DCF", full: "현금흐름할인법 (Discounted Cash Flow)", formula: "가치 = Σ NOIₜ ÷ (1+r)ᵗ + 복귀가치 ÷ (1+r)ⁿ", desc: "보유기간 NOI와 기말 매각가를 할인해 자산가치를 구합니다.",
    fields: [money("noi", "1년차 NOI", 24e8), pct("g", "NOI 성장률", 2.5, undefined, true), pct("r", "할인율", 6.5), pct("cap", "기말 Cap Rate", 5), pct("sc", "매각비용률", 1), { key: "n", label: "보유기간(년)", kind: "number", def: 5 }],
    check: (v) => (!Number.isInteger(v.n) || v.n < 1 || v.n > 15 ? "보유기간은 1~15 사이의 정수여야 합니다." : !(v.cap > 0) ? "기말 Cap Rate는 0보다 커야 합니다." : v.g <= -100 ? "성장률은 −100%보다 커야 합니다." : null),
    compute: (v) => {
      const r = v.r / 100; let sum = 0; const steps: CalcStep[] = [];
      for (let t = 1; t <= v.n; t++) { const c = v.noi * Math.pow(1 + v.g / 100, t - 1); const pv = c / Math.pow(1 + r, t); sum += pv; steps.push({ label: `${t}년차`, expr: `NOI ${m(c)} ÷ (1 + ${p(v.r)})^${t}`, result: m(pv) }); }
      const fwd = v.noi * Math.pow(1 + v.g / 100, v.n); const tv = (fwd / (v.cap / 100)) * (1 - v.sc / 100); const pvt = tv / Math.pow(1 + r, v.n); const val = sum + pvt;
      steps.push({ label: "NOI 현재가치 합계", expr: `1~${v.n}년차 합`, result: m(sum) }, { label: "복귀가치", expr: `${v.n + 1}년차 NOI ${m(fwd)} ÷ ${p(v.cap)} × (1 − ${p(v.sc)})`, result: m(tv) }, { label: "복귀가치 현재가치", expr: `${m(tv)} ÷ (1 + ${p(v.r)})^${v.n}`, result: m(pvt) }, { label: "자산가치", expr: `${m(sum)} + ${m(pvt)}`, result: m(val) });
      return { value: val, display: m(val), steps, meaning: `가치의 ${fmtPct(pvt / val, 0)}가 기말 매각가에서 나옵니다. 이 비중이 높을수록 기말 Cap Rate 가정에 민감합니다.` };
    },
  },
  {
    id: "price", name: "적정 매입가격", full: "직접환원법에 의한 적정 매입가격", formula: "적정가 = 안정화 NOI ÷ 목표 Cap Rate − 초기 CAPEX", desc: "목표 Cap Rate를 맞추기 위해 지불할 수 있는 최대 매입가격입니다.",
    fields: [money("noi", "안정화 NOI", 24e8), pct("cap", "목표 Cap Rate", 5), money("capex", "매입 직후 필요 CAPEX", 10e8), money("ask", "매도 희망가", 500e8)], check: positive({ cap: "목표 Cap Rate", ask: "매도 희망가" }),
    compute: (v) => { const g = v.noi / (v.cap / 100); const a = g - v.capex; const d = a / v.ask - 1; return { value: a, display: m(a), steps: [
      { label: "환원가치", expr: `${m(v.noi)} ÷ ${p(v.cap)}`, result: m(g) }, { label: "적정 매입가", expr: `${m(g)} − ${m(v.capex)}`, result: m(a) }, { label: "매도 희망가 대비", expr: `${m(a)} ÷ ${m(v.ask)} − 1`, result: fmtPct(d, 1) }],
      meaning: d >= 0 ? `희망가가 적정가보다 ${m(a - v.ask)} 낮아 목표 수익률을 충족합니다.` : `목표 Cap Rate를 맞추려면 희망가에서 ${m(v.ask - a)}(${fmtPct(-d, 1)})을 협상해야 합니다.` }; },
  },
];

export function runMetric(metric: Metric, v: V): { error: string } | { out: CalcOut } {
  const used = metric.fields.filter((f) => !/^cf\d+$/.test(f.key) || Number(f.key.slice(2)) <= (v.n ?? 0) || !Number.isFinite(v.n));
  for (const f of used) {
    if (!Number.isFinite(v[f.key])) return { error: `${f.label}에 숫자를 입력하세요.` };
    if (!f.allowNegative && v[f.key] < 0) return { error: `${f.label}은(는) 0 이상이어야 합니다.` };
  }
  const err = metric.check?.(v as Vals);
  if (err) return { error: err };
  return { out: metric.compute(v as Vals) };
}
