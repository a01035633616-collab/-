// Cover: scene.html?thumb (two villa buildings at night, poster typography) -> out/thumbnail.jpg (1080x1920)
const { chromium } = require('playwright'); const path = require('path');
(async () => {
  const b = await chromium.launch({ args: ['--allow-file-access-from-files', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
  const p = await b.newPage({ viewport: { width: 1080, height: 1920 } });
  await p.goto('file://' + path.join(__dirname, 'scene.html') + '?thumb');
  await p.waitForFunction(() => typeof window.thumb === 'function', null, { timeout: 120000 }); await p.waitForTimeout(800);
  await p.screenshot({ path: path.join(__dirname, 'out', 'thumbnail.jpg'), type: 'jpeg', quality: 95 });
  await b.close();
})();
