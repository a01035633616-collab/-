/* 계산 엔진 테스트 — 실행: node tests/engine.test.js */
'use strict';
const R = require('../js/engine.js');
const S = require('../js/samples.js');

let pass = 0, fail = 0;
function t(name, fn) {
  try { fn(); pass++; console.log('  ✓ ' + name); }
  catch (e) { fail++; console.log('  ✗ ' + name + '\n      ' + e.message); }
}
function eq(a, b, tol, msg) {
  if (typeof a !== 'number' || !isFinite(a) || Math.abs(a - b) > (tol === undefined ? 1e-6 : tol)) throw new Error(`${msg || ''} 기대 ${b}, 실제 ${a}`);
}
function ok(c, msg) { if (!c) throw new Error(msg || '조건 불만족'); }

console.log('\n[1] 수학 유틸');
t('IRR 단순 (−100, 110) = 10%', () => eq(R.irr([-100, 110]).v, 0.1, 1e-9));
t('IRR 4년 연금 (−1000, 300×4) ≈ 7.7138% (엑셀 IRR 동일)', () => eq(R.irr([-1000, 300, 300, 300, 300]).v, 0.077138, 1e-6));
t('IRR 부호 변화 없음 → null + 사유', () => { const r = R.irr([100, 50]); ok(r.v === null && /부호/.test(r.reason)); });
t('IRR 복수해 (−100, 230, −132) → 10% / 20% 경고', () => { const r = R.irr([-100, 230, -132]); ok(r.multiple, 'multiple 플래그'); ok(Math.abs(r.v - 0.1) < 1e-6 || Math.abs(r.v - 0.2) < 1e-6); });
t('NPV(10%, −100, 110) = 0', () => eq(R.npv(0.1, [-100, 110]), 0, 1e-9));
t('원리금균등 1억·6%·12개월 월상환 8,606,643원(PMT)', () => { const s = R.amortSchedule(1e8, 6, 'annuity', 12, 12); eq(s[0].pay, 8606642.97, 0.01); eq(s[11].close, 0, 1e-4); });
t('원금균등 원금 합계 = 원금, 이자 체감', () => { const s = R.amortSchedule(1.2e8, 5, 'equal', 12, 12); eq(R.sum(s.map((x) => x.prin)), 1.2e8, 1e-4); ok(s[0].int > s[11].int); });
t('만기일시: 이자만 납부, 만기에 원금 일시상환', () => { const s = R.amortSchedule(1e8, 6, 'bullet', 12, 12, 12); eq(s[0].int, 500000, 1e-6); eq(s[11].balloon, 1e8, 1e-6); eq(s[11].close, 0); });
t('금리 0% 원리금균등 → 원금/n', () => { const s = R.amortSchedule(1.2e7, 0, 'annuity', 12, 12); eq(s[0].pay, 1e6, 1e-6); });
t('법인세 누진: 과표 3억 → 2억×10% + 1억×20% = 4천만원', () => eq(R.progressiveTax(3e8, R.DEFAULT_ASSUMPTIONS.corpTax), 4e7, 1e-6));
t('법인세: 과표 0 이하 → 0', () => eq(R.progressiveTax(-5e8, R.DEFAULT_ASSUMPTIONS.corpTax), 0));
t('이분법: 해 없음 사유 반환', () => { const r = R.solve((x) => x * x + 1, -5, 5); ok(r.x === null && r.reason); });
t('S커브 가중치 합 = 1', () => eq(R.sum(R.curveWeights(30, 'scurve')), 1, 1e-12));

console.log('\n[2] 토지·건축 규모');
t('평 환산 및 건폐율·용적률 계산', () => {
  const p = R.newProject('t'); Object.assign(p.land, { site: 1000, zone: '제3종일반주거지역', bcr: 50, far: 250, landPrice: 3025000000, floorsBelow: 0 });
  const L = R.landCalc(p);
  eq(L.m.sitePy.v, 302.5, 1e-9); eq(L.m.landPerPy.v, 1e7, 1e-3);
  eq(L.m.foot.v, 500); eq(L.m.gfaFar.v, 2500); eq(L.m.gfaLegal.v, 3000); eq(L.m.footLegal.v, 500);
  eq(L.m.gfaTotal.v, 2500); eq(L.m.floorsNeed.v, 5);
});
t('법정 상한 초과 경고', () => { const p = R.newProject('t'); Object.assign(p.land, { site: 1000, zone: '제2종일반주거지역', bcr: 70, far: 300 }); const L = R.landCalc(p); ok(L.warn.filter((w) => w.lv === 'high').length === 2); });
t('대지면적 0 → 0으로 나눔 오류 표시(임의 계산 안 함)', () => { const p = R.newProject('t'); Object.assign(p.land, { site: 0, landPrice: 1e9 }); const L = R.landCalc(p); ok(L.m.landPerPy.v === null && /0/.test(L.m.landPerPy.err)); });
t('필수값 누락 → missing 표시', () => { const p = R.newProject('t'); const L = R.landCalc(p); ok(L.m.sitePy.v === null && L.m.sitePy.missing.includes('대지면적')); });
t('전용률 범위 검증', () => { const p = R.newProject('t'); Object.assign(p.land, { site: 1000, far: 200, floorsBelow: 0, effRatio: 120 }); ok(R.landCalc(p).m.netArea.err); });

console.log('\n[3] 개발 사업수지');
const dp = S.devSample();
const dc = R.devCalc(dp);
t('샘플 사업수지 계산 성공', () => ok(dc.ok, JSON.stringify(dc.r.missing.concat(dc.r.errors))));
t('자금 원천 = 사용 (현금 항등식)', () => {
  const rows = dc.sim.rows, s = (k) => R.sum(rows.map((x) => x[k]));
  const src = s('equityIn') + s('salesIn') + s('bDraw') + s('pDraw') + s('shortfall');
  const use = s('out') + s('bRepay') + s('pRepay') + dc.sim.cashEnd;
  eq(src, use, 1, '원천−사용');
});
t('세전이익 = 매출 − 총사업비 = 기말현금 − 자기자본 − 추가조달 (이자 중복 없음)', () => {
  eq(dc.sim.profit, dc.sim.sold - dc.sim.totalCost, 1);
  eq(dc.sim.profit, dc.sim.cashEnd - dp.dev.equity - dc.sim.shortfall, 1);
});
t('사업 종료 시 대출잔액 0', () => { const last = dc.sim.rows[dc.sim.rows.length - 1]; eq(last.balB + last.balP, 0, 1e-3); });
t('직접공사비 = 평당공사비 × 연면적(평)', () => eq(dc.m.hard.v, 9e6 * (dc.r.gfa / R.PY), 1));
t('손익분기 분양률에서 이익 ≈ 0', () => { const r = Object.assign({}, dc.r, { salesRate: dc.m.bepRate.v }); eq(R.devSim(r).profit, 0, 1000); });
t('손익분기 분양가 배수에서 이익 ≈ 0', () => { const avg = dc.r.revenueGross / (dc.r.salesArea / R.PY); const r = Object.assign({}, dc.r, { priceScale: dc.m.bepPrice.v / avg }); eq(R.devSim(r).profit, 0, 1000); });
t('최대 토지가에서 매출이익률 = 목표 10%', () => { const L = dc.m.maxLand.v, ratio = dc.r.acqCost / dc.r.landPrice; const s = R.devSim(Object.assign({}, dc.r, { landPrice: L, acqCost: L * ratio })); eq(s.profit / s.sold, 0.1, 1e-6); });
t('세후이익 = 세전 − 세금, 세금 > 0', () => { ok(dc.m.tax.v > 0); eq(dc.m.profitPost.v, dc.m.profitPre.v - dc.m.tax.v, 1e-3); });
t('필수 입력 누락 → 계산하지 않고 누락 목록 반환', () => { const p = R.newProject('t'); const c = R.devCalc(p); ok(!c.ok && c.r.missing.length >= 8); });
t('대출 한도 0 → 부족분은 추가 자금조달로 표시', () => { const p = S.devSample(); p.dev.bridgeAmt = 0; p.dev.pfAmt = 0; const c = R.devCalc(p); ok(c.ok && c.sim.shortfall > 0 && c.sim.finCost === 0); });
t('분양대금 납부비율 합 ≠ 100 → 오류', () => { const p = S.devSample(); p.assume.payBalance = 20; const c = R.devCalc(p); ok(!c.ok && c.r.errors.length); });
t('분양률 100%에서도 손실이면 손익분기 분양률 "해 없음"', () => { const p = S.devSample(); p.dev.sales.forEach((s) => (s.price = 1e6)); const c = R.devCalc(p); ok(c.m.bepRate.v === null && /100%/.test(c.m.bepRate.err)); });

console.log('\n[4] 투자 분석');
t('무차입·무성장·Exit Cap = 매입 Cap → IRR = Cap Rate (5%)', () => {
  const p = R.newProject('t'); Object.assign(p.inv, { price: 1e10, rent: 5e8 / 12, vacancy: 0, opex: 0, hold: 5, exitCap: 5, discount: 5 });
  const c = R.invCalc(p); ok(c.ok); eq(c.m.irrU.v, 5, 1e-6); eq(c.m.irrL.v, 5, 1e-6); eq(c.m.npvU.v, 0, 1); eq(c.m.capIn.v, 5, 1e-9);
});
t('보증금(자금조달 방식): 자기자본 차감 + 매각 시 반환, 운용수익 미반영(중복 없음)', () => {
  const p = R.newProject('t'); Object.assign(p.inv, { price: 1e10, rent: 5e8 / 12, vacancy: 0, opex: 0, hold: 5, exitCap: 5, discount: 5, deposit: 1e9, depositYield: 3 });
  const c = R.invCalc(p); eq(c.model.equity, 9e9, 1e-3); eq(c.model.exitEq, 1e10 - 1e9, 1e-3); eq(c.model.years[0].gpi, 5e8, 1e-3);
});
t('보증금(별도적립 방식): 자기자본 불변, 운용수익만 반영', () => {
  const p = R.newProject('t'); Object.assign(p.inv, { price: 1e10, rent: 5e8 / 12, vacancy: 0, opex: 0, hold: 5, exitCap: 5, discount: 5, deposit: 1e9, depositYield: 3, depositMode: 'reserve' });
  const c = R.invCalc(p); eq(c.model.equity, 1e10, 1e-3); eq(c.model.years[0].gpi, 5e8 + 3e7, 1e-3);
});
const ip = S.invSample();
const ic = R.invCalc(ip);
t('샘플 투자분석 계산 성공', () => ok(ic.ok));
t('NOI = EGI − OPEX, EGI = GPI × (1−공실)', () => { const y = ic.model.years[0]; eq(y.noi, y.egi - y.opex, 1e-6); eq(y.egi, (550e6 + 30e6) * 12 * 0.95, 1e-3); });
t('레버리지: 만기일시 상환 → 1년차 원리금 = 이자', () => eq(ic.model.years[0].ds, 55e9 * 0.048, 1));
t('Equity Multiple = 회수합계 ÷ 자기자본', () => eq(ic.m.em.v, R.sum(ic.model.cfL.slice(1)) / ic.model.equity, 1e-9));
t('NPV(Levered) 할인율=IRR 이면 0', () => eq(R.npv(ic.m.irrL.v / 100, ic.model.cfL), 0, 1));
t('자기자본 ≤ 0 → 레버리지 지표 계산 불가 표시', () => { const p = S.invSample(); p.inv.loanAmt = 110e9; const c = R.invCalc(p); ok(c.m.irrL.v === null && c.m.coc.err); });
t('Exit Cap 0 → 검증 오류', () => { const p = S.invSample(); p.inv.exitCap = 0; ok(!R.invCalc(p).ok); });
t('매각 시점별 수익률 표 생성', () => { const r = R.exitTiming(ip); ok(r.length >= 5 && r.every((x) => typeof x.irrL === 'number')); });

console.log('\n[5] 금융·PF');
const fc = R.finCalc(ip);
t('LTV = 대출 ÷ 가치', () => eq(fc.m.ltv.v, 55, 1e-9));
t('DSCR·ICR 계산 및 약정 점검', () => { ok(fc.m.dscr.v > 0 && fc.m.icr.v > 0); ok(fc.cov.length === 4); });
t('중순위 만기(48개월) < 분석기간(60개월) → 차환 위험 경고', () => ok(fc.warn.some((w) => /차환/.test(w.msg))));
t('최대 대출 가능금액 = 한도 중 최소', () => { ok(fc.m.maxLoan.v <= 60e9 + 1); });
t('금융기관 비교: all-in 금리 ≥ 표면금리(수수료 반영)', () => { const f = R.finCalc(dp); f.offers.forEach((o) => ok(o.allIn > o.rate)); ok(f.offers.filter((o) => o.best).length === 1); });

console.log('\n[6] PM · AM');
t('WALE(임대료 가중) 수기 검증', () => {
  const p = R.newProject('t'); p.pm.asOf = '2026-01-01';
  p.pm.tenants = [{ name: 'A', area: 100, rent: 100, start: '2025-01-01', end: '2027-01-01', status: '임대' }, { name: 'B', area: 300, rent: 300, start: '2025-01-01', end: '2029-01-01', status: '임대' }];
  const r = R.pmCalc(p); const ya = 365 / 365, yb = (Date.parse('2029-01-01') - Date.parse('2026-01-01')) / 864e5 / 365;
  eq(r.m.wale.v, (ya * 100 + yb * 300) / 400, 1e-9); eq(r.m.occ.v, 100);
});
t('공실·연체·만기 경고', () => { const r = R.pmCalc(ip, '2026-12-17'); ok(r.m.occ.v < 100 && r.arrears > 0 && r.alerts.length > 0); });
t('AM: Cap Rate 변동에 따른 가치 변화', () => { const a = R.amCalc(ip, R.pmCalc(ip)); ok(a.grid && a.m.valChange.v > 0); const cap = a.m.portCap.v; eq(a.m.valChange.v, (a.noiT * 1.05) / ((cap + 0.25) / 100), 1); });

console.log('\n[7] 리츠 · 펀드 워터폴 · 가치평가');
const rp = S.reitSample();
t('NAV(시가 조정) / P/NAV / FFO / AFFO', () => {
  const r = R.reitCalc(rp);
  eq(r.m.nav.v, 1200e9 - 1150e9 + 1250e9 - 650e9, 1);
  eq(r.m.ffo.v, 24e9 + 18e9 - 3e9 + 0.8e9, 1);
  eq(r.m.affo.v, r.m.ffo.v - 4.5e9 - 1.2e9 - 0.9e9, 1);
  eq(r.m.divYield.v, (36e9 / 1e8 / 4800) * 100, 1e-9);
});
t('워터폴: LP + GP = 총 분배액, 우선수익 충족', () => {
  const w = R.waterfall(rp.fund); ok(w.ok);
  eq(w.lpTot + w.gpTot, w.total, 1);
  ok(w.inv.every((i) => i.irr > 8 - 1e-6), 'LP IRR ≥ 우선수익률');
});
t('워터폴: 성과보수 0% → 전액 LP', () => { const f = R.clone(rp.fund); f.carry = 0; const w = R.waterfall(f); eq(w.gpTot, 0); });
t('워터폴: 분배액 < 출자금 → 성과보수 0', () => { const f = R.clone(rp.fund); f.dists = [{ year: 3, amount: 50e9 }]; const w = R.waterfall(f); eq(w.gpTot, 0); });
t('수익환원법 = NOI ÷ Cap', () => { const v = R.valCalc(ip); eq(v.m.vCap.v, 5012e6 / 0.05, 1); });
t('DCF: 할인율 = Exit Cap 무성장 → 가치 ≈ NOI÷Cap (매각비 0)', () => {
  const p = R.newProject('t'); p.val.dcf = { noi1: 1e9, growth: 0, hold: 10, disc: 5, exitCap: 5 };
  eq(R.valCalc(p).m.vDcf.v, 2e10, 1);
});
t('거래사례 보정 평당가 및 가중 종합', () => { const v = R.valCalc(ip); ok(v.comps.every((c) => c.appy > 0)); ok(v.m.vRecon.v > 0); });

console.log('\n[8] 민감도 · 역산');
t('토네이도: 분양가격이 세전이익에 가장 큰 영향', () => { const tr = R.tornado(dp, 'dev', 'profitPre', {}); ok(tr[0].k === 'salesPrice', tr[0].k); });
t('2변수 민감도표 5×5', () => { const g = R.sensTwo(ip, 'inv', 'irrL', 'rent', [-10, -5, 0, 5, 10], 'exitCap', [-0.5, -0.25, 0, 0.25, 0.5]); ok(g.length === 5 && g[2][2] !== null); eq(g[2][2], ic.m.irrL.v, 1e-9); });
t('시나리오: 낙관 > 기준 > 비관 (Levered IRR)', () => { const s = R.scenarios(ip, 'inv', ip.scen.cases); ok(s.opt.irrL > s.base.irrL && s.base.irrL > s.pes.irrL); });
const rv = R.reverseCalc(ip);
const rvd = R.reverseCalc(Object.assign(S.devSample(), { rev: { targetMargin: 10, targetDevMargin: 12 } }));
t('역산: 목표 Cap 기준 매입가 = NOI ÷ Cap', () => { const x = rv.find((r) => r.key === 'priceCap'); eq(x.v, ic.model.years[0].noi / 0.055, 1); });
t('역산: 목표 IRR 매입가에서 Levered IRR = 목표', () => {
  const x = rv.find((r) => r.key === 'maxPriceIrr'); ok(x.v > 0, x.err || x.reason);
  const c = R.invCalc(ip, { price: x.v, acqCost: x.v * (5.1e9 / 100e9) }); eq(c.m.irrL.v, 10, 1e-4);
});
t('역산: 목표 NOI 필요 임대료 → NOI 재계산 일치', () => {
  const x = rv.find((r) => r.key === 'rentNoi'); const c = R.invCalc(ip, { rent: x.v }); eq(c.model.years[0].noi, 5.5e9, 1);
});
t('역산: 목표 DSCR 최대 대출 → DSCR 재계산 일치', () => {
  const x = rv.find((r) => r.key === 'loanDscr'); const c = R.invCalc(ip, { loanAmt: x.v }); eq(c.m.dscr1.v, 1.4, 1e-9);
});
t('역산: 손익분기 공실률 → BTCF(CAPEX 제외) = 0', () => {
  const x = rv.find((r) => r.key === 'bepVac'); const c = R.invCalc(ip, { vacancy: x.v }); const y = c.model.years[0]; eq(y.noi - y.ds, 0, 1);
});
t('역산: 손익분기 공사비·필요 분양가·최대 토지가 산출', () => { ['bepConst', 'priceDev', 'maxLand'].forEach((k) => { const x = rvd.find((r) => r.key === k); ok(x.v > 0, k + ' ' + (x.err || '')); }); });
t('역산: 공실률 100% → 해 없음 사유', () => { const p = S.invSample(); p.inv.vacancy = 100; p.rev.targetNoi = 1e9; const x = R.reverseCalc(p).find((r) => r.key === 'rentNoi'); ok(x.v === null && /100%/.test(x.err)); });

console.log('\n[9] 통합');
t('analyze / summary 전 샘플 정상 실행', () => { S.all().forEach((p) => { const a = R.analyze(p); const s = R.summary(p, a); ok(typeof s.progress === 'number'); }); });
t('빈 프로젝트도 예외 없이 분석(누락 표시)', () => { const a = R.analyze(R.newProject('빈')); ok(!a.dev.ok && !a.inv.ok); });
t('migrate: 구버전 데이터 보정', () => { const p = R.migrate({ id: 'x', name: 'old', land: { site: 10 } }); ok(Array.isArray(p.pm.tenants) && p.land.site === 10 && p.assume.acqTaxRate === 4.6); });

console.log(`\n결과: ${pass} 통과, ${fail} 실패\n`);
process.exit(fail ? 1 : 0);
