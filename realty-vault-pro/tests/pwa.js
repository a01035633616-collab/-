/* 앱 설치(PWA) 테스트: 로컬 서버로 띄워 서비스워커 등록 · 설치 가능 여부(오류 0) · 오프라인 실행 확인. 사용: node tests/pwa.js */
const { chromium } = require('playwright');
const http = require('http'), fs = require('fs'), path = require('path');
const ROOT = path.resolve(__dirname, '..');
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.png': 'image/png', '.svg': 'image/svg+xml', '.webmanifest': 'application/manifest+json' };
const srv = http.createServer((q, r) => { const f = path.join(ROOT, decodeURIComponent(q.url.split('?')[0]).replace(/\/$/, '/index.html')); if (!f.startsWith(ROOT) || !fs.existsSync(f)) { r.writeHead(404); return r.end(); } r.writeHead(200, { 'Content-Type': TYPES[path.extname(f)] || 'application/octet-stream' }); fs.createReadStream(f).pipe(r); });
srv.listen(0, async () => {
  const url = `http://localhost:${srv.address().port}/`, errs = [];
  const b = await chromium.launch(); const ctx = await b.newContext({ viewport: { width: 390, height: 844 } }); const pg = await ctx.newPage();
  pg.on('pageerror', (e) => errs.push(e.message));
  await pg.goto(url); await pg.waitForTimeout(400);
  const sw = await pg.evaluate(async () => !!(await navigator.serviceWorker.ready).active);
  if (!sw) errs.push('서비스워커 미등록');
  const cdp = await ctx.newCDPSession(pg); const inst = await cdp.send('Page.getInstallabilityErrors');
  if (inst.installabilityErrors.length) errs.push('설치 불가: ' + JSON.stringify(inst.installabilityErrors));
  const man = await pg.evaluate(async () => { const m = await (await fetch('manifest.webmanifest')).json(); return (await Promise.all(m.icons.map(async (i) => (await fetch(i.src)).ok))).every(Boolean); });
  if (!man) errs.push('아이콘 파일 누락');
  const missing = await pg.evaluate(async () => { const t = await (await fetch('sw.js')).text(); const list = JSON.parse('[' + t.match(/const CORE = \[([^\]]*)\]/)[1].replace(/'/g, '"') + ']'); const bad = []; for (const f of list) if (!(await fetch(f)).ok) bad.push(f); return bad; });
  if (missing.length) errs.push('오프라인 목록에 없는 파일: ' + missing);
  await pg.reload(); await pg.waitForTimeout(300);
  await ctx.setOffline(true); await pg.reload(); await pg.waitForTimeout(400);
  if (!(await pg.$('.ez-home'))) errs.push('오프라인에서 열리지 않음');
  console.log(errs.length ? '실패: ' + errs.join(' / ') : '앱 설치(PWA) 통과 · 설치 가능 · 오프라인 실행 OK');
  process.exitCode = errs.length ? 1 : 0;
  await b.close(); srv.close();
});
