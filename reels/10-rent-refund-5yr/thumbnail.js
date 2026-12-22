const { chromium } = require('playwright'); const path = require('path');
(async () => { const d = process.argv[2]; const b = await chromium.launch();
  const p = await b.newPage({ viewport: { width: 1080, height: 1920 } });
  await p.goto('file://' + path.join(d, 'thumbnail.html')); await p.evaluate(() => document.fonts.ready);
  await (await p.$('#thumb')).screenshot({ path: path.join(d, 'out', 'thumbnail.jpg'), type: 'jpeg', quality: 95 }); await b.close(); })();
