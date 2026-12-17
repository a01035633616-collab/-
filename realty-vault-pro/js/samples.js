/* REALTY VAULT PRO — 샘플(가상) 프로젝트
 * 모든 수치는 기능 시연용 가상 데이터입니다. 실제 시세·거래·규제 정보가 아닙니다. */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory(require('./engine.js'));
  else root.RVP_SAMPLES = factory(root.RVP);
})(typeof self !== 'undefined' ? self : this, function (RVP) {
  'use strict';
  const NOTE = '※ 기능 시연용 가상 데이터 — 실제 시세·거래·규제 정보가 아닙니다.';

  function devSample() {
    const p = RVP.newProject('[샘플] 오피스텔 개발사업', '개발');
    p.sample = true; p.stage = '인허가'; p.location = '(가상) 예시 위치'; p.memo = NOTE;
    Object.assign(p.land, {
      address: '(가상) 예시 위치', jimok: '대', zone: '일반상업지역', site: 1200, landPrice: 36000000000,
      bcr: 60, far: 800, floorsAbove: 15, floorsBelow: 4, basementPlate: 1000, effRatio: 52, use: '오피스텔·근린생활시설',
      nonSaleArea: 0, inclBasement: false,
      floors: [
        { floor: '1F', type: '지상', area: 700, use: '근린생활시설' },
        { floor: '2F', type: '지상', area: 700, use: '근린생활시설' },
        ...Array.from({ length: 13 }, (_, i) => ({ floor: i + 3 + 'F', type: '지상', area: 630, use: '오피스텔' })),
        ...Array.from({ length: 4 }, (_, i) => ({ floor: 'B' + (i + 1), type: '지하', area: 1000, use: '주차장·기계실' })),
      ],
    });
    Object.assign(p.dev, {
      type: '오피스텔', acqCost: 1656000000, demolition: 400000000, eviction: 600000000,
      constPerPy: 9000000, design: 1500000000, supervision: 800000000, levies: 1200000000, permit: 300000000,
      salesFeeRate: 3, marketing: 2000000000, opex: 1500000000, contingencyRate: 3,
      equity: 8000000000, bridgeAmt: 30000000000, bridgeRate: 7.5, bridgeFeeRate: 2,
      pfAmt: 85000000000, pfRate: 6.5, pfFeeRate: 2,
      totalMonths: 42, constStart: 6, constMonths: 30, salesStart: 6, salesMonths: 18, salesRate: 95, targetMargin: 10,
      sales: [
        { use: '오피스텔', area: 8190, price: 38000000 },
        { use: '근린생활시설', area: 1400, price: 45000000 },
      ],
      taxOn: true,
    });
    Object.assign(p.fin, {
      value: 110000000000, totalCost: 100000000000, noi: null, horizon: 42,
      tranches: [
        { kind: '자기자본', lender: '시행사', amount: 8000000000 },
        { kind: '본PF', lender: '(가상) A은행 대주단', amount: 85000000000, rate: 6.5, fee: 2, start: 6, term: 36, amort: 'bullet' },
      ],
      cov: { ltvMax: 80 },
      offers: [
        { lender: '(가상) A은행', amount: 85000000000, rate: 6.5, fee: 2.0, term: 36, amort: 'bullet' },
        { lender: '(가상) B증권', amount: 85000000000, rate: 6.2, fee: 3.0, term: 36, amort: 'bullet' },
        { lender: '(가상) C캐피탈', amount: 85000000000, rate: 7.0, fee: 1.0, term: 36, amort: 'bullet' },
      ],
    });
    p.scen.model = 'dev';
    p.rev = { irrBasis: 'levered', targetMargin: 10, targetDevMargin: 12 };
    p.notes = '인허가 일정 지연 시 브릿지 금융비용 증가 여부 확인. 분양가 적정성은 실제 인근 분양사례 조사 후 재검토 필요.';
    return p;
  }

  function invSample() {
    const p = RVP.newProject('[샘플] 도심 오피스 매입 검토', '투자');
    p.sample = true; p.stage = '운영'; p.location = '(가상) 예시 업무지구'; p.memo = NOTE;
    Object.assign(p.land, { address: '(가상) 예시 업무지구', zone: '일반상업지역', site: 2000, bcr: 60, far: 800, effRatio: 55 });
    Object.assign(p.inv, {
      price: 100000000000, acqCost: 5100000000, deposit: 3000000000, depositMode: 'financing', rent: 550000000, other: 30000000,
      vacancy: 5, rentGrowth: 2.5, opex: 1600000000, opexGrowth: 2.5, capex: 300000000,
      loanMode: 'amount', loanAmt: 55000000000, loanRate: 4.8, loanFeeRate: 0.5, amort: 'bullet', hold: 5,
      exitMode: 'cap', exitCap: 5.25, saleCostRate: 1.5, discount: 7,
    });
    Object.assign(p.fin, {
      value: 100000000000, totalCost: 105100000000, noi: 5012000000, horizon: 60,
      tranches: [
        { kind: '선순위', lender: '(가상) 보험사', amount: 45000000000, rate: 4.5, fee: 0.5, start: 0, term: 60, amort: 'bullet' },
        { kind: '중순위', lender: '(가상) 캐피탈', amount: 10000000000, rate: 6.2, fee: 1.0, start: 0, term: 48, amort: 'annuity', amortMonths: 120 },
        { kind: '자기자본', lender: '투자자', amount: 47100000000 },
      ],
      cov: { ltvMax: 60, dscrMin: 1.3, icrMin: 1.5, dyMin: 8 },
    });
    p.am = {
      assets: [
        { name: '(가상) 본건 오피스', price: 100000000000, noiAcq: 5012000000, noiCur: 5150000000, marketCap: 5.0, appraisal: 103000000000, area: 30000, leasedArea: 28500, budgetNoi: 5100000000 },
      ],
      rentIncome: null, rentUp: 3, opexCut: 120000000, noiDelta: 5, capDelta: 25,
      reno: { cost: 3000000000, baseRent: 1800000000, uplift: 12, downtime: 4, opexChange: 30000000 },
      capexPlan: [
        { year: 2027, item: '승강기 교체', amount: 800000000, status: '예상' },
        { year: 2027, item: '로비 리뉴얼', amount: 1200000000, status: '예상' },
        { year: 2026, item: '방수 공사', amount: 150000000, status: '확정' },
      ],
      budget: [
        { item: '임대료 수입', kind: '수입', budget: 6600000000, actual: 6480000000 },
        { item: '관리비 수입', kind: '수입', budget: 1200000000, actual: 1215000000 },
        { item: '시설유지비', kind: '비용', budget: 450000000, actual: 512000000 },
        { item: '인건비·용역비', kind: '비용', budget: 600000000, actual: 588000000 },
        { item: '제세공과금', kind: '비용', budget: 380000000, actual: 380000000 },
      ],
    };
    const T = (floor, unit, name, industry, area, start, end, deposit, rent, mgmt, rentFree, arrears, status, vacantSince) => ({ floor, unit, name, industry, area, start, end, deposit, rent, mgmt, rentFree, arrears, status, vacantSince });
    p.pm = {
      asOf: '',
      tenants: [
        T('20F', '전층', '(가상) 알파자산운용', '금융', 1500, '2024-03-01', '2029-02-28', 450000000, 52000000, 13500000, 3, 0, '임대'),
        T('19F', '전층', '(가상) 베타회계법인', '전문서비스', 1500, '2023-07-01', '2027-06-30', 420000000, 49000000, 13500000, 2, 0, '임대'),
        T('18F', '전층', '(가상) 감마테크', 'IT', 1500, '2025-01-01', '2030-12-31', 430000000, 50000000, 13500000, 6, 0, '임대'),
        T('17F', '전층', '(가상) 델타제약', '제약·바이오', 1500, '2022-05-01', '2027-04-30', 400000000, 47000000, 13500000, 0, 47000000, '임대'),
        T('16F', '전층', '', '', 1500, '', '', null, null, null, null, 0, '공실', '2026-08-01'),
        T('15F', 'A', '(가상) 엡실론법률', '전문서비스', 750, '2024-09-01', '2027-08-31', 210000000, 24500000, 6750000, 1, 0, '임대'),
        T('15F', 'B', '(가상) 제타컨설팅', '전문서비스', 750, '2023-01-01', '2027-02-28', 200000000, 23000000, 6750000, 0, 0, '임대'),
        T('1F', '101', '(가상) 에타카페', 'F&B', 300, '2023-04-01', '2028-03-31', 150000000, 21000000, 2700000, 2, 5200000, '임대'),
        T('1F', '102', '(가상) 세타은행 지점', '금융', 450, '2021-10-01', '2026-09-30', 300000000, 30000000, 4050000, 0, 0, '임대'),
      ],
      maintenance: [
        { date: '2026-03-15', item: '냉각탑 정비', amount: 38000000, status: '확정' },
        { date: '2026-07-02', item: '외벽 청소', amount: 22000000, status: '확정' },
        { date: '2027-02-10', item: '주차관제 교체', amount: 65000000, status: '예상' },
      ],
      monthly: ['2026-07', '2026-08', '2026-09', '2026-10', '2026-11'].map((m, i) => ({ month: m, rentIncome: 317000000 - (i > 0 ? 52000000 : 0), mgmtIncome: 77000000 - (i > 0 ? 13500000 : 0), otherIncome: 30000000, opex: 128000000 + i * 1500000, status: '확정' })),
      budget: [
        { item: '임대료 수입', kind: '수입', budget: 3800000000, actual: null },
        { item: '운영비', kind: '비용', budget: 1600000000, actual: null },
      ],
    };
    p.val = {
      noi: 5012000000, cap: 5.0,
      dcf: { noi1: 5012000000, growth: 2.5, hold: 10, disc: 7, exitCap: 5.25, saleCost: 1.5, capex: 300000000 },
      subjGfa: 33000, subjLand: 2000,
      comps: [
        { loc: '(가상) 예시 사례 A', date: '2025-11-20', price: 98000000000, landArea: 1800, gfa: 31000, rent: 115000, adjTime: 2, adjLoc: 0, adjInd: -3, source: '가상 예시', status: '예상' },
        { loc: '(가상) 예시 사례 B', date: '2026-04-08', price: 121000000000, landArea: 2300, gfa: 37500, rent: 120000, adjTime: 1, adjLoc: -2, adjInd: 0, source: '가상 예시', status: '예상' },
        { loc: '(가상) 예시 사례 C', date: '2026-09-30', price: 87000000000, landArea: 1700, gfa: 28000, rent: 108000, adjTime: 0, adjLoc: 3, adjInd: 2, source: '가상 예시', status: '예상' },
      ],
      w: { cap: 1, dcf: 2, comp: 1 }, compBasis: 'mean',
    };
    p.scen.model = 'inv';
    p.scen.cases = { opt: { rent: 5, vacancy: -2, exitCap: -0.25 }, base: {}, pes: { rent: -5, vacancy: 5, exitCap: 0.5, loanRate: 1 } };
    p.rev = { irrBasis: 'levered', targetIrr: 10, targetCap: 5.5, targetNoi: 5500000000, targetDscr: 1.4 };
    p.notes = '주요 임차인 만기 집중(2027년) 리스크. 16층 공실 해소 전략 수립 필요.';
    return p;
  }

  function reitSample() {
    const p = RVP.newProject('[샘플] 상장리츠·블라인드펀드', '리츠·펀드');
    p.sample = true; p.stage = '운영'; p.location = '(가상) 복수 자산'; p.memo = NOTE;
    Object.assign(p.reit, {
      totalAssets: 1200000000000, totalLiab: 650000000000, propValue: 1250000000000, propBook: 1150000000000,
      shares: 100000000, price: 4800, netIncome: 24000000000, depreciation: 18000000000, gainOnSale: 3000000000,
      recurringCapex: 4500000000, dividends: 36000000000, mgmtFee: 5200000000, fundSize: 520000000000,
      ffoAdj: [{ label: '비현금 이자비용(사채할인 상각)', amount: 800000000, sign: '+', on: true }],
      affoAdj: [{ label: '직선법 임대료 조정', amount: 1200000000, sign: '-', on: true }, { label: '임대차 수수료(리싱 커미션)', amount: 900000000, sign: '-', on: true }],
      assets: [
        { name: '(가상) 오피스 A', value: 620000000000, noi: 29800000000 },
        { name: '(가상) 물류센터 B', value: 380000000000, noi: 20500000000 },
        { name: '(가상) 리테일 C', value: 250000000000, noi: 13000000000 },
      ],
    });
    Object.assign(p.fund, {
      pref: 8, carry: 20, catchUp: true,
      investors: [
        { name: '(가상) 연기금 LP', cls: 'LP', commit: 60000000000 },
        { name: '(가상) 공제회 LP', cls: 'LP', commit: 30000000000 },
        { name: '(가상) 보험사 LP', cls: 'LP', commit: 10000000000 },
      ],
      dists: [
        { year: 1, amount: 4000000000 }, { year: 2, amount: 6000000000 }, { year: 3, amount: 6500000000 },
        { year: 4, amount: 7000000000 }, { year: 5, amount: 135000000000 },
      ],
    });
    return p;
  }

  return { all: () => [devSample(), invSample(), reitSample()], devSample, invSample, reitSample, NOTE };
});
