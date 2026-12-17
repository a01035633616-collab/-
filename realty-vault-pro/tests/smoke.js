/* 브라우저 통합 스모크 테스트 — 실행: node tests/smoke.js [스크린샷 폴더] */
const { chromium } = require('playwright');
const path = require('path');
const shots = process.argv[2];
(async () => {
  const browser = await chromium.launch();
  const page = await browser.newPage({ viewport: { width: 1440, height: 900 }, acceptDownloads: true });
  const errors = [];
  page.on('pageerror', (e) => errors.push('pageerror: ' + e.message));
  page.on('console', (m) => { if (m.type() === 'error' && !/Failed to load resource/.test(m.text())) errors.push('console: ' + m.text()); });
  await page.goto('file://' + path.resolve(__dirname, '../index.html'));
  // 전문가 모드에서 전체 화면 점검 (쉬운 모드는 tests/easy.js)
  await page.evaluate(() => { App.S.data.settings.mode = 'pro'; App.save(true); App.render(); });
  await page.click('text=샘플(가상) 프로젝트 불러오기');
  await page.waitForTimeout(300);
  if (shots) await page.screenshot({ path: shots + '/00-dashboard.png', fullPage: true });
  const ids = await page.evaluate(() => App.S.data.projects.map((p) => p.id));
  const views = ['easy', 'wiz', 'overview', 'land', 'dev', 'inv', 'am', 'pm', 'fin', 'reit', 'val', 'sens', 'rev', 'market', 'report'];
  let n = 0;
  for (const [pi, id] of ids.entries()) {
    for (const v of views) {
      await page.evaluate(([id, v]) => App.go(v, id), [id, v]);
      await page.waitForTimeout(120);
      const bad = await page.evaluate(() => document.querySelector('#view .note.err') && /오류가 발생/.test(document.querySelector('#view').innerText));
      if (bad) errors.push(`render error ${id} ${v}`);
      if (shots && pi < 2) await page.screenshot({ path: `${shots}/${pi}-${v}.png`, fullPage: true });
      n++;
    }
  }
  for (const g of ['compare', 'glossary', 'settings', 'dashboard']) { await page.evaluate((g) => App.go(g), g); await page.waitForTimeout(150); if (shots) await page.screenshot({ path: `${shots}/g-${g}.png`, fullPage: true }); }
  // 실시간 입력 → 재계산
  await page.evaluate((id) => App.go('inv', id), ids[1]);
  await page.waitForTimeout(150);
  const before = await page.evaluate(() => App.S.res.inv.m.irrL.v);
  await page.fill('[data-path="inv.rent"]', '6');
  await page.waitForTimeout(500);
  const after = await page.evaluate(() => App.S.res.inv.m.irrL.v);
  if (!(after > before)) errors.push(`실시간 재계산 실패 ${before} → ${after}`);
  // 결과 클릭 → 계산근거 팝업
  await page.click('.kpi[data-m]');
  const modal = await page.isVisible('.mdl');
  if (!modal) errors.push('계산근거 팝업 없음');
  await page.keyboard.press('Escape');
  // 필수값 누락 표시
  await page.fill('[data-path="inv.price"]', '');
  await page.waitForTimeout(400);
  const miss = await page.evaluate(() => !!document.querySelector('.fld.miss [data-path="inv.price"]') && /입력이 누락/.test(document.getElementById('out').innerText));
  if (!miss) errors.push('누락 표시 실패');
  // 엑셀 다운로드
  await page.evaluate((id) => App.go('dev', id), ids[0]);
  await page.waitForTimeout(200);
  const [dl] = await Promise.all([page.waitForEvent('download'), page.click('[data-act="xlsx-dev"] >> nth=0')]);
  const out = (shots || '/tmp') + '/dev.xlsx';
  await dl.saveAs(out);
  await page.evaluate((id) => App.go('pm', id), ids[1]);
  await page.waitForTimeout(200);
  const [dl2] = await Promise.all([page.waitForEvent('download'), page.click('[data-act="xlsx-rr"]')]);
  await dl2.saveAs((shots || '/tmp') + '/rr.xlsx');
  // 모바일 / 라이트
  await page.setViewportSize({ width: 390, height: 844 });
  await page.evaluate((id) => App.go('dev', id), ids[0]);
  await page.waitForTimeout(200);
  if (shots) await page.screenshot({ path: shots + '/m-dev.png', fullPage: false });
  await page.click('[data-act="theme"]');
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.evaluate(() => App.go('dashboard'));
  await page.waitForTimeout(200);
  if (shots) await page.screenshot({ path: shots + '/light-dashboard.png', fullPage: false });
  // 저장 후 새로고침 유지
  await page.reload(); await page.waitForTimeout(300);
  const cnt = await page.evaluate(() => App.S.data.projects.length);
  if (cnt !== 3) errors.push('자동 저장/복원 실패: ' + cnt);
  console.log(`화면 ${n}개 렌더 · 오류 ${errors.length}건`);
  errors.forEach((e) => console.log(' - ' + e));
  await browser.close();
  process.exit(errors.length ? 1 : 0);
})();
