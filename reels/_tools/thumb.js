const { chromium } = require('playwright'); const path = require('path');
(async () => {
  const dir = process.argv[2], fd = process.env.FONT_DIR;
  const b = await chromium.launch(); const p = await b.newPage({ viewport: { width: 1080, height: 1920 } });
  await p.goto('file://' + path.join(dir, 'thumbnail.html'), { waitUntil: 'domcontentloaded' });
  for (const f of ['black-han-sans/400.css', 'noto-sans-kr/700.css', 'noto-sans-kr/900.css']) await p.addStyleTag({ url: 'file://' + path.join(fd, f) });
  await p.evaluate(async () => { await document.fonts.ready; await new Promise(r => setTimeout(r, 1200)); });
  await (await p.$('#thumb')).screenshot({ path: path.join(dir, 'out', 'thumb.jpg'), type: 'jpeg', quality: 95 });
  await b.close();
})();
