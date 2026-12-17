/* =====================================================================
 * REALTY VAULT PRO — 계산 엔진 (브라우저 · Node 공용, 외부 의존성 없음)
 *  - 모든 금액: 원(KRW), 면적: ㎡, 비율 입력: % (예: 5 = 5%)
 *  - 평당 단가: 원/평 으로 저장 (1평 = 400/121 ㎡ ≈ 3.305785㎡)
 *  - 모든 결과는 Metric 객체 {v, f(공식), used(사용 입력값), missing, err ...}
 * ===================================================================== */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.RVP = factory();
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  const PY = 400 / 121; // 1평 = 3.305785㎡ (계량법 환산 기준)
  const isNum = (v) => typeof v === 'number' && isFinite(v);
  const N = (v) => {
    if (v === '' || v === null || v === undefined || typeof v === 'boolean') return null;
    const n = typeof v === 'number' ? v : +String(v).replace(/,/g, '');
    return isFinite(n) ? n : null;
  };
  const Z = (v) => (isNum(N(v)) ? N(v) : 0);
  const sum = (a) => a.reduce((s, x) => s + (isNum(x) ? x : 0), 0);
  const clone = (o) => JSON.parse(JSON.stringify(o));
  class CalcError extends Error {}
  function div(a, b, what) {
    if (!isNum(a) || !isNum(b)) return null;
    if (b === 0) throw new CalcError((what || '분모') + '가 0이므로 계산할 수 없습니다 (0으로 나눔)');
    return a / b;
  }

  /* ------------------------------------------------------------------
   * 기본 가정값 (사용자에게 공개, 프로젝트별 수정 가능)
   * ------------------------------------------------------------------ */
  const DEFAULT_ASSUMPTIONS = {
    asOf: '2026-12-17',
    corpTax: [
      { upTo: 2e8, rate: 10 },
      { upTo: 2e10, rate: 20 },
      { upTo: 3e11, rate: 22 },
      { upTo: null, rate: 25 },
    ],
    corpTaxBasis: '법인세법 제55조 ① — 2026.1.1. 이후 개시 사업연도분 (2억 이하 10%, 200억 이하 20%, 3,000억 이하 22%, 초과 25%)',
    corpTaxAsOf: '2026-01-01',
    localTaxRate: 10,
    localTaxBasis: '지방소득세(법인분) = 법인세 산출세액의 10% 수준으로 가정 (지방세법 제103조의20 — 실제 신고 시 확인)',
    acqTaxRate: 4.6,
    acqTaxBasis: '지방세법 제11조 비주거용 부동산 유상취득 4% + 지방교육세 0.4% + 농어촌특별세 0.2% (과밀억제권역 내 법인 중과 등 별도)',
    acqTaxAsOf: '2026-01-01',
    payDeposit: 10,
    payMiddle: 60,
    payBalance: 30,
    curve: 'linear',
    zoneBasis: '국토의 계획 및 이용에 관한 법률 시행령 제84조(건폐율)·제85조(용적률) 상한 — 실제 적용은 지자체 도시계획조례·지구단위계획에 따름',
    zoneAsOf: '2026-12-17',
  };

  /* 용도지역별 법정 상한 (국토계획법 시행령 제84조·제85조) */
  const ZONES = [
    ['제1종전용주거지역', 50, 100], ['제2종전용주거지역', 50, 150],
    ['제1종일반주거지역', 60, 200], ['제2종일반주거지역', 60, 250], ['제3종일반주거지역', 50, 300],
    ['준주거지역', 70, 500],
    ['중심상업지역', 90, 1500], ['일반상업지역', 80, 1300], ['근린상업지역', 70, 900], ['유통상업지역', 80, 1100],
    ['전용공업지역', 70, 300], ['일반공업지역', 70, 350], ['준공업지역', 70, 400],
    ['보전녹지지역', 20, 80], ['생산녹지지역', 20, 100], ['자연녹지지역', 20, 100],
    ['보전관리지역', 20, 80], ['생산관리지역', 20, 80], ['계획관리지역', 40, 100],
    ['농림지역', 20, 80], ['자연환경보전지역', 20, 80],
  ].map(([name, bcr, far]) => ({ name, bcr, far }));

  const DEV_TYPES = ['아파트', '오피스텔', '오피스', '물류센터', '상가', '복합개발', '지식산업센터', '기타'];
  const STAGES = ['검토', '매입', '인허가', '착공', '분양', '준공', '운영', '매각'];

  /* ------------------------------------------------------------------
   * 지표 사전 (정의 · 공식 · 기준) — 화면의 "지표 사전"과 결과 클릭 팝업에 사용
   * ------------------------------------------------------------------ */
  const DEF = {
    // 토지·건축
    sitePy: { ko: '대지면적(평)', en: 'Site Area', unit: 'py', f: '대지면적(㎡) ÷ 3.305785', def: '㎡ 단위 대지면적을 평으로 환산 (1평 = 400/121㎡)' },
    landPrice: { ko: '토지 매입금액', en: 'Land Price', unit: 'won', f: '입력값 또는 토지 평당가 × 대지면적(평)', def: '토지 매입대금(부대비용 제외)' },
    landPerPy: { ko: '토지 평당가격', en: 'Land Price per Pyeong', unit: 'wonpy', f: '토지 매입금액 ÷ 대지면적(평)', def: '대지 1평당 토지 매입가격' },
    footLegal: { ko: '최대 건축면적(법정 상한)', en: 'Max Building Footprint (Legal Cap)', unit: 'm2', f: '대지면적 × 법정 건폐율 상한', def: '국토계획법 시행령상 용도지역 건폐율 상한 기준 단순 계산. 실제 인허가 면적 아님' },
    gfaLegal: { ko: '용적률 산정 연면적(법정 상한)', en: 'FAR GFA (Legal Cap)', unit: 'm2', f: '대지면적 × 법정 용적률 상한', def: '법정 상한 기준 지상 연면적 한도. 실제 허용치는 조례·지구단위계획 등으로 낮아질 수 있음' },
    foot: { ko: '최대 건축면적(적용 건폐율)', en: 'Max Building Footprint', unit: 'm2', f: '대지면적 × 적용 건폐율', def: '조례·지구단위계획 등 실제 적용 건폐율 기준' },
    gfaFar: { ko: '용적률 산정 연면적(적용)', en: 'FAR-based GFA', unit: 'm2', f: '대지면적 × 적용 용적률', def: '용적률 산정용 지상 연면적 한도(지하층·주차장 등 제외 면적 기준)' },
    gfaAbove: { ko: '지상 연면적', en: 'Above-ground GFA', unit: 'm2', f: '층별 면적표 지상층 합계 (없으면 인허가 계획 연면적, 없으면 용적률 산정 연면적)', def: '지상층 바닥면적 합계' },
    gfaBelow: { ko: '지하 연면적', en: 'Below-ground GFA', unit: 'm2', f: '층별 면적표 지하층 합계 (없으면 지하층수 × 지하층 바닥면적)', def: '지하층 바닥면적 합계' },
    gfaTotal: { ko: '전체 연면적', en: 'Gross Floor Area', abbr: 'GFA', unit: 'm2', f: '지상 연면적 + 지하 연면적', def: '건축물 각 층 바닥면적의 합계' },
    leasable: { ko: '임대 가능 면적', en: 'Leasable Area', abbr: 'GLA', unit: 'm2', f: '지상 연면적(+지하 포함 선택 시 지하) − 비임대·비분양 면적', def: '계약면적(전용+공용) 기준 임대 가능 면적' },
    saleable: { ko: '분양 가능 면적', en: 'Saleable Area', unit: 'm2', f: '임대 가능 면적과 동일 기준(계약면적)', def: '계약면적 기준 분양 가능 면적' },
    netArea: { ko: '전용면적', en: 'Net Usable Area', abbr: 'NUA', unit: 'm2', f: '임대(분양) 가능 면적 × 전용률', def: '전용 사용 면적' },
    landPerGfa: { ko: '연면적당 토지비', en: 'Land Cost per GFA', unit: 'wonpy', f: '토지 매입금액 ÷ 전체 연면적(평)', def: '연면적 1평당 부담하는 토지비' },
    floorsNeed: { ko: '필요 지상 층수', en: 'Required Floors', unit: 'num', f: '올림(용적률 산정 연면적 ÷ 최대 건축면적)', def: '용적률을 모두 쓰기 위해 필요한 최소 지상 층수' },
    // 개발
    landTotal: { ko: '총 토지비', en: 'Total Land Cost', unit: 'won', f: '토지 매입금액 + 취득 관련 비용 + 철거비 + 명도비', def: '토지 확보에 소요되는 비용 합계' },
    hard: { ko: '직접공사비', en: 'Hard Cost', unit: 'won', f: '평당 건축공사비 × 연면적(평)', def: '건축 직접공사비' },
    soft: { ko: '간접공사비', en: 'Soft Cost', unit: 'won', f: '설계비 + 감리비 + 각종 부담금 + 인허가 비용', def: '공사 관련 간접비' },
    salesCost: { ko: '판매비', en: 'Sales & Marketing Cost', unit: 'won', f: '분양매출 × 분양대행 수수료율 + 광고·마케팅비', def: '분양 관련 비용' },
    contingency: { ko: '예비비', en: 'Contingency', unit: 'won', f: '직접공사비 × 예비비율', def: '공사비 변동 대비 예비비' },
    finCost: { ko: '총 금융비용', en: 'Total Financing Cost', unit: 'won', f: 'Σ(월초 대출잔액 × 연금리 ÷ 12) + 금융 수수료', def: '월별 실제 대출잔액 기준 이자 + 약정 수수료. 실행 전·상환 후 기간 이자 없음' },
    totalCost: { ko: '총 사업비', en: 'Total Development Cost', abbr: 'TDC', unit: 'won', f: '총 토지비 + 직접공사비 + 간접공사비 + 예비비 + 판매비 + 시행사 운영비 + 총 금융비용', def: '사업에 소요되는 비용 총계(세전)' },
    revenue: { ko: '총 분양매출', en: 'Gross Sales Revenue', abbr: 'GDV', unit: 'won', f: 'Σ(용도별 분양면적(평) × 평당 분양가) × 분양률', def: '예상 분양률을 반영한 분양 매출' },
    profitPre: { ko: '세전 사업이익', en: 'Pre-tax Profit', unit: 'won', f: '총 분양매출 − 총 사업비', def: '법인세 차감 전 사업이익' },
    tax: { ko: '법인세 등', en: 'Corporate & Local Tax', unit: 'won', f: '누진세율 적용 법인세 + 지방소득세', def: '세전이익(양수) 기준 단순 추정. 이월결손금·세무조정 미반영' },
    profitPost: { ko: '세후 사업이익', en: 'After-tax Profit', unit: 'won', f: '세전 사업이익 − 법인세 등', def: '세금 차감 후 이익' },
    marginRev: { ko: '매출액 대비 사업이익률', en: 'Profit on Revenue', unit: 'pct', f: '세전 사업이익 ÷ 총 분양매출', basis: '세전', def: '매출 대비 이익률' },
    marginCost: { ko: '사업비 대비 수익률', en: 'Profit on Cost', abbr: 'PoC', unit: 'pct', f: '세전 사업이익 ÷ 총 사업비', basis: '세전', def: '총 사업비 대비 이익률' },
    roeDev: { ko: '자기자본수익률', en: 'Return on Equity', abbr: 'ROE', unit: 'pct', f: '세전 사업이익 ÷ (자기자본 + 추가 자금조달액)', basis: '세전 · 자기자본 기준 · 사업기간 누적(연환산 아님)', def: '투입 자기자본 대비 이익' },
    eqIrrDev: { ko: '자기자본 IRR(연환산)', en: 'Equity IRR', unit: 'pct', f: '월별 자기자본 현금흐름 IRR → (1+월IRR)^12 − 1', basis: '세전 · 자기자본 기준', def: '자기자본 투입·회수 시점을 반영한 연환산 수익률' },
    bepPrice: { ko: '손익분기 분양가격(평균)', en: 'Break-even Sales Price', unit: 'wonpy', f: '세전이익 = 0 이 되는 평균 평당 분양가 (금융비용 재계산 포함, 이분법)', def: '모든 용도 분양가를 같은 비율로 조정해 이익이 0이 되는 가격' },
    bepRate: { ko: '손익분기 분양률', en: 'Break-even Sales Rate', unit: 'pct', f: '세전이익 = 0 이 되는 분양률 (이분법)', def: '' },
    maxLand: { ko: '최대 매입 가능 토지가격', en: 'Max Land Bid (Residual)', unit: 'won', f: '목표 매출이익률을 정확히 달성하는 토지가격 (취득비 비율 유지, 이분법)', def: '잔여법(Residual) 기준 토지가 상한' },
    shortfall: { ko: '추가 자금조달 필요액', en: 'Funding Shortfall', unit: 'won', f: 'Σ(월별 자금부족액 − 자기자본·대출 한도로 충당 불가분)', def: '자기자본·브릿지·본PF 한도를 모두 써도 부족한 금액' },
    peakDebt: { ko: '최대 대출잔액', en: 'Peak Debt', unit: 'won', f: 'max(월말 브릿지 + 본PF 잔액)', def: '' },
    // 투자분석
    gpi: { ko: '잠재총수입', en: 'Gross Potential Income', abbr: 'GPI', unit: 'won', f: '(월 임대료 + 월 기타수입) × 12 × (1+임대료 상승률)^(연차−1) [+ 보증금 운용수익: 별도적립 방식일 때만]', basis: '연간', def: '공실이 없다고 가정한 연간 총수입' },
    egi: { ko: '유효총수입', en: 'Effective Gross Income', abbr: 'EGI', unit: 'won', f: 'GPI − 공실·대손손실 (임대료·기타수입 × 공실률)', basis: '연간', def: '' },
    opex: { ko: '운영비', en: 'Operating Expenses', abbr: 'OPEX', unit: 'won', f: '연 운영비 × (1+운영비 상승률)^(연차−1)', basis: '연간', def: '이자·감가상각·CAPEX 제외 운영비용' },
    noi: { ko: '순영업소득', en: 'Net Operating Income', abbr: 'NOI', unit: 'won', f: 'EGI − OPEX', basis: '연간 · 세전 · 부채 무관', def: '' },
    capIn: { ko: '매입 Cap Rate', en: 'Going-in Cap Rate', unit: 'pct', f: '1년차 NOI ÷ 매입가격', basis: '연간', def: '매입가 대비 NOI 수익률' },
    capInAll: { ko: '총투자 기준 NOI 수익률', en: 'Yield on Total Cost', unit: 'pct', f: '1년차 NOI ÷ (매입가 + 취득부대비용)', def: '' },
    totalInv: { ko: '총 투자금액', en: 'Total Investment', unit: 'won', f: '매입가격 + 취득부대비용', def: '' },
    equity: { ko: '자기자본(초기 투입)', en: 'Initial Equity', unit: 'won', f: '매입가 + 취득부대비용 + 대출수수료 − 대출금 − 임대보증금(자금조달 방식일 때)', def: '보증금을 자금조달로 보는 경우 자기자본에서 차감하고, 매각 시 반환(중복 반영 없음)' },
    roi: { ko: '투자수익률(누적)', en: 'Return on Investment', abbr: 'ROI', unit: 'pct', f: '(보유기간 세전현금흐름 합계 + 매각 순회수액 − 자기자본) ÷ 자기자본', basis: '세전 · 자기자본 기준 · 보유기간 누적', def: '' },
    roe: { ko: '자기자본이익률(1년차)', en: 'Return on Equity', abbr: 'ROE', unit: 'pct', f: '(1년차 NOI − 1년차 이자비용) ÷ 자기자본', basis: '세전 · 발생주의 근사(원금상환·CAPEX 제외)', def: '' },
    coc: { ko: '현금배당수익률(1년차)', en: 'Cash on Cash Return', abbr: 'CoC', unit: 'pct', f: '1년차 세전현금흐름(BTCF) ÷ 자기자본', basis: '세전 · 현금 기준', def: 'BTCF = NOI − CAPEX − 원리금상환액' },
    cocAvg: { ko: '평균 현금배당수익률', en: 'Average Cash on Cash', unit: 'pct', f: '보유기간 평균 BTCF ÷ 자기자본', def: '' },
    npvU: { ko: 'NPV(Unlevered)', en: 'Net Present Value (Unlevered)', abbr: 'NPV', unit: 'won', f: 'Σ CFₜ ÷ (1+할인율)ᵗ, t=0..보유기간 (총투자 기준)', basis: '세전 · 총투자 기준', def: '' },
    npvL: { ko: 'NPV(Levered)', en: 'Net Present Value (Levered)', abbr: 'NPV', unit: 'won', f: 'Σ 자기자본 CFₜ ÷ (1+할인율)ᵗ', basis: '세전 · 자기자본 기준', def: '' },
    irrU: { ko: 'Unlevered IRR', en: 'Unlevered Internal Rate of Return', abbr: 'IRR', unit: 'pct', f: 'NPV(총투자 현금흐름) = 0 이 되는 할인율', basis: '세전 · 총투자 기준', def: '대출 없이 전액 자기자본 투자 시 수익률' },
    irrL: { ko: 'Levered IRR', en: 'Levered Internal Rate of Return', abbr: 'IRR', unit: 'pct', f: 'NPV(자기자본 현금흐름) = 0 이 되는 할인율', basis: '세전 · 자기자본 기준', def: '대출·보증금 레버리지 반영 수익률' },
    em: { ko: '지분 배수', en: 'Equity Multiple', abbr: 'EM', unit: 'x', f: '자기자본 회수 총액(보유기간 BTCF 합 + 매각 순회수) ÷ 자기자본', basis: '세전', def: '' },
    payback: { ko: '투자금 회수기간', en: 'Payback Period', unit: 'yr', f: '누적 자기자본 현금흐름이 0 이상이 되는 시점 (연내 선형보간, 매각 포함)', def: '' },
    salePrice: { ko: '예상 매각가격', en: 'Exit Value', unit: 'won', f: 'Exit Cap 방식: (보유기간+1)년차 NOI ÷ Exit Cap Rate / 직접입력 방식: 입력값', def: '' },
    netSale: { ko: '매각 순수입', en: 'Net Sale Proceeds', unit: 'won', f: '매각가격 × (1 − 매각비용률)', def: '대출 상환·보증금 반환 전' },
    dscr1: { ko: '부채상환비율(1년차)', en: 'Debt Service Coverage Ratio', abbr: 'DSCR', unit: 'x', f: '1년차 NOI ÷ 1년차 원리금상환액', basis: '연간', def: '' },
    // 금융
    ltv: { ko: '담보인정비율', en: 'Loan to Value', abbr: 'LTV', unit: 'pct', f: '총 대출금 ÷ 자산가치', def: '자기자본 트랜치 제외' },
    ltc: { ko: '총사업비 대비 대출비율', en: 'Loan to Cost', abbr: 'LTC', unit: 'pct', f: '총 대출금 ÷ 총 사업비(총 투자비)', def: '' },
    dscr: { ko: '부채상환비율', en: 'Debt Service Coverage Ratio', abbr: 'DSCR', unit: 'x', f: '연 NOI ÷ 첫 12개월 정기 원리금상환액(만기 일시상환액 제외)', def: '' },
    icr: { ko: '이자보상비율', en: 'Interest Coverage Ratio', abbr: 'ICR', unit: 'x', f: '연 NOI ÷ 첫 12개월 이자비용', def: '' },
    dy: { ko: '부채수익률', en: 'Debt Yield', abbr: 'DY', unit: 'pct', f: '연 NOI ÷ 총 대출금', def: '' },
    totalInt: { ko: '총 이자비용', en: 'Total Interest', unit: 'won', f: 'Σ 월별 이자 (분석기간 내)', def: '' },
    maxLoan: { ko: '최대 대출 가능금액', en: 'Maximum Loan Amount', unit: 'won', f: 'min(LTV 한도 × 가치, NOI ÷ DSCR 한도 ÷ 연 상환상수, NOI ÷ Debt Yield 한도)', def: '입력된 한도 기준만 적용' },
    reqEquity: { ko: '필요 자기자본', en: 'Required Equity', unit: 'won', f: '총 사업비 − 총 대출금', def: '' },
    // AM
    acqCap: { ko: '매입 Cap Rate', en: 'Acquisition Cap Rate', unit: 'pct', f: '매입 시 NOI ÷ 매입가격', def: '' },
    curCap: { ko: '현재가치 기준 Cap Rate', en: 'Current Cap Rate', unit: 'pct', f: '현재 NOI ÷ 현재 평가액', def: '' },
    amValue: { ko: '추정 자산가치', en: 'Estimated Value (Direct Cap)', unit: 'won', f: '현재 NOI ÷ 시장 Cap Rate', def: '투자검토용 추정치 (감정평가액 아님)' },
    occ: { ko: '임대율', en: 'Occupancy Rate', unit: 'pct', f: '임대면적 ÷ 임대 가능 면적', def: '면적 기준' },
    wale: { ko: '가중평균 잔여 임대차기간', en: 'Weighted Average Lease Expiry', abbr: 'WALE', unit: 'yr', f: 'Σ(잔여기간 × 월 임대료) ÷ Σ 월 임대료', def: '기준일 현재 임대 중인 계약만 (임대료 가중 / 면적 가중 별도 표시)' },
    waleArea: { ko: 'WALE(면적 가중)', en: 'WALE by Area', abbr: 'WALE', unit: 'yr', f: 'Σ(잔여기간 × 임대면적) ÷ Σ 임대면적', def: '' },
    yoc: { ko: '투자비 대비 수익률', en: 'Yield on Cost', abbr: 'YoC', unit: 'pct', f: '증가 NOI ÷ 리모델링 투자비', def: '' },
    // 리츠
    nav: { ko: '순자산가치', en: 'Net Asset Value', abbr: 'NAV', unit: 'won', f: '총자산 − 부동산 장부가 + 부동산 시가 − 총부채 (장부가 미입력 시: 총자산 − 총부채)', def: '' },
    navPs: { ko: '주당 NAV', en: 'NAV per Share', unit: 'wonps', f: 'NAV ÷ 발행주식수', def: '' },
    pnav: { ko: 'P/NAV', en: 'Price to NAV', abbr: 'P/NAV', unit: 'x', f: '주가 ÷ 주당 NAV', def: '' },
    ffo: { ko: '운영자금', en: 'Funds From Operations', abbr: 'FFO', unit: 'won', f: '당기순이익 + 감가상각비 − 자산매각이익(+매각손실) ± 기타 조정', def: '산정 기준·조정 항목은 화면에서 수정 가능' },
    affo: { ko: '조정 운영자금', en: 'Adjusted FFO', abbr: 'AFFO', unit: 'won', f: 'FFO − 반복적 자본적 지출 ± 기타 조정', def: '' },
    divYield: { ko: '배당수익률', en: 'Dividend Yield', unit: 'pct', f: '(배당금 ÷ 발행주식수) ÷ 주가', def: '' },
    payout: { ko: '배당성향', en: 'Payout Ratio', unit: 'pct', f: '배당금 ÷ 당기순이익', def: 'FFO·AFFO 기준 배당성향 별도 표시' },
    debtRatio: { ko: '부채비율', en: 'Debt to Equity', unit: 'pct', f: '총부채 ÷ 순자산(자본)', def: '' },
    portNoi: { ko: '포트폴리오 NOI', en: 'Portfolio NOI', unit: 'won', f: 'Σ 자산별 NOI', def: '' },
    portYield: { ko: '포트폴리오 수익률', en: 'Portfolio Yield', unit: 'pct', f: 'Σ NOI ÷ Σ 자산가치', def: '' },
    // 가치평가
    vCap: { ko: '수익환원법 가치', en: 'Direct Capitalization Value', unit: 'won', f: 'NOI ÷ Cap Rate', def: '투자검토용 추정치 — 공식 감정평가액 아님' },
    vDcf: { ko: 'DCF 가치', en: 'Discounted Cash Flow Value', abbr: 'DCF', unit: 'won', f: 'Σ (NOIₜ − CAPEXₜ) ÷ (1+r)ᵗ + 순매각가 ÷ (1+r)ᴴ', def: '투자검토용 추정치 — 공식 감정평가액 아님' },
    vComp: { ko: '거래사례비교 가치', en: 'Sales Comparison Value', unit: 'won', f: '보정 평균 평당가(연면적) × 대상 연면적(평)', def: '투자검토용 추정치 — 공식 감정평가액 아님' },
    vRecon: { ko: '가중 종합 추정가치', en: 'Reconciled Value', unit: 'won', f: 'Σ(방식별 가치 × 가중치) ÷ Σ 가중치(값이 있는 방식만)', def: '투자검토용 추정치 — 공식 감정평가액 아님' },
  };

  /* ------------------------------------------------------------------
   * Metric 생성기
   *   deps: [[라벨, 값, 단위, 'opt'(선택값)]]
   * ------------------------------------------------------------------ */
  function metric(id, deps, fn, extra) {
    const d = DEF[id] || {};
    const m = Object.assign(
      { id, ko: d.ko || id, en: d.en || '', abbr: d.abbr || '', unit: d.unit || 'won', f: d.f || '', def: d.def || '', basis: d.basis || '', used: [], v: null, missing: [], err: null, note: '', steps: '' },
      extra || {}
    );
    m.used = deps.map((x) => ({ label: x[0], v: x[1], unit: x[2] || 'won', opt: x[3] === 'opt' }));
    m.missing = m.used.filter((x) => !x.opt && !isNum(x.v)).map((x) => x.label);
    if (m.missing.length) return m;
    try {
      const v = fn.apply(null, m.used.map((x) => x.v));
      if (v === null || v === undefined) m.err = m.err || '계산 불가';
      else if (!isNum(v)) m.err = '계산 결과가 유효한 숫자가 아닙니다 (0으로 나눔 등)';
      else m.v = v;
    } catch (e) {
      m.err = e.message;
    }
    return m;
  }
  function metricV(id, v, used, extra) {
    return metric(id, (used || []).map((x) => [x[0], x[1], x[2], 'opt']), () => v, extra);
  }
  const u = (label, v, unit, opt) => [label, v, unit || 'won', opt ? 'opt' : ''];

  /* ------------------------------------------------------------------
   * 수학 유틸: NPV, IRR, 이분법, 상환 스케줄, 세금
   * ------------------------------------------------------------------ */
  function npv(rate, cfs) {
    let s = 0;
    for (let t = 0; t < cfs.length; t++) s += cfs[t] / Math.pow(1 + rate, t);
    return s;
  }
  function signChanges(cfs) {
    let c = 0, prev = 0;
    for (const x of cfs) {
      if (x === 0) continue;
      const s = Math.sign(x);
      if (prev && s !== prev) c++;
      prev = s;
    }
    return c;
  }
  /** IRR: 현금흐름 부호 변화가 없으면 null. 부호 변화가 2회 이상이면 multiple 경고 */
  function irr(cfs) {
    const sc = signChanges(cfs);
    if (sc === 0) return { v: null, reason: '현금흐름의 부호 변화가 없어 IRR이 존재하지 않습니다 (전부 유입 또는 전부 유출)' };
    const f = (r) => npv(r, cfs);
    // 넓은 구간에서 부호 변화 탐색 후 이분법
    const grid = [-0.99, -0.9, -0.75, -0.5, -0.3, -0.2, -0.1, -0.05, 0, 0.02, 0.05, 0.08, 0.1, 0.15, 0.2, 0.3, 0.5, 0.75, 1, 1.5, 2, 3, 5, 10];
    const roots = [];
    for (let i = 0; i < grid.length - 1; i++) {
      const a = grid[i], b = grid[i + 1];
      const fa = f(a), fb = f(b);
      if (!isFinite(fa) || !isFinite(fb)) continue;
      if (fa === 0) { roots.push(a); continue; }
      if (fa * fb < 0) {
        let lo = a, hi = b, flo = fa;
        for (let k = 0; k < 200; k++) {
          const mid = (lo + hi) / 2, fm = f(mid);
          if (Math.abs(hi - lo) < 1e-12) break;
          if (flo * fm <= 0) hi = mid; else { lo = mid; flo = fm; }
        }
        roots.push((lo + hi) / 2);
      }
    }
    if (!roots.length) return { v: null, reason: '-99% ~ 1000% 범위에서 IRR 해를 찾지 못했습니다' };
    // 0에 가장 가까운(경제적으로 의미 있는) 해 선택
    roots.sort((x, y) => Math.abs(x) - Math.abs(y));
    const res = { v: roots[0] };
    if (sc > 1 || roots.length > 1) res.multiple = true;
    if (res.multiple) res.reason = `현금흐름 부호가 ${sc}회 바뀌어 복수의 IRR이 존재할 수 있습니다` + (roots.length > 1 ? ` (발견된 해: ${roots.map((r) => (r * 100).toFixed(2) + '%').join(', ')})` : '');
    return res;
  }
  /** 이분법으로 f(x)=0 풀기. 해 없음·복수해 사유 반환 */
  function solve(f, lo, hi) {
    const flo = f(lo), fhi = f(hi);
    if (!isNum(flo) || !isNum(fhi)) return { x: null, reason: '탐색 구간 끝에서 계산이 불가능합니다' };
    if (flo === 0) return { x: lo };
    if (fhi === 0) return { x: hi };
    if (flo * fhi > 0) return { x: null, reason: '탐색 범위 안에서 목표를 만족하는 해가 없습니다 (구간 양 끝 결과의 부호가 같음)', flo, fhi };
    let changes = 0, prev = flo;
    const n = 24;
    for (let i = 1; i <= n; i++) {
      const v = f(lo + ((hi - lo) * i) / n);
      if (isNum(v) && v !== 0 && Math.sign(v) !== Math.sign(prev)) changes++;
      if (isNum(v) && v !== 0) prev = v;
    }
    let a = lo, b = hi, fa = flo;
    for (let k = 0; k < 120; k++) {
      const m = (a + b) / 2, fm = f(m);
      if (!isNum(fm)) return { x: null, reason: '중간값에서 계산 불가' };
      if (fa * fm <= 0) b = m; else { a = m; fa = fm; }
      if (Math.abs(b - a) <= Math.max(1e-9, Math.abs(m) * 1e-12)) break;
    }
    const out = { x: (a + b) / 2 };
    if (changes > 1) { out.multiple = true; out.reason = `탐색 구간에서 결과의 부호가 ${changes}회 바뀌어 복수의 해가 존재할 수 있습니다. 가장 가까운 해 1개만 표시합니다.`; }
    return out;
  }

  /**
   * 대출 상환 스케줄(월)
   * @param P 원금, ratePct 연이율(%), type 'bullet'|'annuity'|'equal', amortMonths 상환기준기간, horizon 분석개월, termMonths 만기(개월, 선택)
   * 반환: rows[{m, open, int, prin, balloon, pay, close}]
   */
  function amortSchedule(P, ratePct, type, amortMonths, horizon, termMonths) {
    const i = ratePct / 1200;
    const n = Math.max(1, Math.round(amortMonths || horizon || 1));
    const H = Math.max(0, Math.round(horizon));
    const term = termMonths ? Math.round(termMonths) : null;
    let bal = P;
    const pmt = i === 0 ? P / n : (P * i) / (1 - Math.pow(1 + i, -n));
    const rows = [];
    for (let m = 1; m <= H; m++) {
      const open = bal;
      if (open <= 1e-9) { rows.push({ m, open: 0, int: 0, prin: 0, balloon: 0, pay: 0, close: 0 }); continue; }
      const int = open * i;
      let prin = 0;
      if (type === 'annuity') prin = Math.min(open, pmt - int);
      else if (type === 'equal') prin = Math.min(open, P / n);
      else prin = 0; // bullet
      if (m === n && type !== 'bullet') prin = open; // 상환기간 종료 시 잔액 정리
      let balloon = 0;
      if (term && m === term) { balloon = open - prin; } // 만기 일시상환(차환 필요)
      else if (type === 'bullet' && !term && m === n) { balloon = open; }
      bal = open - prin - balloon;
      rows.push({ m, open, int, prin, balloon, pay: int + prin + balloon, close: bal });
    }
    return rows;
  }

  function progressiveTax(base, brackets) {
    if (!isNum(base) || base <= 0) return 0;
    let tax = 0, prev = 0;
    for (const b of brackets) {
      const top = b.upTo === null || b.upTo === undefined || b.upTo === '' ? Infinity : N(b.upTo);
      if (base > prev) tax += ((Math.min(base, top) - prev) * N(b.rate)) / 100;
      prev = top;
      if (base <= top) break;
    }
    return tax;
  }

  function curveWeights(n, kind) {
    if (n <= 0) return [];
    if (kind !== 'scurve') return Array(n).fill(1 / n);
    // S-curve: 누적 = (1−cos(πx))/2
    const w = [];
    for (let k = 0; k < n; k++) w.push((1 - Math.cos((Math.PI * (k + 1)) / n)) / 2 - (1 - Math.cos((Math.PI * k) / n)) / 2);
    return w;
  }

  /* ==================================================================
   * 1. 토지 및 건축 규모
   * ================================================================== */
  function landCalc(p) {
    const L = p.land || {};
    const site = N(L.site);
    const zone = ZONES.find((z) => z.name === L.zone) || null;
    const bcr = N(L.bcr), far = N(L.far);
    const out = { m: {}, warn: [], raw: {}, zone };
    const m = out.m;
    m.sitePy = metric('sitePy', [u('대지면적', site, 'm2')], (s) => s / PY);
    let lp = N(L.landPrice), lpSrc = '입력';
    if (!isNum(lp) && isNum(N(L.landPricePerPy)) && isNum(site)) { lp = N(L.landPricePerPy) * (site / PY); lpSrc = '평당가 × 면적'; }
    m.landPrice = metric('landPrice', [u('토지 매입금액(' + lpSrc + ')', lp)], (x) => x);
    m.landPerPy = metric('landPerPy', [u('토지 매입금액', lp), u('대지면적', site, 'm2')], (a, s) => div(a, s / PY, '대지면적'));
    if (isNum(N(L.landPrice)) && isNum(N(L.landPricePerPy)) && isNum(m.landPerPy.v) && Math.abs(m.landPerPy.v - N(L.landPricePerPy)) / m.landPerPy.v > 0.005)
      out.warn.push({ lv: 'mid', msg: `입력한 토지 평당가(${Math.round(N(L.landPricePerPy)).toLocaleString()}원)와 매입금액 기준 평당가(${Math.round(m.landPerPy.v).toLocaleString()}원)가 다릅니다. 매입금액을 우선 사용합니다.` });
    // 법정 상한
    m.footLegal = metric('footLegal', [u('대지면적', site, 'm2'), u('법정 건폐율 상한(' + (zone ? zone.name : '용도지역 미선택') + ')', zone ? zone.bcr : null, 'pct')], (s, r) => (s * r) / 100);
    m.gfaLegal = metric('gfaLegal', [u('대지면적', site, 'm2'), u('법정 용적률 상한(' + (zone ? zone.name : '용도지역 미선택') + ')', zone ? zone.far : null, 'pct')], (s, r) => (s * r) / 100);
    // 적용
    m.foot = metric('foot', [u('대지면적', site, 'm2'), u('적용 건폐율', bcr, 'pct')], (s, r) => (s * r) / 100);
    m.gfaFar = metric('gfaFar', [u('대지면적', site, 'm2'), u('적용 용적률', far, 'pct')], (s, r) => (s * r) / 100);
    if (zone && isNum(bcr) && bcr > zone.bcr) out.warn.push({ lv: 'high', msg: `적용 건폐율 ${bcr}%가 ${zone.name} 법정 상한 ${zone.bcr}%를 초과합니다.` });
    if (zone && isNum(far) && far > zone.far) out.warn.push({ lv: 'high', msg: `적용 용적률 ${far}%가 ${zone.name} 법정 상한 ${zone.far}%를 초과합니다. (인센티브 근거가 있는 경우만 가능)` });
    // 층별 면적
    const floors = (L.floors || []).filter((f) => isNum(N(f.area)));
    const aboveRows = floors.filter((f) => f.type !== '지하'), belowRows = floors.filter((f) => f.type === '지하');
    let above = null, aboveSrc = '';
    if (aboveRows.length) { above = sum(aboveRows.map((f) => N(f.area))); aboveSrc = '층별 면적표 지상 합계'; }
    else if (isNum(N(L.plannedGFA))) { above = N(L.plannedGFA); aboveSrc = '인허가(계획) 지상 연면적'; }
    else if (isNum(m.gfaFar.v)) { above = m.gfaFar.v; aboveSrc = '용적률 산정 연면적(한도) 가정'; }
    m.gfaAbove = metric('gfaAbove', [u('지상 연면적 (' + (aboveSrc || '근거 없음') + ')', above, 'm2')], (x) => x, { note: aboveSrc });
    let below = null, belowSrc = '';
    if (belowRows.length) { below = sum(belowRows.map((f) => N(f.area))); belowSrc = '층별 면적표 지하 합계'; }
    else if (N(L.floorsBelow) === 0) { below = 0; belowSrc = '지하 0개층'; }
    else if (isNum(N(L.floorsBelow)) && isNum(N(L.basementPlate))) { below = N(L.floorsBelow) * N(L.basementPlate); belowSrc = '지하층수 × 지하층 바닥면적'; }
    m.gfaBelow = metric('gfaBelow', [u('지하 연면적 (' + (belowSrc || '지하층수·지하층 바닥면적 또는 층별 면적 필요') + ')', below, 'm2')], (x) => x, { note: belowSrc });
    m.gfaTotal = metric('gfaTotal', [u('지상 연면적', above, 'm2'), u('지하 연면적', below, 'm2')], (a, b) => a + b);
    const nonSale = Z(L.nonSaleArea);
    const leas = isNum(above) ? above + (L.inclBasement && isNum(below) ? below : 0) - nonSale : null;
    m.leasable = metric('leasable', [u('지상 연면적', above, 'm2'), u('지하 포함 여부: ' + (L.inclBasement ? '포함' : '미포함'), L.inclBasement ? below : 0, 'm2'), u('비임대·비분양 면적', nonSale, 'm2', true)], () => (leas < 0 ? (() => { throw new CalcError('비임대 면적이 연면적보다 큽니다'); })() : leas));
    m.saleable = metric('saleable', [u('임대 가능 면적(계약면적)', m.leasable.v, 'm2')], (x) => x);
    m.netArea = metric('netArea', [u('임대(분양) 가능 면적', m.leasable.v, 'm2'), u('전용률', N(L.effRatio), 'pct')], (a, r) => {
      if (r > 100 || r <= 0) throw new CalcError('전용률은 0% 초과 100% 이하여야 합니다');
      return (a * r) / 100;
    });
    m.landPerGfa = metric('landPerGfa', [u('토지 매입금액', lp), u('전체 연면적', m.gfaTotal.v, 'm2')], (a, g) => div(a, g / PY, '전체 연면적'));
    m.floorsNeed = metric('floorsNeed', [u('용적률 산정 연면적', m.gfaFar.v, 'm2'), u('최대 건축면적', m.foot.v, 'm2')], (g, f) => Math.ceil(div(g, f, '최대 건축면적') - 1e-9));
    if (isNum(above) && isNum(m.gfaFar.v) && above > m.gfaFar.v * 1.0001 && aboveSrc !== '용적률 산정 연면적(한도) 가정')
      out.warn.push({ lv: 'high', msg: `계획 지상 연면적(${Math.round(above).toLocaleString()}㎡)이 적용 용적률 한도(${Math.round(m.gfaFar.v).toLocaleString()}㎡)를 초과합니다. 용적률 산정에서 제외되는 면적이 있는지 확인하세요.` });
    if (isNum(N(L.floorsAbove)) && isNum(m.floorsNeed.v) && N(L.floorsAbove) < m.floorsNeed.v)
      out.warn.push({ lv: 'mid', msg: `계획 지상 ${N(L.floorsAbove)}개층으로는 최대 건축면적을 모두 써도 용적률을 다 쓰지 못합니다 (최소 ${m.floorsNeed.v}개층 필요).` });
    const footPlan = aboveRows.length ? Math.max(...aboveRows.map((f) => N(f.area))) : null;
    if (isNum(footPlan) && isNum(m.foot.v) && footPlan > m.foot.v * 1.0001)
      out.warn.push({ lv: 'high', msg: `층별 면적 중 최대 바닥면적(${Math.round(footPlan).toLocaleString()}㎡)이 적용 건폐율 기준 최대 건축면적(${Math.round(m.foot.v).toLocaleString()}㎡)보다 큽니다 (건축면적은 수평투영면적 기준이므로 확인 필요).` });
    out.raw = { site, landPrice: lp, gfaAbove: above, gfaBelow: below, gfaTotal: m.gfaTotal.v, leasable: m.leasable.v, foot: m.foot.v, gfaFar: m.gfaFar.v, footLegal: m.footLegal.v, gfaLegal: m.gfaLegal.v, aboveSrc, belowSrc };
    return out;
  }

  /* ==================================================================
   * 2. 개발 사업수지 (월별 자금수지 시뮬레이션)
   * ================================================================== */
  const DEV_REQ = [
    ['landPrice', '토지 매입금액'], ['gfa', '연면적'], ['constPerPy', '평당 건축공사비'], ['equity', '자기자본'],
    ['totalMonths', '사업기간'], ['constStart', '착공 시점(개월)'], ['constMonths', '공사기간'], ['salesStart', '분양 개시 시점(개월)'],
    ['salesMonths', '분양기간'], ['salesRate', '예상 분양률'],
  ];
  const DEV_OPT = [
    ['acqCost', '취득 관련 비용'], ['demolition', '철거비'], ['eviction', '명도비'], ['design', '설계비'], ['supervision', '감리비'],
    ['levies', '각종 부담금'], ['permit', '인허가 비용'], ['salesFeeRate', '분양대행 수수료율'], ['marketing', '광고·마케팅비'],
    ['opex', '시행사 운영비'], ['contingencyRate', '예비비율'], ['bridgeAmt', '브릿지론 금액'], ['bridgeRate', '브릿지론 금리'],
    ['bridgeFeeRate', '브릿지 수수료율'], ['pfAmt', '본PF 금액'], ['pfRate', '본PF 금리'], ['pfFeeRate', '본PF 수수료율'],
  ];

  function devResolve(p) {
    const d = p.dev || {}, A = Object.assign({}, DEFAULT_ASSUMPTIONS, p.assume || {});
    const lc = landCalc(p);
    const r = { src: {}, zeroed: [], missing: [] };
    for (const [k] of DEV_REQ) r[k] = N(d[k]);
    r.src.landPrice = '입력'; r.src.gfa = '입력';
    if (!isNum(r.landPrice) && isNum(lc.raw.landPrice)) { r.landPrice = lc.raw.landPrice; r.src.landPrice = '토지·건축 분석 연동'; }
    if (!isNum(r.gfa) && isNum(lc.raw.gfaTotal)) { r.gfa = lc.raw.gfaTotal; r.src.gfa = '토지·건축 분석 연동(전체 연면적)'; }
    for (const [k, label] of DEV_OPT) {
      const v = N(d[k]);
      if (!isNum(v)) r.zeroed.push(label);
      r[k] = isNum(v) ? v : 0;
    }
    if (r.bridgeAmt > 0 && !isNum(N(d.bridgeRate))) r.missing.push('브릿지론 금리');
    if (r.pfAmt > 0 && !isNum(N(d.pfRate))) r.missing.push('본PF 금리');
    const rows = (d.sales || []).filter((s) => isNum(N(s.area)) && isNum(N(s.price)));
    r.salesRows = rows.map((s) => ({ use: s.use || '-', area: N(s.area), price: N(s.price), rev: (N(s.area) / PY) * N(s.price) }));
    r.revenueGross = sum(r.salesRows.map((s) => s.rev));
    r.salesArea = sum(r.salesRows.map((s) => s.area));
    if (!r.salesRows.length) r.missing.push('용도별 분양면적·평당 분양가(최소 1행)');
    for (const [k, label] of DEV_REQ) if (!isNum(r[k])) r.missing.push(label);
    r.payDeposit = N(A.payDeposit); r.payMiddle = N(A.payMiddle); r.payBalance = N(A.payBalance);
    r.curve = d.curve || A.curve || 'linear';
    r.taxOn = !!d.taxOn; r.corpTax = A.corpTax; r.localTaxRate = N(A.localTaxRate);
    r.priceScale = 1;
    r.errors = [];
    if (isNum(r.payDeposit) && isNum(r.payMiddle) && isNum(r.payBalance) && Math.abs(r.payDeposit + r.payMiddle + r.payBalance - 100) > 1e-6)
      r.errors.push('분양대금 납부비율(계약금+중도금+잔금)의 합이 100%가 아닙니다');
    if (isNum(r.salesRate) && (r.salesRate < 0 || r.salesRate > 100)) r.errors.push('분양률은 0~100% 범위여야 합니다');
    ['totalMonths', 'constMonths', 'salesMonths'].forEach((k) => { if (isNum(r[k]) && (r[k] <= 0 || r[k] % 1)) r.errors.push(`${DEV_REQ.find((x) => x[0] === k)[1]}은(는) 1 이상의 정수(개월)여야 합니다`); });
    ['constStart', 'salesStart'].forEach((k) => { if (isNum(r[k]) && (r[k] < 0 || r[k] % 1)) r.errors.push(`${DEV_REQ.find((x) => x[0] === k)[1]}은(는) 0 이상의 정수여야 합니다`); });
    ['landPrice', 'gfa', 'constPerPy', 'equity'].forEach((k) => { if (isNum(r[k]) && r[k] < 0) r.errors.push(`${DEV_REQ.find((x) => x[0] === k)[1]}에 음수를 입력할 수 없습니다`); });
    if (isNum(r.gfa) && r.gfa === 0) r.errors.push('연면적이 0입니다');
    return r;
  }

  function devSim(r) {
    const T = r.totalMonths, cs = r.constStart, cm = r.constMonths, C = cs + cm; // C: 준공월
    const ss = r.salesStart, sm = Math.max(1, r.salesMonths);
    const H = Math.max(T, C, ss + sm - 1);
    const warn = [];
    if (C > T) warn.push(`준공 시점(${C}개월)이 사업기간(${T}개월)을 넘어 분석기간을 ${H}개월로 연장했습니다`);
    else if (ss + sm - 1 > T) warn.push(`분양 종료 시점(${ss + sm - 1}개월)이 사업기간을 넘어 분석기간을 ${H}개월로 연장했습니다`);
    const K = ['land', 'acq', 'demo', 'hard', 'contingency', 'soft', 'salesCost', 'opex', 'intB', 'intP', 'fees', 'out', 'salesIn', 'equityIn', 'bDraw', 'bRepay', 'pDraw', 'pRepay', 'shortfall', 'balB', 'balP', 'cash'];
    const rows = [];
    for (let t = 0; t <= H; t++) { const o = { t }; K.forEach((k) => (o[k] = 0)); rows.push(o); }
    const spread = (key, amt, a, b, w) => {
      if (!amt) return;
      a = Math.max(0, Math.min(a, H)); b = Math.max(a, Math.min(b, H));
      const n = b - a + 1;
      for (let t = a; t <= b; t++) rows[t][key] += amt * (w ? w[t - a] : 1 / n);
    };
    rows[0].land += r.landPrice;
    rows[0].acq += r.acqCost;
    const pre = Math.max(0, cs - 1);
    spread('demo', r.demolition + r.eviction, 0, pre);
    spread('soft', r.design + r.permit, 0, pre);
    rows[Math.min(cs, H)].soft += r.levies;
    const hard = (r.constPerPy * r.gfa) / PY;
    const cont = (hard * r.contingencyRate) / 100;
    const w = curveWeights(cm, r.curve);
    spread('hard', hard, cs, C - 1, w);
    spread('contingency', cont, cs, C - 1, w);
    spread('soft', r.supervision, cs, C - 1);
    spread('salesCost', r.marketing, ss, ss + sm - 1);
    spread('opex', r.opex, 0, H);
    // 분양 매출 및 대금 회수
    const gross = r.revenueGross * (isNum(r.priceScale) ? r.priceScale : 1);
    const sold = (gross * r.salesRate) / 100;
    const pd = r.payDeposit / 100, pmid = r.payMiddle / 100, pbal = r.payBalance / 100;
    const per = sold / sm;
    for (let mth = ss; mth <= ss + sm - 1; mth++) {
      if (mth >= C) { rows[mth].salesIn += per; continue; }
      rows[mth].salesIn += per * pd;
      const a = mth + 1, b = C - 1;
      if (b >= a) for (let t = a; t <= b; t++) rows[t].salesIn += (per * pmid) / (b - a + 1);
      else rows[C].salesIn += per * pmid;
      rows[C].salesIn += per * pbal;
    }
    for (const R of rows) R.salesCost += (R.salesIn * r.salesFeeRate) / 100;
    // 자금 조달 시뮬레이션 (월초 잔액 기준 이자)
    let cash = 0, bB = 0, bP = 0, bUsed = 0, pUsed = 0, shortfall = 0;
    const pfStart = Math.min(cs, H);
    for (let t = 0; t <= H; t++) {
      const R = rows[t];
      R.intB = (bB * r.bridgeRate) / 1200;
      R.intP = (bP * r.pfRate) / 1200;
      if (t === 0) { R.equityIn = r.equity; if (r.bridgeAmt > 0 && pfStart > 0) R.fees += (r.bridgeAmt * r.bridgeFeeRate) / 100; }
      if (t === pfStart && r.pfAmt > 0) R.fees += (r.pfAmt * r.pfFeeRate) / 100;
      R.out = R.land + R.acq + R.demo + R.hard + R.contingency + R.soft + R.salesCost + R.opex + R.intB + R.intP + R.fees;
      cash += R.equityIn + R.salesIn - R.out;
      if (t === pfStart && bB > 0) {
        const x = Math.min(bB, r.pfAmt - pUsed);
        if (x > 0) { bP += x; pUsed += x; R.pDraw += x; bB -= x; R.bRepay += x; }
      }
      if (cash < 0) {
        let need = -cash;
        if (t < pfStart) { const x = Math.min(need, Math.max(0, r.bridgeAmt - bUsed)); if (x > 0) { bB += x; bUsed += x; R.bDraw += x; need -= x; } }
        else { const x = Math.min(need, Math.max(0, r.pfAmt - pUsed)); if (x > 0) { bP += x; pUsed += x; R.pDraw += x; need -= x; } }
        if (need > 1e-6) { R.shortfall += need; shortfall += need; }
        cash = 0;
      }
      if ((t >= C || t === H) && cash > 0) {
        let x = Math.min(cash, bB); bB -= x; R.bRepay += x; cash -= x;
        x = Math.min(cash, bP); bP -= x; R.pRepay += x; cash -= x;
      }
      if (t === H && (bB > 1e-6 || bP > 1e-6)) {
        const need = bB + bP;
        R.bRepay += bB; R.pRepay += bP; bB = 0; bP = 0;
        R.shortfall += need; shortfall += need;
        warn.push('사업 종료 시점에 대출 잔액을 상환할 현금이 부족하여 추가 자금조달이 필요합니다');
      }
      R.balB = bB; R.balP = bP; R.cash = cash;
      R.phase = t === 0 ? '토지매입' : t < cs ? '인허가·착공준비' : t < C ? '공사' : t === C ? '준공' : '준공 후';
      if (t >= ss && t <= ss + sm - 1) R.phase += '·분양';
    }
    const tot = {};
    K.forEach((k) => (tot[k] = sum(rows.map((x) => x[k]))));
    const interest = tot.intB + tot.intP;
    const res = {
      rows, H, C, warn, hard, cont, sold, gross,
      landTotal: r.landPrice + r.acqCost + r.demolition + r.eviction,
      soft: r.design + r.supervision + r.levies + r.permit,
      salesCost: tot.salesCost,
      opex: r.opex,
      interest, fees: tot.fees, finCost: interest + tot.fees,
      shortfall, cashEnd: rows[H].cash,
      peakDebt: Math.max(...rows.map((x) => x.balB + x.balP)),
      bridgeUsed: bUsed, pfUsed: pUsed,
    };
    res.totalCost = res.landTotal + hard + cont + res.soft + res.salesCost + res.opex + res.finCost;
    res.profit = sold - res.totalCost;
    // 자기자본 현금흐름
    const eq = rows.map((x) => -(x.equityIn + x.shortfall));
    eq[H] += res.cashEnd;
    res.eqFlows = eq;
    return res;
  }

  function devCalc(p) {
    const r = devResolve(p);
    const out = { r, m: {}, warn: [], ok: false, sim: null };
    const m = out.m;
    if (r.zeroed.length) out.warn.push({ lv: 'low', msg: '미입력 선택 항목을 0으로 처리: ' + r.zeroed.join(', ') });
    r.errors.forEach((e) => out.warn.push({ lv: 'high', msg: e }));
    // 부분 계산 (시뮬레이션 불필요 항목)
    m.landTotal = metric('landTotal', [u('토지 매입금액(' + r.src.landPrice + ')', r.landPrice), u('취득 관련 비용', r.acqCost, 'won', 1), u('철거비', r.demolition, 'won', 1), u('명도비', r.eviction, 'won', 1)], (a, b, c, d) => a + b + c + d);
    m.hard = metric('hard', [u('평당 건축공사비', r.constPerPy, 'wonpy'), u('연면적(' + r.src.gfa + ')', r.gfa, 'm2')], (c, g) => (c * g) / PY);
    m.soft = metric('soft', [u('설계비', r.design, 'won', 1), u('감리비', r.supervision, 'won', 1), u('각종 부담금', r.levies, 'won', 1), u('인허가 비용', r.permit, 'won', 1)], (a, b, c, d) => a + b + c + d);
    m.contingency = metric('contingency', [u('직접공사비', m.hard.v), u('예비비율', r.contingencyRate, 'pct', 1)], (h, c) => (h * c) / 100);
    m.revenue = metric('revenue', [u('분양 가능 매출(100%)', r.salesRows.length ? r.revenueGross : null), u('예상 분양률', r.salesRate, 'pct')], (g, s) => (g * s) / 100, { steps: r.salesRows.map((s) => `${s.use}: ${(s.area / PY).toFixed(1)}평 × ${Math.round(s.price).toLocaleString()}원/평 = ${Math.round(s.rev).toLocaleString()}원`).join('\n') });
    if (r.missing.length || r.errors.length) { out.missingAll = r.missing; return out; }
    const s = devSim(r);
    out.sim = s; out.ok = true;
    s.warn.forEach((w) => out.warn.push({ lv: 'mid', msg: w }));
    const simUsed = (extra) => [u('월별 자금수지 시뮬레이션 결과', 0, 'won', 1)].concat(extra || []);
    m.salesCost = metricV('salesCost', s.salesCost, [u('분양매출', s.sold), u('분양대행 수수료율', r.salesFeeRate, 'pct'), u('광고·마케팅비', r.marketing)]);
    m.opexDev = metricV('opex', s.opex, [u('시행사 운영비', r.opex)], { ko: '시행사 운영비', en: 'Developer G&A', abbr: '', f: '입력값(사업기간 균등 배분)', basis: '사업기간 합계' });
    m.finCost = metricV('finCost', s.finCost, [u('브릿지 이자', sum(s.rows.map((x) => x.intB))), u('본PF 이자', sum(s.rows.map((x) => x.intP))), u('금융 수수료', s.fees), u('브릿지 금리', r.bridgeRate, 'pct'), u('본PF 금리', r.pfRate, 'pct')]);
    m.totalCost = metricV('totalCost', s.totalCost, [u('총 토지비', s.landTotal), u('직접공사비', s.hard), u('간접공사비', s.soft), u('예비비', s.cont), u('판매비', s.salesCost), u('시행사 운영비', s.opex), u('총 금융비용', s.finCost)]);
    m.revenue = metricV('revenue', s.sold, [u('분양 가능 매출(100%)', s.gross), u('예상 분양률', r.salesRate, 'pct')], { steps: m.revenue.steps });
    m.profitPre = metricV('profitPre', s.profit, [u('총 분양매출', s.sold), u('총 사업비', s.totalCost)]);
    if (r.taxOn) {
      const base = Math.max(0, s.profit);
      const ct = progressiveTax(base, r.corpTax);
      const tax = ct * (1 + r.localTaxRate / 100);
      m.tax = metricV('tax', tax, [u('과세표준(세전이익, 양수만)', base), u('법인세', ct), u('지방소득세율(법인세 대비)', r.localTaxRate, 'pct')], { steps: r.corpTax.map((b) => `${b.upTo ? '~' + (N(b.upTo) / 1e8).toLocaleString() + '억' : '초과'} : ${b.rate}%`).join(' / ') });
      m.profitPost = metricV('profitPost', s.profit - tax, [u('세전 사업이익', s.profit), u('법인세 등', tax)]);
    } else {
      m.tax = metric('tax', [u('세금 적용 체크', null)], (x) => x, { note: '세금 정보 적용 시 계산' });
      m.profitPost = metric('profitPost', [u('세금 적용 체크(세후 계산은 세금 정보 입력 시)', null)], (x) => x);
    }
    m.marginRev = metric('marginRev', [u('세전 사업이익', s.profit), u('총 분양매출', s.sold)], (a, b) => div(a, b, '총 분양매출') * 100);
    m.marginCost = metric('marginCost', [u('세전 사업이익', s.profit), u('총 사업비', s.totalCost)], (a, b) => div(a, b, '총 사업비') * 100);
    m.roeDev = metric('roeDev', [u('세전 사업이익', s.profit), u('자기자본', r.equity), u('추가 자금조달액', s.shortfall)], (a, e, sf) => div(a, e + sf, '자기자본') * 100);
    const ei = irr(s.eqFlows);
    m.eqIrrDev = metricV('eqIrrDev', isNum(ei.v) ? (Math.pow(1 + ei.v, 12) - 1) * 100 : null, [u('월 IRR', isNum(ei.v) ? ei.v * 100 : null, 'pct')], { err: ei.v === null ? ei.reason : null, note: ei.multiple ? ei.reason : '' });
    m.shortfall = metricV('shortfall', s.shortfall, [u('자기자본', r.equity), u('브릿지 한도', r.bridgeAmt), u('본PF 한도', r.pfAmt)]);
    m.peakDebt = metricV('peakDebt', s.peakDebt, [u('브릿지 실행액', s.bridgeUsed), u('본PF 실행액', s.pfUsed)]);
    if (s.shortfall > 0) out.warn.push({ lv: 'high', msg: `자기자본·대출 한도로 충당되지 않는 자금 ${Math.round(s.shortfall / 1e6).toLocaleString()}백만원이 필요합니다.` });
    if (s.profit < 0) out.warn.push({ lv: 'high', msg: '세전 사업이익이 음수(손실)입니다.' });
    // 손익분기 분양가 / 분양률 / 최대 토지가
    const pf = (mod) => devSim(Object.assign({}, r, mod)).profit;
    const avgPrice = r.salesArea > 0 ? r.revenueGross / (r.salesArea / PY) : null;
    const bp = solve((k) => pf({ priceScale: k }), 0, 10);
    m.bepPrice = metricV('bepPrice', bp.x !== null && isNum(avgPrice) ? avgPrice * bp.x : null, [u('현재 평균 평당 분양가', avgPrice, 'wonpy'), u('가격 조정배수(해)', bp.x, 'x')], { err: bp.x === null ? '분양가 0~10배 범위에서 손익분기점을 찾지 못했습니다' : null, note: bp.reason || '' });
    let br;
    if (pf({ salesRate: 100 }) < 0) br = { x: null, reason: '분양률 100%에서도 손실이므로 손익분기 분양률이 존재하지 않습니다' };
    else if (pf({ salesRate: 0 }) >= 0) br = { x: 0, reason: '분양률 0%에서도 손실이 아닙니다(비정상 입력 여부 확인)' };
    else br = solve((x) => pf({ salesRate: x }), 0, 100);
    m.bepRate = metricV('bepRate', br.x, [u('현재 분양률', r.salesRate, 'pct')], { err: br.x === null ? br.reason : null, note: br.x !== null ? br.reason || '' : '' });
    const tm = N((p.dev || {}).targetMargin);
    if (isNum(tm)) {
      const acqRatio = r.landPrice > 0 ? r.acqCost / r.landPrice : 0;
      const fm = (L) => { const x = devSim(Object.assign({}, r, { landPrice: L, acqCost: L * acqRatio })); return x.sold > 0 ? x.profit / x.sold - tm / 100 : NaN; };
      const sl = solve(fm, 0, Math.max(r.landPrice * 20, s.sold * 2, 1));
      m.maxLand = metricV('maxLand', sl.x, [u('목표 매출이익률', tm, 'pct'), u('취득비/토지가 비율', acqRatio * 100, 'pct')], { err: sl.x === null ? '토지가 0원에서도 목표 이익률을 달성할 수 없습니다 — ' + (sl.reason || '') : null, note: sl.reason || '' });
    } else m.maxLand = metric('maxLand', [u('목표 매출이익률', null, 'pct')], (x) => x);
    return out;
  }

  /* ==================================================================
   * 3. 투자 분석 (연간 현금흐름)
   * ================================================================== */
  function invResolve(p, ovr) {
    const I = Object.assign({}, p.inv || {}, ovr || {});
    const r = { missing: [], zeroed: [], errors: [] };
    const req = [['price', '매입가격'], ['rent', '월 임대료'], ['vacancy', '공실률'], ['opex', '연 운영비'], ['hold', '보유기간'], ['discount', '할인율']];
    req.forEach(([k, l]) => { r[k] = N(I[k]); if (!isNum(r[k])) r.missing.push(l); });
    const opt = [['acqCost', '취득부대비용'], ['deposit', '임대보증금'], ['other', '월 기타수입'], ['rentGrowth', '임대료 상승률'], ['opexGrowth', '운영비 상승률'], ['capex', '연 CAPEX'], ['loanFeeRate', '대출 수수료율'], ['saleCostRate', '매각비용률'], ['depositYield', '보증금 운용수익률']];
    opt.forEach(([k, l]) => { const v = N(I[k]); if (!isNum(v)) r.zeroed.push(l); r[k] = isNum(v) ? v : 0; });
    r.depositMode = I.depositMode === 'reserve' ? 'reserve' : 'financing';
    r.loanMode = I.loanMode === 'ltv' ? 'ltv' : 'amount';
    if (r.loanMode === 'ltv') r.loan = isNum(N(I.ltv)) && isNum(r.price) ? (r.price * N(I.ltv)) / 100 : (r.zeroed.push('LTV'), 0);
    else { r.loan = N(I.loanAmt); if (!isNum(r.loan)) { r.loan = 0; r.zeroed.push('대출금'); } }
    r.loanRate = N(I.loanRate);
    if (r.loan > 0 && !isNum(r.loanRate)) r.missing.push('대출금리');
    if (!isNum(r.loanRate)) r.loanRate = 0;
    r.amort = ['bullet', 'annuity', 'equal'].includes(I.amort) ? I.amort : 'bullet';
    r.amortYears = N(I.amortYears);
    r.exitMode = I.exitMode === 'price' ? 'price' : 'cap';
    r.exitCap = N(I.exitCap); r.exitPrice = N(I.exitPrice);
    if (r.exitMode === 'cap' && !isNum(r.exitCap)) r.missing.push('Exit Cap Rate');
    if (r.exitMode === 'price' && !isNum(r.exitPrice)) r.missing.push('예상 매각가격');
    r.salePriceAdj = isNum(N(I.salePriceAdj)) ? N(I.salePriceAdj) : 1;
    if (isNum(r.hold) && (r.hold < 1 || r.hold > 50 || r.hold % 1)) r.errors.push('보유기간은 1~50년의 정수여야 합니다');
    if (isNum(r.vacancy) && (r.vacancy < 0 || r.vacancy > 100)) r.errors.push('공실률은 0~100% 범위여야 합니다');
    if (isNum(r.price) && r.price <= 0) r.errors.push('매입가격은 0보다 커야 합니다');
    if (r.exitMode === 'cap' && isNum(r.exitCap) && r.exitCap <= 0) r.errors.push('Exit Cap Rate는 0보다 커야 합니다');
    if (isNum(r.discount) && r.discount <= -100) r.errors.push('할인율이 -100% 이하입니다');
    return r;
  }

  function invModel(r) {
    const H = r.hold, years = [];
    const amortM = isNum(r.amortYears) && r.amortYears > 0 ? r.amortYears * 12 : H * 12;
    const sched = r.loan > 0 ? amortSchedule(r.loan, r.loanRate, r.amort, amortM, H * 12, null) : [];
    const g = r.rentGrowth / 100, og = r.opexGrowth / 100, v = r.vacancy / 100;
    for (let y = 1; y <= H + 1; y++) {
      const f = Math.pow(1 + g, y - 1);
      const rentA = r.rent * 12 * f, otherA = r.other * 12 * f;
      const depInc = r.depositMode === 'reserve' ? (r.deposit * r.depositYield) / 100 : 0;
      const gpi = rentA + otherA + depInc;
      const vacLoss = (rentA + otherA) * v;
      const egi = gpi - vacLoss;
      const opex = r.opex * Math.pow(1 + og, y - 1);
      const noi = egi - opex;
      const capex = r.capex;
      const row = { y, rentA, otherA, depInc, gpi, vacLoss, egi, opex, noi, capex, cfbd: noi - capex, int: 0, prin: 0, ds: 0, btcf: 0, bal: 0 };
      if (y <= H) {
        const ms = sched.slice((y - 1) * 12, y * 12);
        row.int = sum(ms.map((x) => x.int)); row.prin = sum(ms.map((x) => x.prin + x.balloon));
        row.ds = row.int + row.prin;
        row.bal = ms.length ? ms[ms.length - 1].close : 0;
        row.btcf = row.cfbd - row.ds;
      }
      years.push(row);
    }
    const hy = years.slice(0, H);
    const noiExit = years[H].noi;
    let salePrice = r.exitMode === 'cap' ? div(noiExit, r.exitCap / 100, 'Exit Cap Rate') : r.exitPrice;
    salePrice *= r.salePriceAdj;
    const saleCost = (salePrice * r.saleCostRate) / 100;
    const netSale = salePrice - saleCost;
    const loanBal = hy.length ? hy[H - 1].bal : r.loan;
    const depFin = r.depositMode === 'financing' ? r.deposit : 0;
    const loanFee = (r.loan * r.loanFeeRate) / 100;
    const totalInv = r.price + r.acqCost;
    const equity = totalInv + loanFee - r.loan - depFin;
    const cfU = [-totalInv].concat(hy.map((x) => x.cfbd));
    cfU[H] += netSale;
    const cfL = [-equity].concat(hy.map((x) => x.btcf));
    const exitEq = netSale - loanBal - depFin;
    cfL[H] += exitEq;
    return { years, hy, sched, salePrice, saleCost, netSale, loanBal, depFin, loanFee, totalInv, equity, cfU, cfL, exitEq, noiExit };
  }

  function payback(cfs) {
    let cum = cfs[0];
    if (cum >= 0) return 0;
    for (let t = 1; t < cfs.length; t++) {
      const prev = cum; cum += cfs[t];
      if (cum >= 0) return t - 1 + (cfs[t] ? -prev / cfs[t] : 0);
    }
    return null;
  }

  function invCalc(p, ovr) {
    const r = invResolve(p, ovr);
    const out = { r, m: {}, warn: [], ok: false, model: null };
    const m = out.m;
    if (r.zeroed.length) out.warn.push({ lv: 'low', msg: '미입력 선택 항목을 0으로 처리: ' + r.zeroed.join(', ') });
    r.errors.forEach((e) => out.warn.push({ lv: 'high', msg: e }));
    m.totalInv = metric('totalInv', [u('매입가격', r.price), u('취득부대비용', r.acqCost, 'won', 1)], (a, b) => a + b);
    if (r.missing.length || r.errors.length) {
      out.missingAll = r.missing;
      // 입력이 부분적이어도 가능한 지표
      const g1 = isNum(r.rent) ? (r.rent + r.other) * 12 : null;
      m.gpi = metric('gpi', [u('월 임대료', r.rent), u('월 기타수입', r.other, 'won', 1)], (a, b) => (a + b) * 12);
      m.egi = metric('egi', [u('GPI(1년차)', g1), u('공실률', r.vacancy, 'pct')], (a, v) => a * (1 - v / 100));
      m.noi = metric('noi', [u('EGI(1년차)', m.egi.v), u('OPEX(1년차)', r.opex)], (a, b) => a - b);
      m.capIn = metric('capIn', [u('1년차 NOI', m.noi.v), u('매입가격', r.price)], (a, b) => div(a, b, '매입가격') * 100);
      return out;
    }
    let M;
    try { M = invModel(r); } catch (e) { out.warn.push({ lv: 'high', msg: e.message }); return out; }
    out.model = M; out.ok = true;
    const y1 = M.years[0];
    m.gpi = metricV('gpi', y1.gpi, [u('월 임대료', r.rent), u('월 기타수입', r.other), u('보증금 운용수익(별도적립 방식)', y1.depInc)]);
    m.egi = metricV('egi', y1.egi, [u('GPI', y1.gpi), u('공실률', r.vacancy, 'pct'), u('공실손실', y1.vacLoss)]);
    m.opex = metricV('opex', y1.opex, [u('연 운영비', r.opex)]);
    m.noi = metricV('noi', y1.noi, [u('EGI', y1.egi), u('OPEX', y1.opex)]);
    m.capIn = metric('capIn', [u('1년차 NOI', y1.noi), u('매입가격', r.price)], (a, b) => div(a, b, '매입가격') * 100);
    m.capInAll = metric('capInAll', [u('1년차 NOI', y1.noi), u('총 투자금액', M.totalInv)], (a, b) => div(a, b, '총 투자금액') * 100);
    m.equity = metricV('equity', M.equity, [u('매입가격', r.price), u('취득부대비용', r.acqCost), u('대출 수수료', M.loanFee), u('대출금', r.loan), u('보증금(자금조달 방식)', M.depFin)]);
    if (M.equity <= 0) out.warn.push({ lv: 'high', msg: '자기자본이 0 이하입니다(대출+보증금이 총투자 이상). 자기자본 기준 수익률을 계산할 수 없습니다.' });
    const E = M.equity > 0 ? M.equity : 0;
    m.salePrice = metricV('salePrice', M.salePrice, r.exitMode === 'cap' ? [u(`${r.hold + 1}년차 NOI`, M.noiExit), u('Exit Cap Rate', r.exitCap, 'pct')] : [u('직접 입력 매각가격', r.exitPrice)]);
    m.netSale = metricV('netSale', M.netSale, [u('매각가격', M.salePrice), u('매각비용률', r.saleCostRate, 'pct')]);
    const sumBt = sum(M.hy.map((x) => x.btcf));
    m.roi = metric('roi', [u('보유기간 BTCF 합계', sumBt), u('매각 시 자기자본 회수액', M.exitEq), u('자기자본', E)], (a, b, e) => div(a + b - e, e, '자기자본') * 100);
    m.roe = metric('roe', [u('1년차 NOI', y1.noi), u('1년차 이자비용', M.years[0].int), u('자기자본', E)], (n, i, e) => div(n - i, e, '자기자본') * 100);
    m.coc = metric('coc', [u('1년차 BTCF', y1.btcf), u('자기자본', E)], (a, e) => div(a, e, '자기자본') * 100);
    m.cocAvg = metric('cocAvg', [u('평균 BTCF', sumBt / r.hold), u('자기자본', E)], (a, e) => div(a, e, '자기자본') * 100);
    m.dscr1 = metric('dscr1', [u('1년차 NOI', y1.noi), u('1년차 원리금', y1.ds)], (a, b) => (b === 0 ? (() => { throw new CalcError('대출이 없어 DSCR을 계산할 수 없습니다'); })() : a / b), { unit: 'x' });
    const d = r.discount / 100;
    m.npvU = metricV('npvU', npv(d, M.cfU), [u('할인율', r.discount, 'pct'), u('보유기간', r.hold, 'yr')], { steps: M.cfU.map((c, t) => `t${t}: ${Math.round(c).toLocaleString()}`).join('\n') });
    m.npvL = E > 0 ? metricV('npvL', npv(d, M.cfL), [u('할인율', r.discount, 'pct')], { steps: M.cfL.map((c, t) => `t${t}: ${Math.round(c).toLocaleString()}`).join('\n') }) : metric('npvL', [u('자기자본(>0 필요)', null)], (x) => x);
    const iu = irr(M.cfU), il = E > 0 ? irr(M.cfL) : { v: null, reason: '자기자본이 0 이하' };
    m.irrU = metricV('irrU', isNum(iu.v) ? iu.v * 100 : null, [u('t0 총투자', M.cfU[0]), u('매각 순수입', M.netSale)], { err: iu.v === null ? iu.reason : null, note: iu.multiple ? iu.reason : '', steps: M.cfU.map((c, t) => `t${t}: ${Math.round(c).toLocaleString()}`).join('\n') });
    m.irrL = metricV('irrL', isNum(il.v) ? il.v * 100 : null, [u('t0 자기자본', -E), u('매각 시 자기자본 회수', M.exitEq)], { err: il.v === null ? il.reason : null, note: il.multiple ? il.reason : '', steps: M.cfL.map((c, t) => `t${t}: ${Math.round(c).toLocaleString()}`).join('\n') });
    const posL = sum(M.cfL.slice(1));
    m.em = metric('em', [u('회수 합계(BTCF+매각)', posL), u('자기자본', E)], (a, e) => div(a, e, '자기자본'));
    const pb = E > 0 ? payback(M.cfL) : null;
    m.payback = metricV('payback', pb, [u('자기자본 현금흐름', null, 'won', 1)], { err: pb === null ? '보유기간 내 투자금을 회수하지 못합니다' : null });
    if (isNum(m.dscr1.v) && m.dscr1.v < 1) out.warn.push({ lv: 'high', msg: `1년차 DSCR ${m.dscr1.v.toFixed(2)}x — NOI로 원리금을 감당하지 못합니다.` });
    else if (isNum(m.dscr1.v) && m.dscr1.v < 1.2) out.warn.push({ lv: 'mid', msg: `1년차 DSCR ${m.dscr1.v.toFixed(2)}x — 통상 요구 수준(1.2x 내외)보다 낮습니다.` });
    if (isNum(m.npvL.v) && m.npvL.v < 0) out.warn.push({ lv: 'mid', msg: '자기자본 NPV가 음수 — 할인율보다 낮은 수익률입니다.' });
    if (r.exitMode === 'cap' && isNum(m.capIn.v) && r.exitCap < m.capIn.v - 1e-9) out.warn.push({ lv: 'mid', msg: `Exit Cap(${r.exitCap}%)이 매입 Cap(${m.capIn.v.toFixed(2)}%)보다 낮습니다 — 매각 시 Cap 압축 가정은 보수적이지 않습니다.` });
    if (iu.multiple || il.multiple) out.warn.push({ lv: 'mid', msg: 'IRR이 복수로 존재할 수 있습니다. NPV와 함께 판단하세요.' });
    return out;
  }

  /** 매각 시점별 기대수익률 */
  function exitTiming(p) {
    const base = invCalc(p);
    if (!base.ok) return null;
    const H = base.r.hold, rows = [];
    for (let k = 1; k <= Math.max(H, 1) + 5 && k <= 30; k++) {
      const c = invCalc(p, { hold: k });
      if (!c.ok) continue;
      rows.push({ year: k, irrL: c.m.irrL.v, irrU: c.m.irrU.v, em: c.m.em.v, salePrice: c.model.salePrice, npvL: c.m.npvL.v });
    }
    return rows;
  }

  /** 보유 vs 즉시 매각 */
  function holdVsSell(p, currentValue) {
    const c = invCalc(p);
    if (!c.ok || !isNum(currentValue)) return null;
    const r = c.r, M = c.model;
    const sellNow = currentValue * (1 - r.saleCostRate / 100) - r.loan - M.depFin;
    const cf = [0].concat(M.hy.map((x) => x.btcf)); cf[r.hold] += M.exitEq;
    const pvHold = npv(r.discount / 100, cf);
    return { sellNow, pvHold, diff: pvHold - sellNow, better: pvHold >= sellNow ? '보유' : '매각' };
  }

  /* ==================================================================
   * 4. 금융·PF
   * ================================================================== */
  const AMORT_LABEL = { bullet: '만기일시상환', annuity: '원리금균등상환', equal: '원금균등상환' };
  function finCalc(p) {
    const F = p.fin || {};
    const out = { m: {}, warn: [], tr: [], months: [] };
    const m = out.m;
    const H = N(F.horizon);
    const value = N(F.value), cost = N(F.totalCost), noi = N(F.noi);
    const tr = (F.tranches || []).filter((t) => isNum(N(t.amount)));
    const debtTr = tr.filter((t) => t.kind !== '자기자본');
    const debt = sum(debtTr.map((t) => N(t.amount)));
    const eqTr = sum(tr.filter((t) => t.kind === '자기자본').map((t) => N(t.amount)));
    out.debt = debt; out.equity = eqTr;
    m.ltv = metric('ltv', [u('총 대출금', debtTr.length ? debt : null), u('자산가치', value)], (a, b) => div(a, b, '자산가치') * 100);
    m.ltc = metric('ltc', [u('총 대출금', debtTr.length ? debt : null), u('총 사업비', cost)], (a, b) => div(a, b, '총 사업비') * 100);
    m.dy = metric('dy', [u('연 NOI', noi), u('총 대출금', debtTr.length ? debt : null)], (a, b) => div(a, b, '총 대출금') * 100);
    m.reqEquity = metric('reqEquity', [u('총 사업비', cost), u('총 대출금', debt)], (a, b) => a - b);
    if (!isNum(H) || H <= 0) { out.missingAll = ['분석기간(개월)']; }
    let int12 = 0, ds12 = 0, totalInt = 0;
    const HM = isNum(H) && H > 0 ? Math.round(H) : 0;
    const monthly = [];
    for (let i = 0; i <= HM; i++) monthly.push({ m: i, int: 0, prin: 0, balloon: 0, bal: 0, fee: 0, by: {} });
    debtTr.forEach((t, idx) => {
      const P = N(t.amount), rate = N(t.rate), start = Math.max(0, Math.round(Z(t.start))), term = N(t.term), fee = Z(t.fee);
      const info = { idx, kind: t.kind, lender: t.lender || '-', P, rate, start, term, amort: t.amort || 'bullet', fee, missing: [] };
      if (!isNum(rate)) info.missing.push('금리');
      if (!isNum(term) || term <= 0) info.missing.push('만기(개월)');
      out.tr.push(info);
      if (info.missing.length || !HM) return;
      const amortM = isNum(N(t.amortMonths)) && N(t.amortMonths) > 0 ? N(t.amortMonths) : term;
      const rows = amortSchedule(P, rate, info.amort, amortM, Math.max(0, Math.min(term, HM - start)), term);
      info.rows = rows;
      info.totalInt = sum(rows.map((x) => x.int));
      info.feeAmt = (P * fee) / 100;
      info.maturity = start + term;
      info.balloonAtMat = rows.length && rows.length === term ? rows[rows.length - 1].balloon : null;
      info.balAtHorizon = rows.length ? rows[rows.length - 1].close : P;
      if (start <= HM) { monthly[start].fee += info.feeAmt; }
      rows.forEach((x) => {
        const mi = start + x.m;
        if (mi > HM) return;
        monthly[mi].int += x.int; monthly[mi].prin += x.prin; monthly[mi].balloon += x.balloon;
      });
      for (let mi = start; mi <= HM; mi++) {
        const k = mi - start;
        monthly[mi].by[idx] = k === 0 ? P : k <= rows.length ? rows[k - 1].close : 0;
      }
      // 첫 12개월(실행 후) 정기 원리금
      const first = rows.slice(0, 12);
      int12 += sum(first.map((x) => x.int));
      ds12 += sum(first.map((x) => x.int + x.prin));
      totalInt += info.totalInt;
      if (info.maturity < HM) out.warn.push({ lv: 'high', msg: `${info.kind}(${info.lender}) 만기 ${info.maturity}개월차가 분석기간(${HM}개월) 이전 — 잔액 ${Math.round((info.balloonAtMat || 0) / 1e6).toLocaleString()}백만원 차환(리파이낸싱) 위험` });
    });
    monthly.forEach((x) => (x.bal = sum(Object.values(x.by))));
    out.months = monthly;
    out.int12 = int12; out.ds12 = ds12;
    const okTr = out.tr.length && out.tr.every((t) => !t.missing.length) && HM;
    m.dscr = metric('dscr', [u('연 NOI', noi), u('첫 12개월 원리금', okTr ? ds12 : null)], (a, b) => div(a, b, '원리금상환액'));
    m.icr = metric('icr', [u('연 NOI', noi), u('첫 12개월 이자', okTr ? int12 : null)], (a, b) => div(a, b, '이자비용'));
    m.totalInt = metric('totalInt', [u('분석기간 이자 합계', okTr ? totalInt : null), u('분석기간(개월)', HM || null, 'mo')], (a) => a);
    m.totalFee = metric('totalInt', [u('수수료 합계', okTr ? sum(out.tr.map((t) => t.feeAmt || 0)) : null)], (a) => a, { ko: '총 금융 수수료', en: 'Total Financing Fees', f: 'Σ 약정금액 × 수수료율' });
    // 최대 대출 가능금액
    const cov = F.cov || {};
    const ltvMax = N(cov.ltvMax), dscrMin = N(cov.dscrMin), icrMin = N(cov.icrMin), dyMin = N(cov.dyMin);
    const wRate = debt > 0 ? sum(debtTr.map((t) => N(t.amount) * Z(t.rate))) / debt : N(F.refRate);
    const senior = debtTr.slice().sort((a, b) => N(b.amount) - N(a.amount))[0];
    const refAmort = senior ? senior.amort || 'bullet' : 'bullet';
    const refTerm = senior ? N(senior.amortMonths) || N(senior.term) || 60 : 60;
    let k = null;
    if (isNum(wRate)) {
      const i = wRate / 1200;
      if (refAmort === 'annuity') k = (i === 0 ? 1 / refTerm : i / (1 - Math.pow(1 + i, -refTerm))) * 12;
      else if (refAmort === 'equal') k = 12 / refTerm + i * 12; // 첫해 근사
      else k = i * 12;
    }
    const caps = [];
    if (isNum(ltvMax) && isNum(value)) caps.push(['LTV 한도', (value * ltvMax) / 100]);
    if (isNum(dscrMin) && isNum(noi) && isNum(k) && k > 0 && dscrMin > 0) caps.push(['DSCR 한도', noi / dscrMin / k]);
    if (isNum(icrMin) && isNum(noi) && isNum(wRate) && wRate > 0 && icrMin > 0) caps.push(['ICR 한도', noi / icrMin / (wRate / 100)]);
    if (isNum(dyMin) && isNum(noi) && dyMin > 0) caps.push(['Debt Yield 한도', noi / (dyMin / 100)]);
    out.caps = caps; out.refRate = wRate; out.refAmort = refAmort; out.k = k;
    m.maxLoan = caps.length ? metricV('maxLoan', Math.min(...caps.map((c) => c[1])), caps.map((c) => u(c[0], c[1])).concat([u('기준 금리(가중평균)', wRate, 'pct'), u('연 상환상수(' + AMORT_LABEL[refAmort] + ')', k, 'x')]), { note: '가장 작은 한도가 적용됩니다: ' + caps.slice().sort((a, b) => a[1] - b[1])[0][0] }) : metric('maxLoan', [u('대출 한도 조건(LTV/DSCR/ICR/DY 중 1개 이상)', null)], (x) => x);
    // 약정 충족
    out.cov = [];
    const chk = (name, val, lim, dir, unit) => { if (isNum(lim)) out.cov.push({ name, val, lim, unit, ok: isNum(val) ? (dir === 'max' ? val <= lim : val >= lim) : null }); };
    chk('LTV ≤', m.ltv.v, ltvMax, 'max', '%');
    chk('DSCR ≥', m.dscr.v, dscrMin, 'min', 'x');
    chk('ICR ≥', m.icr.v, icrMin, 'min', 'x');
    chk('Debt Yield ≥', m.dy.v, dyMin, 'min', '%');
    out.cov.filter((c) => c.ok === false).forEach((c) => out.warn.push({ lv: 'high', msg: `금융약정 미충족: ${c.name} ${c.lim}${c.unit} (현재 ${c.val.toFixed(2)}${c.unit})` }));
    // 금융기관 조건 비교
    out.offers = (F.offers || []).map((o) => {
      const P = N(o.amount), rate = N(o.rate), fee = Z(o.fee), term = N(o.term), amort = o.amort || 'bullet';
      const res = { lender: o.lender || '-', P, rate, fee, term, amort, ok: false };
      if (!isNum(P) || !isNum(rate) || !isNum(term) || term <= 0 || P <= 0) { res.err = '금액·금리·만기 필요'; return res; }
      const rows = amortSchedule(P, rate, amort, N(o.amortMonths) || term, term, term);
      const cfs = [P * (1 - fee / 100)].concat(rows.map((x) => -x.pay));
      const ir = irr(cfs);
      res.totalInt = sum(rows.map((x) => x.int));
      res.firstPay = rows[0] ? rows[0].pay : 0;
      res.allIn = isNum(ir.v) ? (Math.pow(1 + ir.v, 12) - 1) * 100 : null;
      res.totalCost = res.totalInt + (P * fee) / 100;
      res.ok = true;
      return res;
    });
    const okOff = out.offers.filter((o) => o.ok && isNum(o.allIn));
    if (okOff.length) { const best = okOff.slice().sort((a, b) => a.allIn - b.allIn)[0]; best.best = true; }
    return out;
  }

  /* ==================================================================
   * 5. PM (Rent Roll)
   * ================================================================== */
  const DAY = 86400000;
  function pd(s) { if (!s) return null; const d = new Date(String(s).slice(0, 10) + 'T00:00:00'); return isNaN(d) ? null : d; }
  function pmCalc(p, today) {
    const P = p.pm || {};
    const asOf = pd(P.asOf) || pd(today) || new Date();
    const ts = (P.tenants || []).map((t, i) => {
      const s = pd(t.start), e = pd(t.end);
      const area = N(t.area), rent = N(t.rent);
      const vacant = t.status === '공실' || !t.name;
      const remYears = !vacant && e ? Math.max(0, (e - asOf) / DAY / 365) : null;
      const termM = s && e ? Math.max(0, (e - s) / DAY / 30.4375) : null;
      const daysToExp = !vacant && e ? Math.round((e - asOf) / DAY) : null;
      const vacDays = vacant && pd(t.vacantSince) ? Math.max(0, Math.round((asOf - pd(t.vacantSince)) / DAY)) : null;
      const effRent = !vacant && isNum(rent) && isNum(termM) && termM > 0 ? (rent * Math.max(0, termM - Z(t.rentFree))) / termM : null;
      const active = !vacant && (!s || s <= asOf) && (!e || e >= asOf);
      return Object.assign({}, t, { i, area, rent, vacant, remYears, termM, daysToExp, vacDays, effRent, active, deposit: N(t.deposit), mgmt: N(t.mgmt), arrears: Z(t.arrears) });
    });
    const out = { asOf, ts, m: {}, warn: [] };
    const totalArea = sum(ts.map((t) => t.area));
    const leased = ts.filter((t) => !t.vacant);
    const leasedArea = sum(leased.map((t) => t.area));
    const m = out.m;
    m.occ = metric('occ', [u('임대면적', ts.length ? leasedArea : null, 'm2'), u('전체 임대 가능 면적', ts.length ? totalArea : null, 'm2')], (a, b) => div(a, b, '전체 면적') * 100);
    const act = ts.filter((t) => t.active && isNum(t.remYears));
    const rentW = sum(act.map((t) => t.rent || 0)), areaW = sum(act.map((t) => t.area || 0));
    m.wale = metric('wale', [u('임대 중 계약 수', act.length || null, 'num'), u('월 임대료 합계', rentW || null)], () => div(sum(act.map((t) => t.remYears * (t.rent || 0))), rentW, '월 임대료 합계'), { note: '기준일 ' + asOf.toISOString().slice(0, 10) });
    m.waleArea = metric('waleArea', [u('임대면적 합계', areaW || null, 'm2')], () => div(sum(act.map((t) => t.remYears * (t.area || 0))), areaW, '임대면적 합계'));
    out.rentM = sum(leased.map((t) => t.rent)); out.mgmtM = sum(leased.map((t) => t.mgmt)); out.depositT = sum(leased.map((t) => t.deposit));
    out.arrears = sum(ts.map((t) => t.arrears)); out.totalArea = totalArea; out.leasedArea = leasedArea;
    out.effRentM = sum(leased.map((t) => (isNum(t.effRent) ? t.effRent : t.rent || 0)));
    m.rentM = metricV('rentM', out.rentM, [u('임대 중 호실 월 임대료 합', out.rentM)], { ko: '월 임대료 합계', en: 'Monthly Base Rent', f: 'Σ 임대 중 호실 월 임대료', unit: 'won', basis: '월간' });
    m.rentA = metricV('rentA', out.rentM * 12, [u('월 임대료 합계', out.rentM)], { ko: '연 환산 임대료', en: 'Annualized Base Rent', f: '월 임대료 합계 × 12', unit: 'won', basis: '연간' });
    m.arrears = metricV('arrears', out.arrears, [u('미수금 합계', out.arrears)], { ko: '임대료 연체·미수금', en: 'Arrears', f: 'Σ 호실별 미수금', unit: 'won' });
    m.depositT = metricV('depositT', out.depositT, [], { ko: '임대보증금 합계', en: 'Security Deposits', f: 'Σ 임대 중 호실 보증금', unit: 'won' });
    // 층별
    const fl = {};
    ts.forEach((t) => {
      const k = t.floor || '-';
      fl[k] = fl[k] || { floor: k, area: 0, leased: 0, rent: 0, units: 0, vacUnits: 0 };
      fl[k].area += t.area || 0; fl[k].units++;
      if (t.vacant) fl[k].vacUnits++; else { fl[k].leased += t.area || 0; fl[k].rent += t.rent || 0; }
    });
    out.floors = Object.values(fl).sort((a, b) => floorKey(b.floor) - floorKey(a.floor));
    // 만기 알림 & 분포
    out.alerts = leased.filter((t) => isNum(t.daysToExp) && t.daysToExp <= 365).sort((a, b) => a.daysToExp - b.daysToExp);
    const dist = {};
    leased.forEach((t) => { const e = pd(t.end); if (!e) return; const y = e.getFullYear(); dist[y] = dist[y] || { year: y, area: 0, rent: 0, n: 0 }; dist[y].area += t.area || 0; dist[y].rent += t.rent || 0; dist[y].n++; });
    out.dist = Object.values(dist).sort((a, b) => a.year - b.year);
    // 업종 구성
    const ind = {};
    leased.forEach((t) => { const k = t.industry || '미분류'; ind[k] = ind[k] || { k, area: 0, rent: 0 }; ind[k].area += t.area || 0; ind[k].rent += t.rent || 0; });
    out.industry = Object.values(ind).sort((a, b) => b.rent - a.rent);
    // 월별 실적
    out.monthly = (P.monthly || []).map((x) => { const inc = Z(x.rentIncome) + Z(x.mgmtIncome) + Z(x.otherIncome); return Object.assign({}, x, { inc, noi: inc - Z(x.opex) }); });
    out.maint = (P.maintenance || []).filter((x) => isNum(N(x.amount)));
    out.maintTotal = sum(out.maint.map((x) => N(x.amount)));
    out.maintConf = sum(out.maint.filter((x) => x.status !== '예상').map((x) => N(x.amount)));
    // 예산 대비 실적 (연간 예산 vs 월별 실적 합계)
    const actInc = sum(out.monthly.map((x) => x.inc)), actOpex = sum(out.monthly.map((x) => Z(x.opex)));
    out.budget = (P.budget || []).map((b) => {
      const bud = N(b.budget);
      const act = isNum(N(b.actual)) ? N(b.actual) : b.kind === '수입' ? null : null;
      return Object.assign({}, b, { bud, act, varAmt: isNum(bud) && isNum(act) ? act - bud : null, varPct: isNum(bud) && isNum(act) && bud !== 0 ? ((act - bud) / Math.abs(bud)) * 100 : null });
    });
    out.actInc = actInc; out.actOpex = actOpex;
    // 경고
    const exp6 = sum(leased.filter((t) => isNum(t.daysToExp) && t.daysToExp >= 0 && t.daysToExp <= 183).map((t) => t.rent || 0));
    if (out.rentM > 0 && exp6 / out.rentM > 0.2) out.warn.push({ lv: 'mid', msg: `6개월 내 만기 계약 임대료 비중 ${((exp6 / out.rentM) * 100).toFixed(1)}% — 재계약·리싱 계획 필요` });
    const expired = leased.filter((t) => isNum(t.daysToExp) && t.daysToExp < 0);
    if (expired.length) out.warn.push({ lv: 'mid', msg: `계약 만료일이 지난 임대 중 호실 ${expired.length}건 — 묵시적 갱신 또는 계약 갱신 여부 확인` });
    if (out.arrears > 0) out.warn.push({ lv: 'mid', msg: `미수금 ${Math.round(out.arrears).toLocaleString()}원 — 연체 관리 필요` });
    if (isNum(m.occ.v) && m.occ.v < 90) out.warn.push({ lv: 'mid', msg: `임대율 ${m.occ.v.toFixed(1)}% (90% 미만)` });
    ts.forEach((t) => { if (t.start && t.end && pd(t.start) && pd(t.end) && pd(t.end) < pd(t.start)) out.warn.push({ lv: 'high', msg: `${t.floor || ''} ${t.unit || ''} ${t.name || ''}: 계약 만료일이 시작일보다 빠릅니다` }); });
    return out;
  }
  function floorKey(f) { const s = String(f).toUpperCase(); const n = parseFloat(s.replace(/[^0-9.]/g, '')); if (!isFinite(n)) return -999; return s.startsWith('B') || s.includes('지하') ? -n : n; }

  /* ==================================================================
   * 6. AM
   * ================================================================== */
  function amCalc(p, pm) {
    const A = p.am || {};
    const out = { m: {}, warn: [], assets: [] };
    out.assets = (A.assets || []).map((a) => {
      const price = N(a.price), noiA = N(a.noiAcq), noiC = N(a.noiCur), mcap = N(a.marketCap), appr = N(a.appraisal), area = N(a.area), la = N(a.leasedArea), bud = N(a.budgetNoi);
      const r = { name: a.name || '-', price, noiA, noiC, mcap, appr, area, la, bud };
      r.acqCap = metric('acqCap', [u('매입 시 NOI', noiA), u('매입가격', price)], (n, pr) => div(n, pr, '매입가격') * 100);
      r.value = metric('amValue', [u('현재 NOI', noiC), u('시장 Cap Rate', mcap, 'pct')], (n, c) => div(n, c / 100, '시장 Cap Rate'));
      r.curCap = metric('curCap', [u('현재 NOI', noiC), u('현재 평가액(미입력 시 추정가치)', isNum(appr) ? appr : r.value.v)], (n, v) => div(n, v, '현재 평가액') * 100);
      r.occ = metric('occ', [u('임대면적', la, 'm2'), u('임대 가능 면적', area, 'm2')], (x, y) => div(x, y, '임대 가능 면적') * 100);
      r.gain = isNum(r.value.v) && isNum(price) ? r.value.v - price : null;
      r.noiVar = isNum(noiC) && isNum(bud) ? noiC - bud : null;
      return r;
    });
    const noiT = sum(out.assets.map((a) => a.noiC)), valT = sum(out.assets.map((a) => (isNum(a.appr) ? a.appr : a.value.v)));
    out.noiT = noiT; out.valT = valT;
    out.m.portNoi = metricV('portNoi', out.assets.length ? noiT : null, out.assets.map((a) => u(a.name, a.noiC)));
    out.m.portCap = metric('curCap', [u('Σ 현재 NOI', out.assets.length ? noiT : null), u('Σ 현재가치', out.assets.length ? valT : null)], (n, v) => div(n, v, '자산가치 합계') * 100, { ko: '포트폴리오 Cap Rate', en: 'Portfolio Cap Rate' });
    // NOI·Cap 변동 시 가치 변화
    const capBase = out.m.portCap.v;
    if (isNum(capBase) && noiT > 0) {
      const nd = [-10, -5, 0, 5, 10], cd = [-50, -25, 0, 25, 50];
      out.grid = { nd, cd, vals: nd.map((n) => cd.map((c) => { const cap = capBase + c / 100; return cap > 0 ? (noiT * (1 + n / 100)) / (cap / 100) : null; })), base: valT };
    }
    const noiDelta = N(A.noiDelta), capDelta = N(A.capDelta);
    out.m.valChange = metric('amValue', [u('현재 NOI 합계', out.assets.length ? noiT : null), u('NOI 변동률', noiDelta, 'pct'), u('현재 Cap Rate', capBase, 'pct'), u('Cap Rate 변동(bp)', capDelta, 'bp')], (n, d, c, cb) => {
      const nc = c + cb / 100;
      if (nc <= 0) throw new CalcError('변동 후 Cap Rate가 0% 이하입니다');
      return (n * (1 + d / 100)) / (nc / 100);
    }, { ko: '변동 후 자산가치', en: 'Value after NOI/Cap Change', f: '현재 NOI × (1+NOI 변동률) ÷ (현재 Cap + 변동bp/100)' });
    out.m.valDiff = metric('amValue', [u('변동 후 가치', out.m.valChange.v), u('현재 가치', out.assets.length ? valT : null)], (a, b) => a - b, { ko: '자산가치 증감', en: 'Value Change', f: '변동 후 가치 − 현재 가치' });
    // 임대료 인상·운영비 절감
    const rentInc = isNum(N(A.rentIncome)) ? N(A.rentIncome) : pm && pm.rentM ? pm.rentM * 12 : null;
    const rentSrc = isNum(N(A.rentIncome)) ? '입력' : 'PM Rent Roll 연 환산';
    out.m.rentUpNoi = metric('noi', [u('연 임대수입(' + rentSrc + ')', rentInc), u('임대료 인상률', N(A.rentUp), 'pct')], (r, x) => (r * x) / 100, { ko: '임대료 인상에 따른 NOI 증가', en: 'NOI Uplift from Rent Increase', f: '연 임대수입 × 인상률' });
    out.m.rentUpVal = metric('amValue', [u('NOI 증가분', out.m.rentUpNoi.v), u('Cap Rate', capBase, 'pct')], (n, c) => div(n, c / 100, 'Cap Rate'), { ko: '임대료 인상 가치 증가', en: 'Value Creation (Rent)', f: 'NOI 증가분 ÷ Cap Rate' });
    out.m.opexVal = metric('amValue', [u('연 운영비 절감액', N(A.opexCut)), u('Cap Rate', capBase, 'pct')], (n, c) => div(n, c / 100, 'Cap Rate'), { ko: '운영비 절감 가치 증가', en: 'Value Creation (OPEX)', f: '연 운영비 절감액 ÷ Cap Rate' });
    // 리모델링
    const R = A.reno || {};
    const cost = N(R.cost), base = N(R.baseRent), up = N(R.uplift), dt = Z(R.downtime), oc = Z(R.opexChange), rcap = isNum(N(R.cap)) ? N(R.cap) : capBase;
    out.m.renoNoi = metric('noi', [u('대상 면적 연 임대수입', base), u('임대료 상승률', up, 'pct'), u('운영비 증감(연)', oc, 'won', 1)], (b, x, o) => (b * x) / 100 - o, { ko: '리모델링 증가 NOI', en: 'Incremental NOI', f: '대상 연 임대수입 × 상승률 − 운영비 증가' });
    out.m.renoLost = metric('noi', [u('대상 면적 연 임대수입', base), u('공사기간 임대 중단(개월)', dt, 'mo', 1)], (b, d) => (b * d) / 12, { ko: '공사기간 임대손실', en: 'Downtime Rent Loss', f: '연 임대수입 × 중단개월 ÷ 12' });
    out.m.yoc = metric('yoc', [u('증가 NOI', out.m.renoNoi.v), u('리모델링 투자비', cost)], (n, c) => div(n, c, '투자비') * 100);
    out.m.renoVal = metric('amValue', [u('증가 NOI', out.m.renoNoi.v), u('적용 Cap Rate', rcap, 'pct'), u('투자비', cost), u('임대손실', out.m.renoLost.v)], (n, c, k, l) => div(n, c / 100, 'Cap Rate') - k - l, { ko: '리모델링 순가치 창출', en: 'Net Value Creation', f: '증가 NOI ÷ Cap Rate − 투자비 − 공사기간 임대손실' });
    out.m.renoPb = metric('payback', [u('투자비+임대손실', isNum(cost) && isNum(out.m.renoLost.v) ? cost + out.m.renoLost.v : null), u('증가 NOI', out.m.renoNoi.v)], (a, n) => (n <= 0 ? (() => { throw new CalcError('증가 NOI가 0 이하라 회수 불가'); })() : a / n), { ko: '리모델링 회수기간', f: '(투자비 + 임대손실) ÷ 증가 NOI' });
    out.capex = (A.capexPlan || []).filter((x) => isNum(N(x.amount)));
    out.budget = (A.budget || []).map((b) => { const bud = N(b.budget), act = N(b.actual); return Object.assign({}, b, { bud, act, varAmt: isNum(bud) && isNum(act) ? act - bud : null, varPct: isNum(bud) && isNum(act) && bud ? ((act - bud) / Math.abs(bud)) * 100 : null }); });
    return out;
  }

  /* ==================================================================
   * 7. 리츠·펀드
   * ================================================================== */
  function reitCalc(p) {
    const R = p.reit || {};
    const g = (k) => N(R[k]);
    const out = { m: {}, warn: [] };
    const m = out.m;
    const ta = g('totalAssets'), tl = g('totalLiab'), pv = g('propValue'), pb = g('propBook');
    const navDeps = [u('총자산(장부)', ta), u('총부채', tl)];
    if (isNum(pb)) navDeps.push(u('부동산 장부가액', pb), u('부동산 시가(보유 부동산 가치)', pv));
    m.nav = metric('nav', navDeps, (a, l, b, v) => (isNum(b) ? a - b + v - l : a - l), { note: isNum(pb) ? '시가 조정 NAV' : '장부가 기준 NAV (부동산 장부가액 입력 시 시가 조정)' });
    m.navPs = metric('navPs', [u('NAV', m.nav.v), u('발행주식수', g('shares'), 'num')], (n, s) => div(n, s, '발행주식수'));
    m.pnav = metric('pnav', [u('주가', g('price'), 'wonps'), u('주당 NAV', m.navPs.v, 'wonps')], (a, b) => (b <= 0 ? (() => { throw new CalcError('주당 NAV가 0 이하'); })() : a / b));
    const adj = (list) => (list || []).filter((x) => x.on !== false && isNum(N(x.amount))).map((x) => ({ label: x.label || '조정', v: (x.sign === '-' ? -1 : 1) * N(x.amount) }));
    const fa = adj(R.ffoAdj), aa = adj(R.affoAdj);
    const gain = g('gainOnSale');
    m.ffo = metric('ffo', [u('당기순이익', g('netIncome')), u('(+) 감가상각비', g('depreciation')), u('(−) 자산매각이익(손실은 음수 입력)', gain, 'won', 1)].concat(fa.map((x) => u('(±) ' + x.label, x.v))), (ni, dep, gn, ...rest) => ni + dep - Z(gn) + sum(rest), { note: R.ffoBasis || '' });
    m.affo = metric('affo', [u('FFO', m.ffo.v), u('(−) 반복적 자본적 지출', g('recurringCapex'))].concat(aa.map((x) => u('(±) ' + x.label, x.v))), (f, c, ...rest) => f - c + sum(rest));
    m.divYield = metric('divYield', [u('배당금 총액', g('dividends')), u('발행주식수', g('shares'), 'num'), u('주가', g('price'), 'wonps')], (d, s, pr) => div(div(d, s, '발행주식수'), pr, '주가') * 100);
    m.payout = metric('payout', [u('배당금 총액', g('dividends')), u('당기순이익', g('netIncome'))], (d, n) => (n <= 0 ? (() => { throw new CalcError('당기순이익이 0 이하 — 배당성향 의미 없음'); })() : (d / n) * 100));
    m.payoutFfo = metric('payout', [u('배당금 총액', g('dividends')), u('FFO', m.ffo.v)], (d, f) => (f <= 0 ? (() => { throw new CalcError('FFO가 0 이하'); })() : (d / f) * 100), { ko: 'FFO 대비 배당성향', f: '배당금 ÷ FFO' });
    m.payoutAffo = metric('payout', [u('배당금 총액', g('dividends')), u('AFFO', m.affo.v)], (d, f) => (f <= 0 ? (() => { throw new CalcError('AFFO가 0 이하'); })() : (d / f) * 100), { ko: 'AFFO 대비 배당성향', f: '배당금 ÷ AFFO' });
    m.debtRatio = metric('debtRatio', [u('총부채', tl), u('순자산(NAV)', m.nav.v)], (l, n) => (n <= 0 ? (() => { throw new CalcError('순자산이 0 이하(자본잠식)'); })() : (l / n) * 100));
    m.lta = metric('ltv', [u('총부채', tl), u('총자산', ta)], (l, a) => div(l, a, '총자산') * 100, { ko: '부채/총자산', en: 'Debt to Total Assets', abbr: '', f: '총부채 ÷ 총자산' });
    m.ffoPs = metric('navPs', [u('FFO', m.ffo.v), u('발행주식수', g('shares'), 'num')], (f, s) => div(f, s, '발행주식수'), { ko: '주당 FFO', en: 'FFO per Share', abbr: 'FFOPS', f: 'FFO ÷ 발행주식수' });
    m.pffo = metric('pnav', [u('주가', g('price'), 'wonps'), u('주당 FFO', m.ffoPs.v, 'wonps')], (a, b) => (b <= 0 ? (() => { throw new CalcError('주당 FFO가 0 이하'); })() : a / b), { ko: 'P/FFO', en: 'Price to FFO', abbr: 'P/FFO', f: '주가 ÷ 주당 FFO' });
    m.feeRate = metric('payout', [u('운용보수', g('mgmtFee')), u('펀드 설정액', g('fundSize'))], (f, s) => div(f, s, '설정액') * 100, { ko: '운용보수율', en: 'Management Fee Rate', f: '운용보수 ÷ 펀드 설정액' });
    out.assets = (R.assets || []).filter((a) => isNum(N(a.value))).map((a) => ({ name: a.name || '-', value: N(a.value), noi: N(a.noi) }));
    const tv = sum(out.assets.map((a) => a.value)), tn = sum(out.assets.map((a) => a.noi));
    out.assets.forEach((a) => { a.weight = tv ? (a.value / tv) * 100 : null; a.yield = isNum(a.noi) && a.value ? (a.noi / a.value) * 100 : null; });
    m.portNoi = metricV('portNoi', out.assets.length ? tn : null, out.assets.map((a) => u(a.name, a.noi)));
    m.portYield = metric('portYield', [u('Σ NOI', out.assets.length ? tn : null), u('Σ 자산가치', out.assets.length ? tv : null)], (n, v) => div(n, v, '자산가치 합계') * 100);
    if (isNum(m.debtRatio.v) && m.debtRatio.v > 200) out.warn.push({ lv: 'mid', msg: `부채비율 ${m.debtRatio.v.toFixed(0)}% — 부동산투자회사법상 차입 한도(자기자본 2배, 주총 특별결의 시 10배) 확인` });
    if (isNum(m.pnav.v) && m.pnav.v < 0.7) out.warn.push({ lv: 'low', msg: `P/NAV ${m.pnav.v.toFixed(2)}x — 시장이 NAV 대비 큰 할인을 반영` });
    return out;
  }

  /** 유럽식(펀드 전체) 워터폴: 출자금 반환 → 우선수익 → GP Catch-up → 성과보수 분배 */
  function waterfall(fund) {
    const F = fund || {};
    const inv = (F.investors || []).filter((x) => isNum(N(x.commit)) && N(x.commit) > 0);
    const C = sum(inv.map((x) => N(x.commit)));
    const pref = Z(F.pref) / 100, carry = Z(F.carry) / 100, catchUp = !!F.catchUp;
    const dists = (F.dists || []).filter((x) => isNum(N(x.year)) && isNum(N(x.amount))).map((x) => ({ year: Math.round(N(x.year)), amount: N(x.amount) })).sort((a, b) => a.year - b.year);
    const out = { ok: false, rows: [], inv: [], warn: [] };
    if (!inv.length) { out.missing = ['투자자별 출자금']; return out; }
    if (!dists.length) { out.missing = ['연도별 분배가능 현금']; return out; }
    if (carry >= 1) { out.warn.push({ lv: 'high', msg: '성과보수율은 100% 미만이어야 합니다' }); return out; }
    let capOut = C, prefUnpaid = 0, prefPaidCum = 0, gpCatchCum = 0, lastYear = 0;
    let lpTot = 0, gpTot = 0;
    for (const d of dists) {
      const yrs = Math.max(0, d.year - lastYear);
      // 우선수익 발생(연복리, 미반환 출자금 + 미지급 우선수익 기준)
      const accr = (capOut + prefUnpaid) * (Math.pow(1 + pref, yrs) - 1);
      prefUnpaid += accr;
      lastYear = d.year;
      let D = d.amount;
      const row = { year: d.year, amount: d.amount, roc: 0, pref: 0, catchup: 0, lpSplit: 0, gpSplit: 0, prefAccr: accr };
      if (D < 0) { row.note = '음수 분배(추가 출자)는 워터폴에서 제외'; out.rows.push(row); continue; }
      let x = Math.min(D, capOut); row.roc = x; capOut -= x; D -= x;
      x = Math.min(D, prefUnpaid); row.pref = x; prefUnpaid -= x; prefPaidCum += x; D -= x;
      if (catchUp && carry > 0 && D > 0) {
        const target = (carry / (1 - carry)) * prefPaidCum;
        x = Math.min(D, Math.max(0, target - gpCatchCum)); row.catchup = x; gpCatchCum += x; D -= x;
      }
      row.lpSplit = D * (1 - carry); row.gpSplit = D * carry;
      row.lp = row.roc + row.pref + row.lpSplit; row.gp = row.catchup + row.gpSplit;
      lpTot += row.lp; gpTot += row.gp;
      out.rows.push(row);
    }
    const maxY = Math.max(...dists.map((d) => d.year));
    out.inv = inv.map((x) => {
      const share = N(x.commit) / C;
      const flows = Array(maxY + 1).fill(0); flows[0] = -N(x.commit);
      out.rows.forEach((r) => { flows[r.year] += (r.lp || 0) * share; });
      const ir = irr(flows);
      const dist = sum(flows.slice(1));
      return { name: x.name || '-', cls: x.cls || '', commit: N(x.commit), share: share * 100, dist, profit: dist - N(x.commit), multiple: dist / N(x.commit), irr: isNum(ir.v) ? ir.v * 100 : null };
    });
    const fundFlows = Array(maxY + 1).fill(0); fundFlows[0] = -C; dists.forEach((d) => (fundFlows[d.year] += d.amount));
    const fi = irr(fundFlows);
    out.fundIrr = isNum(fi.v) ? fi.v * 100 : null;
    out.C = C; out.lpTot = lpTot; out.gpTot = gpTot; out.total = sum(dists.map((d) => Math.max(0, d.amount)));
    out.capOut = capOut; out.prefUnpaid = prefUnpaid;
    if (capOut > 0) out.warn.push({ lv: 'mid', msg: `분배 종료 시점에 미반환 출자금 ${Math.round(capOut).toLocaleString()}원` });
    out.ok = true;
    return out;
  }

  /* ==================================================================
   * 8. 가치평가
   * ================================================================== */
  function valCalc(p) {
    const V = p.val || {};
    const out = { m: {}, warn: [], comps: [] };
    const m = out.m;
    m.vCap = metric('vCap', [u('NOI(연)', N(V.noi)), u('Cap Rate', N(V.cap), 'pct')], (n, c) => (c <= 0 ? (() => { throw new CalcError('Cap Rate는 0보다 커야 합니다'); })() : n / (c / 100)));
    const D = V.dcf || {};
    const noi1 = N(D.noi1), g = N(D.growth), H = N(D.hold), r = N(D.disc), ec = N(D.exitCap), sc = Z(D.saleCost), cx = Z(D.capex);
    m.vDcf = metric('vDcf', [u('1년차 NOI', noi1), u('NOI 상승률', g, 'pct'), u('보유기간', H, 'yr'), u('할인율', r, 'pct'), u('Exit Cap Rate', ec, 'pct'), u('매각비용률', sc, 'pct', 1), u('연 CAPEX', cx, 'won', 1)], (n1, gg, h, rr, e, s, c) => {
      if (h < 1 || h % 1) throw new CalcError('보유기간은 1 이상의 정수');
      if (e <= 0) throw new CalcError('Exit Cap Rate는 0보다 커야 합니다');
      if (rr <= -100) throw new CalcError('할인율 오류');
      let pv = 0; const rows = [];
      for (let t = 1; t <= h; t++) { const n = n1 * Math.pow(1 + gg / 100, t - 1); const cf = n - c; const df = Math.pow(1 + rr / 100, t); pv += cf / df; rows.push({ t, noi: n, cf, df, pv: cf / df }); }
      const tv = ((n1 * Math.pow(1 + gg / 100, h)) / (e / 100)) * (1 - s / 100);
      const pvT = tv / Math.pow(1 + rr / 100, h);
      out.dcfRows = rows; out.tv = tv; out.pvT = pvT; out.pvCF = pv;
      return pv + pvT;
    });
    if (isNum(m.vDcf.v)) m.vDcf.steps = (out.dcfRows || []).map((x) => `${x.t}년차 CF ${Math.round(x.cf).toLocaleString()} ÷ ${x.df.toFixed(4)} = ${Math.round(x.pv).toLocaleString()}`).join('\n') + `\n잔존가치(순매각가) ${Math.round(out.tv).toLocaleString()} → 현재가치 ${Math.round(out.pvT).toLocaleString()}`;
    // 거래사례
    out.comps = (V.comps || []).map((c) => {
      const price = N(c.price), gfa = N(c.gfa), land = N(c.landArea);
      const adj = (1 + Z(c.adjTime) / 100) * (1 + Z(c.adjLoc) / 100) * (1 + Z(c.adjInd) / 100);
      const ppy = isNum(price) && isNum(gfa) && gfa > 0 ? price / (gfa / PY) : null;
      const lpy = isNum(price) && isNum(land) && land > 0 ? price / (land / PY) : null;
      return Object.assign({}, c, { price, gfa, land, ppy, lpy, adj, appy: isNum(ppy) ? ppy * adj : null });
    });
    const valid = out.comps.filter((c) => isNum(c.appy));
    const vals = valid.map((c) => c.appy).sort((a, b) => a - b);
    out.compMean = vals.length ? sum(vals) / vals.length : null;
    out.compMedian = vals.length ? (vals.length % 2 ? vals[(vals.length - 1) / 2] : (vals[vals.length / 2 - 1] + vals[vals.length / 2]) / 2) : null;
    out.compMin = vals[0]; out.compMax = vals[vals.length - 1];
    const basis = V.compBasis === 'median' ? out.compMedian : out.compMean;
    m.vComp = metric('vComp', [u(`보정 ${V.compBasis === 'median' ? '중위' : '평균'} 평당가(연면적, 사례 ${vals.length}건)`, basis, 'wonpy'), u('대상 연면적', N(V.subjGfa), 'm2')], (a, g2) => a * (g2 / PY));
    if (vals.length && vals.length < 3) out.warn.push({ lv: 'low', msg: `거래사례가 ${vals.length}건으로 적습니다 (3건 이상 권장)` });
    const W = V.w || {};
    const parts = [['수익환원법', m.vCap.v, Z(W.cap)], ['DCF', m.vDcf.v, Z(W.dcf)], ['거래사례비교', m.vComp.v, Z(W.comp)]].filter((x) => isNum(x[1]) && x[2] > 0);
    const ws = sum(parts.map((x) => x[2]));
    m.vRecon = parts.length && ws > 0 ? metricV('vRecon', sum(parts.map((x) => x[1] * x[2])) / ws, parts.map((x) => u(`${x[0]} (가중치 ${x[2]})`, x[1]))) : metric('vRecon', [u('방식별 가치 및 가중치(1개 이상)', null)], (x) => x);
    const vs = [m.vCap.v, m.vDcf.v, m.vComp.v].filter(isNum);
    if (vs.length >= 2) { const mx = Math.max(...vs), mn = Math.min(...vs); if (mn > 0 && mx / mn > 1.3) out.warn.push({ lv: 'mid', msg: `방식 간 추정가치 차이가 ${(((mx / mn) - 1) * 100).toFixed(0)}% — 가정 재검토 필요` }); }
    if (isNum(m.vDcf.v) && isNum(noi1)) m.impliedCap = metric('capIn', [u('1년차 NOI', noi1), u('DCF 가치', m.vDcf.v)], (n, v) => div(n, v, 'DCF 가치') * 100, { ko: 'DCF 내재 Cap Rate', en: 'Implied Going-in Cap', f: '1년차 NOI ÷ DCF 가치' });
    return out;
  }

  /* ==================================================================
   * 9. 민감도 · 시나리오
   * ================================================================== */
  const SENS_VARS = {
    dev: [
      { k: 'landPrice', l: '토지 매입가격', kind: 'pct' },
      { k: 'constPerPy', l: '공사비(평당)', kind: 'pct' },
      { k: 'rate', l: '대출금리', kind: 'pp' },
      { k: 'salesPrice', l: '분양가격', kind: 'pct' },
      { k: 'salesRate', l: '분양률', kind: 'pp' },
      { k: 'period', l: '사업기간(공사 지연)', kind: 'mo' },
    ],
    inv: [
      { k: 'price', l: '매입가격', kind: 'pct' },
      { k: 'rent', l: '임대료', kind: 'pct' },
      { k: 'vacancy', l: '공실률', kind: 'pp' },
      { k: 'loanRate', l: '대출금리', kind: 'pp' },
      { k: 'salePrice', l: '매각가격', kind: 'pct' },
      { k: 'exitCap', l: 'Exit Cap Rate', kind: 'pp' },
      { k: 'discount', l: '할인율', kind: 'pp' },
      { k: 'opex', l: '운영비', kind: 'pct' },
    ],
  };
  const SENS_METRICS = {
    dev: [['profitPre', '세전 사업이익', 'won'], ['marginRev', '매출액 대비 이익률', 'pct'], ['marginCost', '사업비 대비 수익률', 'pct'], ['roeDev', 'ROE(세전)', 'pct'], ['eqIrrDev', '자기자본 IRR', 'pct']],
    inv: [['irrL', 'Levered IRR', 'pct'], ['irrU', 'Unlevered IRR', 'pct'], ['npvL', 'NPV(Levered)', 'won'], ['em', 'Equity Multiple', 'x'], ['coc', 'Cash on Cash(1년차)', 'pct'], ['dscr1', 'DSCR(1년차)', 'x']],
  };
  /** 변수 변경을 적용한 프로젝트 사본 반환. deltas: {varKey: 변화량} */
  function applyDeltas(p, model, deltas) {
    const q = clone(p);
    const d = q.dev = q.dev || {}, I = q.inv = q.inv || {};
    const lr = devResolve(p);
    for (const [k, x] of Object.entries(deltas || {})) {
      if (!x) continue;
      if (model === 'dev') {
        if (k === 'landPrice') { const base = lr.landPrice; if (isNum(base)) { d.landPrice = base * (1 + x / 100); if (isNum(N(d.acqCost))) d.acqCost = N(d.acqCost) * (1 + x / 100); } }
        if (k === 'constPerPy' && isNum(N(d.constPerPy))) d.constPerPy = N(d.constPerPy) * (1 + x / 100);
        if (k === 'rate') { if (isNum(N(d.bridgeRate))) d.bridgeRate = Math.max(0, N(d.bridgeRate) + x); if (isNum(N(d.pfRate))) d.pfRate = Math.max(0, N(d.pfRate) + x); }
        if (k === 'salesPrice') d.sales = (d.sales || []).map((s) => Object.assign({}, s, { price: isNum(N(s.price)) ? N(s.price) * (1 + x / 100) : s.price }));
        if (k === 'salesRate' && isNum(N(d.salesRate))) d.salesRate = Math.min(100, Math.max(0, N(d.salesRate) + x));
        if (k === 'period') { const xm = Math.round(x); if (isNum(N(d.constMonths))) d.constMonths = Math.max(1, N(d.constMonths) + xm); if (isNum(N(d.totalMonths))) d.totalMonths = Math.max(1, N(d.totalMonths) + xm); }
      } else {
        if (k === 'price' && isNum(N(I.price))) I.price = N(I.price) * (1 + x / 100);
        if (k === 'rent' && isNum(N(I.rent))) I.rent = N(I.rent) * (1 + x / 100);
        if (k === 'vacancy' && isNum(N(I.vacancy))) I.vacancy = Math.min(100, Math.max(0, N(I.vacancy) + x));
        if (k === 'loanRate' && isNum(N(I.loanRate))) I.loanRate = Math.max(0, N(I.loanRate) + x);
        if (k === 'salePrice') I.salePriceAdj = (isNum(N(I.salePriceAdj)) ? N(I.salePriceAdj) : 1) * (1 + x / 100);
        if (k === 'exitCap' && isNum(N(I.exitCap))) I.exitCap = Math.max(0.01, N(I.exitCap) + x);
        if (k === 'discount' && isNum(N(I.discount))) I.discount = N(I.discount) + x;
        if (k === 'opex' && isNum(N(I.opex))) I.opex = N(I.opex) * (1 + x / 100);
      }
    }
    return q;
  }
  function runModel(p, model) {
    const c = model === 'dev' ? devCalc(p) : invCalc(p);
    const o = { ok: c.ok };
    for (const [k] of SENS_METRICS[model]) o[k] = c.m[k] ? c.m[k].v : null;
    return o;
  }
  function sensOne(p, model, metricKey, varKey, steps) {
    return steps.map((x) => ({ x, y: runModel(applyDeltas(p, model, { [varKey]: x }), model)[metricKey] }));
  }
  function sensTwo(p, model, metricKey, xKey, xs, yKey, ys) {
    return ys.map((y) => xs.map((x) => runModel(applyDeltas(p, model, { [xKey]: x, [yKey]: y }), model)[metricKey]));
  }
  function tornado(p, model, metricKey, ranges) {
    const base = runModel(p, model)[metricKey];
    return SENS_VARS[model].map((v) => {
      const rg = N((ranges || {})[v.k]) || (v.kind === 'pct' ? 10 : v.kind === 'pp' ? 1 : 3);
      const lo = runModel(applyDeltas(p, model, { [v.k]: -rg }), model)[metricKey];
      const hi = runModel(applyDeltas(p, model, { [v.k]: rg }), model)[metricKey];
      return { k: v.k, l: v.l, kind: v.kind, rg, lo, hi, base, swing: isNum(lo) && isNum(hi) ? Math.abs(hi - lo) : 0 };
    }).sort((a, b) => b.swing - a.swing);
  }
  function scenarios(p, model, cases) {
    const res = {};
    for (const c of ['opt', 'base', 'pes']) res[c] = runModel(applyDeltas(p, model, (cases || {})[c] || {}), model);
    return res;
  }

  /* ==================================================================
   * 10. 역산 계산기
   * ================================================================== */
  function reverseCalc(p) {
    const R = p.rev || {};
    const out = [];
    const add = (key, label, en, unit, res, f, used) => out.push({ key, label, en, unit, v: res.x !== undefined ? res.x : res.v, reason: res.reason || '', err: res.err || null, f, used: used || [] });
    // 1. 목표 IRR 기준 최대 매입가격
    const tIrr = N(R.targetIrr), basis = R.irrBasis === 'unlevered' ? 'irrU' : 'irrL';
    const ic = invCalc(p);
    if (!isNum(tIrr)) add('maxPriceIrr', '목표 IRR 기준 최대 매입가격', 'Max Price @ Target IRR', 'won', { x: null, err: '목표 IRR 입력 필요' }, '');
    else if (!ic.ok) add('maxPriceIrr', '목표 IRR 기준 최대 매입가격', 'Max Price @ Target IRR', 'won', { x: null, err: '투자분석 필수 입력 누락: ' + (ic.r.missing || []).concat(ic.r.errors || []).join(', ') }, '');
    else {
      const base = ic.r.price;
      const acqRatio = base > 0 ? ic.r.acqCost / base : 0;
      const f = (P) => { const c = invCalc(p, { price: P, acqCost: P * acqRatio }); const v = c.ok ? c.m[basis].v : null; return isNum(v) ? v - tIrr : NaN; };
      // IRR은 가격에 대해 단조감소: 낮은 가격부터 탐색
      let lo = base * 0.05, hi = base * 5, res;
      const flo = f(lo), fhi = f(hi);
      if (!isNum(flo) || !isNum(fhi)) {
        // 레버리지 IRR이 정의되지 않는 구간이 있을 수 있음 → 격자 탐색
        let best = null;
        for (let k = 1; k <= 100; k++) { const P = base * k * 0.05; const v = f(P); if (isNum(v) && v >= 0) best = P; }
        res = best ? solve(f, best, Math.min(hi, best + base * 0.05)) : { x: null, reason: '탐색 범위(현재가의 5%~500%)에서 목표 IRR을 달성하는 가격이 없습니다' };
      } else res = solve(f, lo, hi);
      add('maxPriceIrr', `목표 ${basis === 'irrL' ? 'Levered' : 'Unlevered'} IRR ${tIrr}% 기준 최대 매입가격`, 'Max Purchase Price @ Target IRR', 'won', res, `${basis === 'irrL' ? 'Levered' : 'Unlevered'} IRR(매입가) = 목표 IRR 을 만족하는 매입가 (취득비 비율·대출조건 유지, 이분법)`, [['현재 매입가', base, 'won'], ['취득부대비용 비율', acqRatio * 100, 'pct'], ['대출 방식', ic.r.loanMode === 'ltv' ? 'LTV 비율 유지' : '대출금액 고정', 'text']]);
    }
    // 2. 목표 사업이익률 기준 최대 토지가격
    const tm = N(R.targetMargin);
    if (!isNum(tm)) add('maxLand', '목표 사업이익률 기준 최대 토지가격', 'Max Land Price @ Target Margin', 'won', { x: null, err: '목표 사업이익률 입력 필요' }, '');
    else {
      const dc = devCalc(Object.assign({}, p, { dev: Object.assign({}, p.dev, { targetMargin: tm }) }));
      if (!dc.ok) add('maxLand', '목표 사업이익률 기준 최대 토지가격', 'Max Land Price @ Target Margin', 'won', { x: null, err: '개발 사업수지 필수 입력 누락: ' + dc.r.missing.concat(dc.r.errors).join(', ') }, '');
      else add('maxLand', `목표 매출이익률 ${tm}% 기준 최대 토지가격`, 'Residual Land Value', 'won', { x: dc.m.maxLand.v, err: dc.m.maxLand.err, reason: dc.m.maxLand.note }, '세전이익 ÷ 분양매출 = 목표 이익률이 되는 토지가 (금융비용 재계산 포함)', [['현재 토지가', dc.r.landPrice, 'won']]);
    }
    // 3. 목표 Cap 기준 매입가격
    const tc = N(R.targetCap);
    const noi1 = ic.ok ? ic.model.years[0].noi : ic.m.noi ? ic.m.noi.v : null;
    if (!isNum(tc)) add('priceCap', '목표 Cap Rate 기준 매입가격', 'Price @ Target Cap Rate', 'won', { x: null, err: '목표 Cap Rate 입력 필요' }, '');
    else if (!isNum(noi1)) add('priceCap', '목표 Cap Rate 기준 매입가격', 'Price @ Target Cap Rate', 'won', { x: null, err: '투자분석의 NOI 계산에 필요한 입력(임대료·공실률·운영비) 누락' }, '');
    else if (tc <= 0) add('priceCap', '목표 Cap Rate 기준 매입가격', 'Price @ Target Cap Rate', 'won', { x: null, err: 'Cap Rate는 0보다 커야 합니다' }, '');
    else add('priceCap', `목표 Cap Rate ${tc}% 기준 매입가격`, 'Price @ Target Cap Rate', 'won', { x: noi1 / (tc / 100), reason: noi1 <= 0 ? 'NOI가 0 이하이므로 의미 있는 가격이 아닙니다' : '' }, '1년차 NOI ÷ 목표 Cap Rate', [['1년차 NOI', noi1, 'won']]);
    // 4. 목표 NOI 기준 필요 임대료
    const tn = N(R.targetNoi), I = p.inv || {};
    const vac = N(I.vacancy), opex = N(I.opex), other = Z(I.other);
    if (!isNum(tn)) add('rentNoi', '목표 NOI 기준 필요 월 임대료', 'Required Rent @ Target NOI', 'won', { x: null, err: '목표 NOI 입력 필요' }, '');
    else if (!isNum(vac) || !isNum(opex)) add('rentNoi', '목표 NOI 기준 필요 월 임대료', 'Required Rent @ Target NOI', 'won', { x: null, err: '투자분석의 공실률·연 운영비 입력 필요' }, '');
    else if (vac >= 100) add('rentNoi', '목표 NOI 기준 필요 월 임대료', 'Required Rent @ Target NOI', 'won', { x: null, err: '공실률 100%에서는 임대료와 무관하게 수입이 0이므로 해가 없습니다' }, '');
    else {
      const x = ((tn + opex) / (1 - vac / 100) - other * 12) / 12;
      add('rentNoi', `목표 NOI ${Math.round(tn).toLocaleString()}원 기준 필요 월 임대료`, 'Required Monthly Rent', 'won', { x: x < 0 ? null : x, err: x < 0 ? '기타수입만으로 목표 NOI를 초과 — 임대료 0원으로도 달성' : null }, '월 임대료 = ((목표 NOI + 연 운영비) ÷ (1 − 공실률) − 월 기타수입 × 12) ÷ 12  [1년차·월간 기준]', [['공실률', vac, 'pct'], ['연 운영비', opex, 'won'], ['월 기타수입', other, 'won']]);
    }
    // 5. 목표 수익률 기준 필요 분양가
    const tdm = N(R.targetDevMargin);
    const dc0 = devCalc(p);
    if (!isNum(tdm)) add('priceDev', '목표 수익률 기준 필요 분양가격', 'Required Sales Price', 'wonpy', { x: null, err: '목표 매출이익률 입력 필요' }, '');
    else if (!dc0.ok) add('priceDev', '목표 수익률 기준 필요 분양가격', 'Required Sales Price', 'wonpy', { x: null, err: '개발 사업수지 필수 입력 누락: ' + dc0.r.missing.concat(dc0.r.errors).join(', ') }, '');
    else if (tdm >= 100) add('priceDev', '목표 수익률 기준 필요 분양가격', 'Required Sales Price', 'wonpy', { x: null, err: '매출이익률 100% 이상은 불가능합니다' }, '');
    else {
      const r = dc0.r;
      const f = (k) => { const s = devSim(Object.assign({}, r, { priceScale: k })); return s.sold > 0 ? s.profit / s.sold - tdm / 100 : NaN; };
      const res = solve(f, 0.01, 20);
      const avg = r.revenueGross / (r.salesArea / PY);
      add('priceDev', `목표 매출이익률 ${tdm}% 기준 필요 평균 분양가`, 'Required Avg. Sales Price', 'wonpy', { x: res.x !== null ? avg * res.x : null, reason: res.reason, err: res.x === null ? res.reason : null }, '모든 용도 분양가를 같은 비율로 조정하여 목표 이익률을 만족 (이분법)', [['현재 평균 평당 분양가', avg, 'wonpy']]);
    }
    // 6. 목표 DSCR 기준 최대 대출금액
    const td = N(R.targetDscr);
    if (!isNum(td)) add('loanDscr', '목표 DSCR 기준 최대 대출금액', 'Max Loan @ Target DSCR', 'won', { x: null, err: '목표 DSCR 입력 필요' }, '');
    else if (!isNum(noi1)) add('loanDscr', '목표 DSCR 기준 최대 대출금액', 'Max Loan @ Target DSCR', 'won', { x: null, err: '투자분석 NOI 계산 입력 필요' }, '');
    else if (td <= 0) add('loanDscr', '목표 DSCR 기준 최대 대출금액', 'Max Loan @ Target DSCR', 'won', { x: null, err: 'DSCR은 0보다 커야 합니다' }, '');
    else {
      const rate = N(I.loanRate), amort = I.amort || 'bullet';
      const hold = N(I.hold), ay = N(I.amortYears);
      const n = (isNum(ay) && ay > 0 ? ay : isNum(hold) ? hold : null);
      if (!isNum(rate)) add('loanDscr', '목표 DSCR 기준 최대 대출금액', 'Max Loan @ Target DSCR', 'won', { x: null, err: '대출금리 입력 필요' }, '');
      else if (amort !== 'bullet' && !isNum(n)) add('loanDscr', '목표 DSCR 기준 최대 대출금액', 'Max Loan @ Target DSCR', 'won', { x: null, err: '상환기간(또는 보유기간) 입력 필요' }, '');
      else {
        const sc = amortSchedule(1e8, rate, amort, (n || 1) * 12, 12, null);
        const k = sum(sc.map((x) => x.int + x.prin)) / 1e8; // 1원당 1년차 원리금
        if (k <= 0) add('loanDscr', '목표 DSCR 기준 최대 대출금액', 'Max Loan @ Target DSCR', 'won', { x: null, err: '금리 0% 만기일시상환은 원리금이 0이라 DSCR 기준 한도가 무한대입니다' }, '');
        else add('loanDscr', `목표 DSCR ${td}x 기준 최대 대출금액`, 'Max Loan @ Target DSCR', 'won', { x: noi1 <= 0 ? null : noi1 / td / k, err: noi1 <= 0 ? 'NOI가 0 이하라 대출 여력이 없습니다' : null }, '1년차 NOI ÷ 목표 DSCR ÷ 연 상환상수(1원당 1년차 원리금)', [['1년차 NOI', noi1, 'won'], ['대출금리', rate, 'pct'], ['상환방식', AMORT_LABEL[amort], 'text'], ['연 상환상수', k, 'x']]);
      }
    }
    // 7. 손익분기 공실률
    if (!ic.ok && !(isNum(N(I.rent)) && isNum(opex))) add('bepVac', '손익분기 공실률', 'Break-even Vacancy', 'pct', { x: null, err: '투자분석 임대료·운영비 입력 필요' }, '');
    else {
      const rent = N(I.rent);
      const gpiBase = (rent + other) * 12;
      const ds = ic.ok ? ic.model.years[0].ds : 0;
      if (!(gpiBase > 0)) add('bepVac', '손익분기 공실률', 'Break-even Vacancy', 'pct', { x: null, err: '임대수입이 0이므로 계산 불가' }, '');
      else {
        const v = (1 - (opex + ds) / gpiBase) * 100;
        let err = null, reason = ic.ok ? '' : '투자분석 입력이 일부 누락되어 원리금 0(대출 없음) 기준으로 계산했습니다';
        if (v < 0) err = '공실 0%에서도 운영비+원리금을 감당하지 못합니다 (해 없음)';
        else if (v >= 100) reason = '운영비+원리금이 0 이하라 공실 100%에서도 손실이 아님';
        add('bepVac', '손익분기 공실률 (1년차, 세전현금흐름 = 0)', 'Break-even Vacancy', 'pct', { x: err ? null : Math.min(100, v), err, reason }, '1 − (연 운영비 + 연 원리금) ÷ GPI(임대료+기타수입)  [CAPEX 제외]', [['GPI(공실 전)', gpiBase, 'won'], ['연 운영비', opex, 'won'], ['1년차 원리금', ds, 'won']]);
      }
    }
    // 8. 손익분기 공사비
    if (!dc0.ok) add('bepConst', '손익분기 공사비(평당)', 'Break-even Construction Cost', 'wonpy', { x: null, err: '개발 사업수지 필수 입력 누락: ' + dc0.r.missing.concat(dc0.r.errors).join(', ') }, '');
    else {
      const r = dc0.r;
      const f = (c) => devSim(Object.assign({}, r, { constPerPy: c })).profit;
      const res = f(0) < 0 ? { x: null, reason: '공사비 0원에서도 손실이므로 해가 없습니다' } : solve(f, 0, Math.max(r.constPerPy * 20, 1e8));
      add('bepConst', '손익분기 공사비(평당)', 'Break-even Hard Cost per Pyeong', 'wonpy', { x: res.x, err: res.x === null ? res.reason : null, reason: res.x !== null ? res.reason : '' }, '세전이익 = 0 이 되는 평당 공사비 (예비비·금융비용 재계산 포함)', [['현재 평당 공사비', r.constPerPy, 'wonpy']]);
    }
    return out;
  }

  /* ==================================================================
   * 11. 위험요인 · 프로젝트 요약 · 전체 분석
   * ================================================================== */
  function analyze(p, today) {
    const res = { land: landCalc(p), dev: devCalc(p), inv: invCalc(p), fin: finCalc(p), pm: pmCalc(p, today), reit: reitCalc(p), fund: waterfall(p.fund), val: valCalc(p) };
    res.am = amCalc(p, res.pm);
    res.risks = [];
    const add = (mod, list) => (list || []).forEach((w) => { if (w.lv !== 'low') res.risks.push(Object.assign({ mod }, w)); });
    add('토지·건축', res.land.warn); add('개발수지', res.dev.warn); add('투자분석', res.inv.warn); add('금융·PF', res.fin.warn); add('PM', res.pm.warn); add('리츠', res.reit.warn); add('가치평가', res.val.warn); add('펀드', res.fund.warn);
    const dm = res.dev.m;
    if (res.dev.ok && isNum(dm.bepRate.v) && dm.bepRate.v > 90) res.risks.push({ mod: '개발수지', lv: 'mid', msg: `손익분기 분양률 ${dm.bepRate.v.toFixed(1)}% — 분양 리스크가 큽니다` });
    if (res.dev.ok && isNum(dm.marginRev.v) && dm.marginRev.v >= 0 && dm.marginRev.v < 5) res.risks.push({ mod: '개발수지', lv: 'mid', msg: `매출이익률 ${dm.marginRev.v.toFixed(1)}% — 완충 여력이 작습니다` });
    const order = { high: 0, mid: 1, low: 2 };
    res.risks.sort((a, b) => order[a.lv] - order[b.lv]);
    return res;
  }

  function summary(p, res) {
    res = res || analyze(p);
    const s = { invest: null, value: null, profit: null, roi: null, basis: '', valueBasis: '', profitBasis: '' };
    if (res.dev.ok) { s.invest = res.dev.sim.totalCost; s.profit = res.dev.sim.profit; s.basis = '총 사업비'; s.profitBasis = '세전 사업이익'; s.value = res.dev.sim.sold; s.valueBasis = '분양매출(GDV)'; }
    else if (res.inv.ok) { s.invest = res.inv.model.totalInv; s.profit = sum(res.inv.model.cfL); s.basis = '총 투자금액'; s.profitBasis = '보유기간 세전 순현금(자기자본)'; s.value = res.inv.model.salePrice; s.valueBasis = '예상 매각가격'; }
    if (isNum(res.val.m.vRecon.v)) { s.value = res.val.m.vRecon.v; s.valueBasis = '가치평가(가중 종합)'; }
    else if (!isNum(s.value) && isNum(res.am.valT) && res.am.valT > 0) { s.value = res.am.valT; s.valueBasis = 'AM 추정가치'; }
    else if (!isNum(s.value) && isNum(res.reit.m.nav.v)) { s.value = N((p.reit || {}).propValue); s.valueBasis = '리츠 보유 부동산 가치'; }
    if (!isNum(s.invest) && isNum(N((p.reit || {}).fundSize))) { s.invest = N(p.reit.fundSize); s.basis = '펀드 설정액'; }
    if (res.dev.ok) s.roi = res.dev.m.marginCost.v;
    else if (res.inv.ok) s.roi = res.inv.m.roi.v;
    s.irr = res.inv.ok ? res.inv.m.irrL.v : res.dev.ok ? res.dev.m.eqIrrDev.v : null;
    s.risks = res.risks;
    s.progress = Math.round(((Math.max(0, STAGES.indexOf(p.stage)) + 1) / STAGES.length) * 100);
    return s;
  }

  /* ------------------------------------------------------------------
   * 프로젝트 기본 구조
   * ------------------------------------------------------------------ */
  function uid() { return 'p' + Date.now().toString(36) + Math.random().toString(36).slice(2, 7); }
  function newProject(name, kind, assume) {
    const now = new Date().toISOString();
    return {
      id: uid(), name: name || '새 프로젝트', kind: kind || '개발', stage: '검토', location: '', memo: '', notes: '', createdAt: now, updatedAt: now,
      assume: clone(assume || DEFAULT_ASSUMPTIONS),
      land: { floors: [], inclBasement: false },
      dev: { type: '오피스텔', sales: [], taxOn: false, curve: 'linear' },
      inv: { loanMode: 'amount', amort: 'bullet', exitMode: 'cap', depositMode: 'financing' },
      am: { assets: [], capexPlan: [], budget: [], reno: {} },
      pm: { tenants: [], maintenance: [], monthly: [], budget: [] },
      fin: { tranches: [], offers: [], cov: {} },
      reit: { ffoAdj: [], affoAdj: [], assets: [], ffoBasis: 'NAREIT FFO 정의 준용: 당기순이익 + 부동산 감가상각비 − 부동산 처분이익(+처분손실) ± 기타 조정. AFFO = FFO − 반복적 자본적 지출 ± 직선법 임대료 등 비현금 조정' },
      fund: { investors: [], dists: [], catchUp: true },
      val: { comps: [], dcf: {}, w: { cap: 1, dcf: 1, comp: 1 }, compBasis: 'mean' },
      scen: { model: 'dev', metric: '', x: '', y: '', xStep: null, yStep: null, ranges: {}, cases: { opt: {}, base: {}, pes: {} } },
      rev: { irrBasis: 'levered' },
      market: { trades: [], rents: [], transit: [], retail: [], demand: [], plans: [], regs: [], competitors: [], supply: [], api: {} },
    };
  }
  /** 이전 버전 데이터 보정 */
  function migrate(p) {
    const base = newProject(p.name, p.kind, p.assume);
    for (const k of Object.keys(base)) {
      if (p[k] === undefined) p[k] = base[k];
      else if (base[k] && typeof base[k] === 'object' && !Array.isArray(base[k])) for (const kk of Object.keys(base[k])) if (p[k][kk] === undefined) p[k][kk] = base[k][kk];
    }
    p.assume = Object.assign(clone(DEFAULT_ASSUMPTIONS), p.assume || {});
    return p;
  }

  return {
    PY, ZONES, DEV_TYPES, STAGES, DEF, DEFAULT_ASSUMPTIONS, AMORT_LABEL, SENS_VARS, SENS_METRICS,
    isNum, N, Z, sum, clone, npv, irr, solve, amortSchedule, progressiveTax, curveWeights, payback,
    landCalc, devResolve, devSim, devCalc, invResolve, invModel, invCalc, exitTiming, holdVsSell,
    finCalc, pmCalc, amCalc, reitCalc, waterfall, valCalc,
    applyDeltas, runModel, sensOne, sensTwo, tornado, scenarios, reverseCalc,
    analyze, summary, newProject, migrate, uid,
  };
});
