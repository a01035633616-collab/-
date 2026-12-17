/* 내 집 계산기 테스트: 법정 계산(취득세·중개보수·전월세 전환) 손계산 대조 + 화면 흐름. 사용: node tests/home.js [스크린샷 폴더] */
const { chromium } = require('playwright');
const path = require('path');
(async () => {
  const out = process.argv[2] ? path.resolve(process.argv[2]) + '/' : null;
  const b = await chromium.launch(); const pg = await b.newPage({ viewport: { width: 1440, height: 1000 } });
  const errs = [];
  pg.on('pageerror', (e) => errs.push('JS 오류: ' + e.message));
  pg.on('console', (m) => { if (m.type() === 'error' && !/Failed to load resource/.test(m.text())) errs.push('콘솔: ' + m.text()); });
  await pg.goto('file://' + path.resolve(__dirname, '../index.html')); await pg.waitForTimeout(300);
  // 1) 계산식 손계산 대조
  const c = await pg.evaluate(() => {
    const { acqTax, brokerFee } = App.homeCalc;
    return {
      t7: acqTax(7e8, false, false), t5f: acqTax(5e8, false, true), t10b: acqTax(10e8, true, false), t6: acqTax(6e8, false, false),
      fs: brokerFee('sale', { price: 7e8 }).fee, fs1: brokerFee('sale', { price: 1e8 }).fee, fs20: brokerFee('sale', { price: 20e8 }).fee,
      fj: brokerFee('jeonse', { dep: 4e8 }).fee, fw: brokerFee('wolse', { dep: 1e7, rent: 6e5 }).fee, fw2: brokerFee('wolse', { dep: 5e6, rent: 3e5 }),
    };
  });
  const eq = (name, a, e) => { if (Math.abs(a - e) > 1) errs.push(`${name}: ${a} ≠ ${e}`); };
  eq('7억 취득세율', c.t7.rate, 1.6667); eq('7억 취득세', c.t7.tax, 11666900); eq('7억 지방교육세', c.t7.edu, 1166690); eq('7억 합계', c.t7.total, 12833590);
  eq('6억 취득세', c.t6.tax, 6e6);
  eq('5억 생애최초 취득세', c.t5f.tax, 3e6); eq('5억 생애최초 감면', c.t5f.cut, 2e6);
  eq('10억 85㎡초과 합계', c.t10b.total, 3e7 + 3e6 + 2e6);
  eq('매매 7억 복비', c.fs, 2.8e6); eq('매매 1억 복비(한도 80만)', c.fs1, 5e5); eq('매매 20억 복비', c.fs20, 1.4e7);
  eq('전세 4억 복비', c.fj, 1.2e6); eq('월세 1천/60 복비', c.fw, 2.8e5); eq('월세 500/30 환산(×70)', c.fw2.base, 2.6e7); eq('월세 500/30 복비', c.fw2.fee, 1.3e5);
  console.log('계산식 점검: 취득세 7억', c.t7.total, '· 복비 전세 4억', c.fj, '· 월세 소액 환산', c.fw2.base);
  // 2) 화면 흐름
  await pg.click('.ez-home-hero'); await pg.waitForTimeout(200);
  const cur = await pg.evaluate(() => App.S.view); if (cur !== 'home') errs.push('홈 → 내 집 계산기 이동 실패: ' + cur);
  await pg.click('[data-act="hm-example"]'); await pg.waitForTimeout(150);
  const cmp = await pg.$eval('#hm-out .ez-verdict b', (e) => e.textContent); console.log('비교:', cmp);
  if (cmp !== '전세가 가장 적게 들어요 (한 달 122만원)') errs.push('비교 결과 이상: ' + cmp);
  if (out) await pg.screenshot({ path: out + 'h1-cmp.png', fullPage: true });
  await pg.click('[data-act="hm-tab"][data-t="buy"]'); await pg.click('[data-act="hm-example"]'); await pg.waitForTimeout(150);
  const buy = await pg.$eval('#hm-out .ez-verdict b', (e) => e.textContent); console.log('살 때:', buy);
  // 7억 - 3억 + 12,833,590 + 2,800,000 + 2,000,000 = 4억 1,763만 → "4.18억원"
  if (buy !== '필요한 현금 약 4.18억원') errs.push('집 살 때 드는 돈 오류: ' + buy);
  await pg.click('[data-act="hm-set"][data-k="first"][data-v="y"]'); await pg.waitForTimeout(100);
  const buy2 = await pg.$eval('#hm-out .ez-verdict b', (e) => e.textContent); if (buy2 !== '필요한 현금 약 4.16억원') errs.push('생애최초 반영 오류: ' + buy2);
  if (out) await pg.screenshot({ path: out + 'h2-buy.png', fullPage: true });
  await pg.click('[data-act="hm-tab"][data-t="conv"]'); await pg.click('[data-act="hm-example"]'); await pg.waitForTimeout(150);
  const cv = await pg.$eval('#hm-out .ez-verdict b', (e) => e.textContent); console.log('전환:', cv);
  if (cv !== '월세가 최대 88만원 늘어나요') errs.push('전월세 전환 오류: ' + cv); // 2억 × 5.25% ÷ 12 = 87.5만
  await pg.fill('[data-hk="newDep"]', '5억'); await pg.waitForTimeout(100);
  const cv2 = await pg.$eval('#hm-out .ez-verdict b', (e) => e.textContent); if (!/줄일 수 있어요/.test(cv2)) errs.push('반대 방향 전환 오류: ' + cv2);
  await pg.click('[data-act="hm-tab"][data-t="fee"]'); await pg.click('[data-act="hm-example"]'); await pg.waitForTimeout(150);
  const fe = await pg.$eval('#hm-out .ez-verdict b', (e) => e.textContent); if (fe !== '복비 최대 120만원') errs.push('복비 화면 오류: ' + fe);
  await pg.click('[data-act="hm-set"][data-k="kind"][data-v="wolse"]'); await pg.fill('[data-hk="price"]', '1000만'); await pg.fill('[data-hk="rent"]', '60'); await pg.waitForTimeout(100);
  const fw = await pg.$eval('#hm-out .ez-verdict b', (e) => e.textContent); if (fw !== '복비 최대 28만원') errs.push('월세 복비 화면 오류: ' + fw);
  if (out) await pg.screenshot({ path: out + 'h3-fee.png', fullPage: true });
  await pg.click('[data-act="hm-tab"][data-t="safe"]'); await pg.click('[data-act="hm-example"]'); await pg.waitForTimeout(150);
  const sf = await pg.$eval('#hm-out .ez-verdict b', (e) => e.textContent); console.log('안전 점검:', sf);
  if (!/82\.0%.*위험/.test(sf)) errs.push('전세 안전 점검 오류: ' + sf);
  await pg.click('[data-hc="0"]'); await pg.waitForTimeout(50);
  const ck = await pg.evaluate(() => App.S.data.settings.home.chk[0]); if (!ck) errs.push('체크리스트 저장 실패');
  if (out) await pg.screenshot({ path: out + 'h4-safe.png', fullPage: true });
  await pg.setViewportSize({ width: 390, height: 844 }); await pg.waitForTimeout(150);
  if (out) await pg.screenshot({ path: out + 'h5-mobile.png' });
  const bn = await pg.$eval('#bnav a.on span', (e) => e.textContent).catch(() => ''); if (bn !== '내 집') errs.push('하단 탭 강조 오류: ' + bn);
  console.log(errs.length ? '실패: ' + errs.join(' / ') : '내 집 계산기 통과 · 오류 0건');
  process.exitCode = errs.length ? 1 : 0;
  await b.close();
})();
