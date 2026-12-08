// Renders index.html to a 1080x1920 30fps MP4 (Instagram Reels).
// Run narrate.py first (makes timeline.js + out/narration.wav).
// Usage: node render.js [--shots 1.5,5,10]   (FONT_DIR=path/to/@fontsource optional, for offline fonts)
const { chromium } = require('playwright');
const { execFileSync } = require('child_process');
const fs = require('fs'), path = require('path');

const FPS = 30;
const out = path.join(__dirname, 'out');
const framesDir = path.join(out, 'frames');
const shotsArg = process.argv.indexOf('--shots');

(async () => {
  fs.mkdirSync(framesDir, { recursive: true });
  const browser = await chromium.launch();
  const page = await browser.newPage({ viewport: { width: 1080, height: 1920 }, deviceScaleFactor: 1 });
  await page.goto('file://' + path.join(__dirname, 'index.html') + '?render', { waitUntil: 'domcontentloaded' });
  if (process.env.FONT_DIR) {
    for (const f of ['black-han-sans/400.css', 'noto-sans-kr/500.css', 'noto-sans-kr/700.css', 'noto-sans-kr/900.css'])
      await page.addStyleTag({ url: 'file://' + path.join(process.env.FONT_DIR, f) });
  }
  // make every scene visible once so all glyph subsets load
  await page.evaluate(async () => {
    document.querySelectorAll('.scene').forEach(s => s.style.opacity = 1);
    await document.fonts.ready; await new Promise(r => setTimeout(r, 1500)); await document.fonts.ready;
    document.querySelectorAll('.scene').forEach(s => s.style.opacity = '');
  });
  const stage = await page.$('#stage');

  if (shotsArg > -1) {
    for (const t of process.argv[shotsArg + 1].split(',').map(Number)) {
      await page.evaluate(t => seek(t), t);
      await stage.screenshot({ path: path.join(out, `shot_${t}.png`) });
    }
  } else {
    const total = await page.evaluate(() => DURATION) * FPS;
    for (let i = 0; i < total; i++) {
      await page.evaluate(t => seek(t), i / FPS);
      await stage.screenshot({ path: path.join(framesDir, String(i).padStart(4, '0') + '.jpg'), type: 'jpeg', quality: 92 });
    }
    await page.evaluate(() => seek(2.2));
    await stage.screenshot({ path: path.join(out, 'cover.jpg'), type: 'jpeg', quality: 95 });
    execFileSync('ffmpeg', ['-y', '-loglevel', 'error', '-framerate', String(FPS), '-i', path.join(framesDir, '%04d.jpg'),
      '-i', path.join(out, 'narration.wav'), '-shortest',
      '-c:v', 'libx264', '-preset', 'slow', '-crf', '18', '-pix_fmt', 'yuv420p', '-af', 'loudnorm=I=-14:TP=-1.5:LRA=11', '-ar', '44100', '-c:a', 'aac', '-b:a', '192k', '-movflags', '+faststart',
      path.join(out, 'reel.mp4')]);
    fs.rmSync(framesDir, { recursive: true });
  }
  await browser.close();
})();
