/* 쉬운 모드 흐름 테스트: 홈 → 질문형 입력(개발·투자) → 결과 → 대출 계산기 → 30초 빠른 계산 → 뒤로가기 → 색상 테마 → 샘플 → 모바일 → 모드 전환. 사용: node tests/easy.js [스크린샷 폴더] */
const { chromium } = require('playwright');
const path = require('path');
const out = process.argv[2] ? process.argv[2] + '/' : null;
(async () => {
  const b = await chromium.launch(); const pg = await b.newPage({ viewport: { width: 1440, height: 1000 } });
  const errs = []; pg.on('pageerror', (e) => errs.push(e.message)); pg.on('console', (m) => m.type() === 'error' && !/Failed to load resource/.test(m.text()) && errs.push(m.text()));
  await pg.goto('file://' + path.resolve(__dirname, '../index.html'));
  await pg.evaluate(() => localStorage.clear()); await pg.reload();
  if (out) await pg.screenshot({ path: out + '1-home.png' });
  await pg.click('[data-act="easy-start"][data-kind="개발"]'); await pg.waitForTimeout(200);
  if (out) await pg.screenshot({ path: out + '2-wiz.png' });
  const ans = { name: '테스트 오피스텔', land: '120', acq: null, gfaPy: '3000', constPy: '900', other: '30', sellPy: '2700,1800', salesRate: '95', salesFee: '3', equity: '40', bridge: '100,7', pf: '400,6.5', constStart: '6,24', salesMonths: '18' };
  const steps = 17;
  for (let i = 0; i < steps; i++) {
    const keys = await pg.$$eval('#view [data-wk]', (els) => els.map((e) => e.dataset.wk));
    const choice = await pg.$$('#view .ez-choice');
    if (keys.length) {
      const k0 = keys[0];
      let vals = ans[k0];
      if (k0 === 'acq') { await pg.click('[data-act="wiz-helper"]'); await pg.waitForTimeout(100); }
      else if (vals != null) { vals = String(vals).split(','); for (let j = 0; j < keys.length; j++) if (vals[j] !== undefined) await pg.fill(`[data-wk="${keys[j]}"]`, vals[j]); }
    }
    if (choice.length) {
      const k = await choice[0].getAttribute('data-k');
      if (k === 'salesWhen') await pg.click('[data-k="salesWhen"][data-v="with"]');
      else if (k === 'tax') { await pg.click('[data-k="tax"][data-v="yes"]'); break; }
      else if (k === 'type') { await pg.click('[data-k="type"][data-v="오피스텔"]'); continue; }
      if (i === 15) { if (out) await pg.screenshot({ path: out + '3-wiz-mid.png' }); }
    }
    if (await pg.$('[data-act="wiz-next"]')) await pg.click('[data-act="wiz-next"]'); await pg.waitForTimeout(80);
  }
  await pg.waitForTimeout(300);
  if (await pg.$('[data-act="wiz-done"]')) await pg.click('[data-act="wiz-done"]');
  await pg.waitForTimeout(300);
  if (out) await pg.screenshot({ path: out + '4-dev-result.png', fullPage: true });
  const dv = await pg.$eval('.ez-verdict b', (e) => e.textContent).catch(() => 'NONE'); console.log('개발 결과:', dv); if (dv === 'NONE') errs.push('개발 결과 화면 없음');
  // inv
  await pg.click('a[href="#/dashboard"]'); await pg.waitForTimeout(200);
  await pg.click('[data-act="easy-start"][data-kind="투자"]'); await pg.waitForTimeout(200);
  const ia = { name: '테스트 빌딩', price: '100', rent: '4000', deposit: '5', vacancy: '5', opex: '9000', loan: '55,4.5', hold: '5', discount: '6' };
  for (let i = 0; i < 16; i++) {
    const done = await pg.$('[data-act="wiz-done"]');
    const keys = await pg.$$eval('#view [data-wk]', (els) => els.map((e) => e.dataset.wk));
    const choice = await pg.$$('#view .ez-choice');
    if (keys.length) {
      const k0 = keys[0];
      if (k0 === 'acq' || k0 === 'exitPrice') { await pg.click('[data-act="wiz-helper"]'); await pg.waitForTimeout(100); }
      else if (ia[k0] != null) { const vals = String(ia[k0]).split(','); for (let j = 0; j < keys.length; j++) if (vals[j] !== undefined) await pg.fill(`[data-wk="${keys[j]}"]`, vals[j]); }
    }
    if (choice.length) { await choice[0].click(); await pg.waitForTimeout(80); continue; }
    if (done) { await pg.click('[data-act="wiz-done"]'); break; }
    await pg.click('[data-act="wiz-next"]'); await pg.waitForTimeout(80);
  }
  await pg.waitForTimeout(300);
  if (out) await pg.screenshot({ path: out + '5-inv-result.png', fullPage: true });
  const iv = await pg.$eval('.ez-verdict b', (e) => e.textContent).catch(() => 'NONE'); console.log('투자 결과:', iv); if (iv === 'NONE') errs.push('투자 결과 화면 없음');
  const st = await pg.evaluate(() => { const p = App.project(); return { inv: p.inv }; });
  if (st.inv.price !== 1e10 || st.inv.rent !== 4e7 || st.inv.opex !== 9e7 || st.inv.loanAmt !== 5.5e9) errs.push('질문 답변 → 프로젝트 값 변환 오류: ' + JSON.stringify(st.inv));
  await pg.click('a[href="#/loan"]'); await pg.waitForTimeout(200);
  await pg.fill('[data-lk="amt"]', '5'); await pg.fill('[data-lk="rate"]', '4.5'); await pg.fill('[data-lk="years"]', '30'); await pg.waitForTimeout(200);
  if (out) await pg.screenshot({ path: out + '6-loan.png' });
  const lf = await pg.$eval('#loan-out .ez-big3 b', (e) => e.textContent); console.log('대출 5억·4.5%·30년 첫 달:', lf); if (lf !== '253만원') errs.push('대출 계산 오류: ' + lf);
  // 30초 빠른 계산: 10억 매입·보증금 1억·월세 400만·대출 5억(4%) → 내 돈 4억, 연 순수익 2,800만 → 7.00%
  await pg.click('a[href="#/quick"]'); await pg.waitForTimeout(200);
  for (const [k, v] of [['price', '10'], ['deposit', '1'], ['rent', '400'], ['loan', '5'], ['rate', '4']]) await pg.fill(`[data-qk="${k}"]`, v);
  await pg.waitForTimeout(150);
  const qv = await pg.$eval('#qk-out .ez-verdict b', (e) => e.textContent).catch(() => 'NONE');
  console.log('빠른 계산:', qv); if (qv !== '내 돈 대비 연 7.00%') errs.push('빠른 계산 오류: ' + qv);
  if (out) await pg.screenshot({ path: out + '6b-quick.png', fullPage: true });
  await pg.click('[data-act="qk-project"]'); await pg.waitForTimeout(300);
  const qp = await pg.evaluate(() => { const p = App.project(); return [App.S.view, p.inv.price, p.inv.rent, p.inv.loanAmt]; });
  if (qp.join() !== ['wiz', 1e9, 4e6, 5e8].join()) errs.push('빠른 계산 → 프로젝트 전환 오류: ' + qp);
  // 뒤로가기
  await pg.click('[data-act="back"]'); await pg.waitForTimeout(300);
  const bv = await pg.evaluate(() => App.S.view); console.log('뒤로가기 →', bv); if (bv !== 'quick') errs.push('뒤로가기 실패: ' + bv);
  await pg.click('[data-act="back"]'); await pg.waitForTimeout(300);
  const bv2 = await pg.evaluate(() => App.S.view); if (bv2 !== 'loan') errs.push('두 번째 뒤로가기 실패: ' + bv2);
  // 색상 테마
  await pg.click('[data-act="theme"]'); await pg.waitForTimeout(150);
  if (out) await pg.screenshot({ path: out + '6c-theme-picker.png' });
  await pg.click('[data-act="set-theme"][data-t="ocean"]'); await pg.waitForTimeout(200);
  const th = await pg.evaluate(() => document.documentElement.dataset.theme); if (th !== 'ocean') errs.push('테마 변경 실패: ' + th);
  if (out) await pg.screenshot({ path: out + '6d-ocean.png' });
  await pg.click('[data-act="theme"]'); await pg.click('[data-act="set-theme"][data-t="warm"]'); await pg.waitForTimeout(200);
  if (out) await pg.screenshot({ path: out + '6e-warm.png' });
  await pg.click('[data-act="theme"]'); await pg.click('[data-act="set-theme"][data-t="light"]'); await pg.waitForTimeout(200);
  await pg.click('a[href="#/dashboard"]'); await pg.waitForTimeout(200);
  await pg.click('[data-act="load-samples"]'); await pg.waitForTimeout(300);
  if (out) await pg.screenshot({ path: out + '7-home2.png', fullPage: true });
  // 삭제 → 되돌리기 → 예시 모두 지우기
  const n0 = await pg.evaluate(() => App.S.data.projects.length);
  await pg.click('.ez-del >> nth=0'); await pg.waitForTimeout(150);
  if (out) await pg.screenshot({ path: out + '7b-del-confirm.png' });
  await pg.click('[data-act="confirm-ok"]'); await pg.waitForTimeout(200);
  const n1 = await pg.evaluate(() => App.S.data.projects.length);
  if (n1 !== n0 - 1) errs.push(`삭제 실패: ${n0} → ${n1}`);
  if (out) await pg.screenshot({ path: out + '7c-deleted.png' });
  await pg.click('.toast [data-act="undo-del"]'); await pg.waitForTimeout(200);
  const n2 = await pg.evaluate(() => App.S.data.projects.length);
  if (n2 !== n0) errs.push(`되돌리기 실패: ${n2}`);
  console.log('삭제·되돌리기:', n0, '→', n1, '→', n2);
  await pg.click('.ez-pcard >> nth=3'); await pg.waitForTimeout(300);
  if (out) await pg.screenshot({ path: out + '8-sample-easy.png', fullPage: true });
  // 한국식 금액 입력
  const pk = await pg.evaluate(() => [App.parseKo('12억 5천', '억원'), App.parseKo('5000만', '억원'), App.parseKo('1.2억', '만원'), App.parseKo('3,000', '만원'), App.parseKo('12억 5천만원', '만원')]);
  console.log('한국식 금액:', pk.join(' / ')); if (pk.join() !== '12.5,0.5,12000,3,000,125000') errs.push('한국식 금액 해석 오류: ' + pk);
  // 만약에 슬라이더
  const w0 = await pg.$eval('#wi-out', (e) => e.textContent).catch(() => 'NONE'); if (w0 === 'NONE') errs.push('만약에 슬라이더 없음');
  const t0 = Date.now(); const k1 = await pg.$eval('[data-wi]', (e) => e.dataset.wi);
  await pg.$eval('[data-wi]', (e) => { e.value = e.max / 2; e.dispatchEvent(new Event('input', { bubbles: true })); }); await pg.waitForTimeout(150);
  const w1 = await pg.$eval('#wi-out', (e) => e.textContent); if (w1 === w0) errs.push('슬라이더 변경 시 결과 그대로');
  console.log('만약에(' + k1 + ') 반응', Date.now() - t0, 'ms');
  if (!(await pg.$('.ez-imp'))) errs.push('목표 맞추려면 안내 없음');
  if (out) await pg.screenshot({ path: out + '8b-whatif.png', fullPage: true });
  // 복사해서 다르게 · 이름 바꾸기 · 결과 복사
  const d0 = await pg.evaluate(() => App.S.data.projects.length);
  await pg.click('[data-act="easy-dup"]'); await pg.waitForTimeout(250);
  const d1 = await pg.evaluate(() => [App.S.data.projects.length, App.project().name]);
  if (d1[0] !== d0 + 1) errs.push('프로젝트 복사 실패'); console.log('복사:', d0, '→', d1.join(' · '));
  await pg.click('[data-act="easy-rename"]'); await pg.fill('#rn-in', '내 비교안'); await pg.click('[data-act="rename-ok"]'); await pg.waitForTimeout(200);
  const rn = await pg.evaluate(() => App.project().name); if (rn !== '내 비교안') errs.push('이름 바꾸기 실패: ' + rn);
  await pg.click('[data-act="easy-copy"]'); await pg.waitForTimeout(300);
  const cp = await pg.evaluate(async () => { const t = document.querySelector('#modal textarea'); if (t) return t.value; try { return await navigator.clipboard.readText(); } catch (e) { return ''; } });
  if (!cp.includes('내 비교안')) errs.push('결과 복사 내용 없음'); else console.log('복사된 요약 첫 줄:', cp.split('\n')[0]);
  if (await pg.$('#modal .mdl [data-act="modal-close"]')) await pg.click('#modal .mdl [data-act="modal-close"]');
  await pg.click('[data-act="wi-apply"]').catch(() => {}); await pg.waitForTimeout(200);
  await pg.click('[data-act="easy-wiz"]'); await pg.waitForTimeout(200);
  await pg.click('[data-act="wiz-go"][data-i="9"]'); await pg.waitForTimeout(200);
  if (out) await pg.screenshot({ path: out + '9-sample-wiz.png' });
  await pg.click('a[href="#/dashboard"]'); await pg.waitForTimeout(200);
  const sm0 = await pg.evaluate(() => App.S.data.projects.filter((p) => p.sample).length);
  await pg.click('[data-act="del-samples"]'); await pg.click('[data-act="confirm-ok"]'); await pg.waitForTimeout(200);
  const sm1 = await pg.evaluate(() => [App.S.data.projects.filter((p) => p.sample).length, App.S.data.projects.length]);
  if (sm0 !== 3 || sm1[0] !== 0 || sm1[1] < 1) errs.push('예시 모두 지우기 실패: ' + sm0 + '/' + sm1);
  await pg.click('[data-act="load-samples"]'); await pg.waitForTimeout(200);
  await pg.click('.ez-pcard >> nth=0'); await pg.waitForTimeout(200);
  await pg.click('[data-act="easy-wiz"]'); await pg.waitForTimeout(200);
  // mobile
  await pg.setViewportSize({ width: 390, height: 844 }); await pg.waitForTimeout(200);
  if (out) await pg.screenshot({ path: out + 'm-wiz.png', fullPage: true });
  const bn = await pg.$$eval('#bnav a, #bnav button', (e) => e.filter((x) => x.offsetWidth > 0).length); if (bn !== 5) errs.push('하단 탭 수 ' + bn);
  await pg.click('#bnav a[href="#/quick"]'); await pg.waitForTimeout(200);
  await pg.click('[data-act="qk-example"]'); await pg.waitForTimeout(200);
  const qe = await pg.$eval('#qk-out .ez-verdict b', (e) => e.textContent).catch(() => 'NONE'); console.log('예시로 채워보기:', qe); if (qe === 'NONE') errs.push('예시 채우기 실패');
  if (out) await pg.screenshot({ path: out + 'm-quick.png', fullPage: true });
  await pg.click('#bnav a[href="#/dashboard"]'); await pg.waitForTimeout(200);
  await pg.click('.ez-pcard >> nth=0'); await pg.waitForTimeout(300);
  if (out) await pg.screenshot({ path: out + 'm-result.png', fullPage: true });
  // mode toggle
  await pg.setViewportSize({ width: 1440, height: 1000 });
  await pg.click('.mode-btn'); await pg.waitForTimeout(300);
  const tabs = await pg.$$eval('.ptabs a', (a) => a.length); if (tabs < 15) errs.push('전문가 모드 전환 실패');
  console.log(errs.length ? '실패: ' + errs.join(' / ') : '쉬운 모드 흐름 통과 · 오류 0건');
  process.exitCode = errs.length ? 1 : 0;
  await b.close();
})();
