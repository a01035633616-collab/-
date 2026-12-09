// Renders index.html to a 1080x1920 30fps MP4 (Instagram Reels).
// Run narrate.py then bgm.py first (timeline.js, out/narration.wav, out/bgm.wav).
// Usage: node render.js [--shots 1.5,5,10] [--remux = only re-mix audio onto out/video_only.mp4]   (FONT_DIR=path/to/@fontsource optional, for offline fonts)
const { chromium } = require('playwright');
const { execFileSync } = require('child_process');
const fs = require('fs'), path = require('path');

const FPS = 30;
const out = path.join(__dirname, 'out');
const framesDir = path.join(out, 'frames');
const shotsArg = process.argv.indexOf('--shots');

// Voice+SFX on top, BGM ducked under the voice (sidechain), loudness-normalized for Instagram.
// Writes reel.mp4 (with music) and reel_no_bgm.mp4 (to use an Instagram trending sound instead).
function mux() {
  const v = path.join(out, 'video_only.mp4'), vo = path.join(out, 'narration.wav'), bgm = path.join(out, 'bgm.wav');
  const enc = ['-c:v', 'copy', '-ar', '44100', '-c:a', 'aac', '-b:a', '192k', '-movflags', '+faststart', '-shortest'];
  execFileSync('ffmpeg', ['-y', '-loglevel', 'error', '-i', v, '-i', vo, '-i', bgm, '-filter_complex',
    '[2]lowpass=f=11000,volume=' + (process.env.BGM_VOL || '0.5') + '[b];[1]asplit[v][k];' +
    '[b][k]sidechaincompress=threshold=0.02:ratio=5:attack=20:release=300[bd];' +
    '[v][bd]amix=inputs=2:normalize=0,loudnorm=I=-14:TP=-1.5:LRA=11[a]',
    '-map', '0:v', '-map', '[a]', ...enc, path.join(out, 'reel.mp4')]);
  execFileSync('ffmpeg', ['-y', '-loglevel', 'error', '-i', v, '-i', vo, '-af', 'loudnorm=I=-14:TP=-1.5:LRA=11',
    '-map', '0:v', '-map', '1:a', ...enc, path.join(out, 'reel_no_bgm.mp4')]);
}
if (process.argv.includes('--remux')) { mux(); process.exit(0); }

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
  await page.evaluate// Voice+SFX on top, BGM ducked under the voice (sidechain), loudness-normalized for Instagram.
// Writes reel.mp4 (with music) and reel_no_bgm.mp4 (to use an Instagram trending sound instead).
function mux() {
  const v = path.join(out, 'video_only.mp4'), vo = path.join(out, 'narration.wav'), bgm = path.join(out, 'bgm.wav');
  const enc = ['-c:v', 'copy', '-ar', '44100', '-c:a', 'aac', '-b:a', '192k', '-movflags', '+faststart', '-shortest'];
  execFileSync('ffmpeg', ['-y', '-loglevel', 'error', '-i', v, '-i', vo, '-i', bgm, '-filter_complex',
    '[2]lowpass=f=11000,volume=' + (process.env.BGM_VOL || '0.5') + '[b];[1]asplit[v][k];' +
    '[b][k]sidechaincompress=threshold=0.02:ratio=5:attack=20:release=300[bd];' +
    '[v][bd]amix=inputs=2:normalize=0,loudnorm=I=-14:TP=-1.5:LRA=11[a]',
    '-map', '0:v', '-map', '[a]', ...enc, path.join(out, 'reel.mp4')]);
  execFileSync('ffmpeg', ['-y', '-loglevel', 'error', '-i', v, '-i', vo, '-af', 'loudnorm=I=-14:TP=-1.5:LRA=11',
    '-map', '0:v', '-map', '1:a', ...enc, path.join(out, 'reel_no_bgm.mp4')]);
}
if (process.argv.includes('--remux')) { mux(); process.exit(0); }

(async () => {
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
      '-c:v', 'libx264', '-preset', 'slow', '-crf', '18', '-pix_fmt', 'yuv420p', path.join(out, 'video_only.mp4')]);
    mux();
    fs.rmSync(framesDir, { recursive: true });
  }
  await browser.close();
})();
