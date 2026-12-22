// Cover = the hook frame of graphics.html (same design as the opening), saved as out/thumbnail.jpg
const { chromium } = require('playwright'); const path = require('path');
(async () => { const d = __dirname; const b = await chromium.launch();
  const p = await b.newPage({ viewport: { width: 1080, height: 1920 } });
  await p.goto('file://' + path.join(d, 'graphics.html') + '?render'); await p.evaluate(() => document.fonts.ready); await p.waitForTimeout(800);
  await p.evaluate(() => seek(4.6)); await p.waitForTimeout(100);
  await p.screenshot({ path: path.join(d, 'out', 'thumbnail.jpg'), type: 'jpeg', quality: 95 }); await b.close(); })();
