// Renders index.html to a 2160x3840 (4K) 60fps MP4: 1080x1920 layout at deviceScaleFactor 2, frames piped to ffmpeg.
// Run narrate.py then bgm.py first (timeline.js, out/narration.wav, out/bgm.wav).
// Usage: node render.js [--shots 1.5,5,10] [--remux = only re-mix audio onto out/video_only.mp4]   (FONT_DIR=path/to/@fontsource optional, for offline fonts)
const { chromium } = require('playwright');
const { execFileSync, spawn } = require('child_process');
const fs = require('fs'), path = require('path');

const FPS = +(process.env.FPS || 60), DSF = +(process.env.DSF || 2);
const out = path.join(__dirname, 'out');
const framesDir = path.join(out, 'frames');
const shotsArg = process.argv.indexOf('--shots');

// Voice+SFX on top, BGM ducked under the voice (sidechain), loudness-normalized for Instagram.
// Writes reel.mp4 (with music) and reel_no_bgm.mp4 (to use an Instagram trending sound instead).
function mux() {
  const vo = path.join(out, 'narration.wav'), bgm = path.join(out, 'bgm.wav'), thumb = path.join(out, 'thumb.jpg');
  let v = path.join(out, 'video_only.mp4'), delay = '';
  // optional attention-grabbing thumbnail held at the very start (out/thumb.jpg, made from thumbnail.html)
  if (fs.existsSync(thumb)) {
    const sec = process.env.THUMB_SEC || '0.8', full = path.join(out, 'video_full.mp4');
    execFileSync('ffmpeg', ['-y', '-loglevel', 'error', '-loop', '1', '-framerate', String(FPS), '-t', sec, '-i', thumb, '-i', v,
      '-filter_complex', '[0:v]format=yuv420p,setsar=1[t];[1:v]setsar=1[m];[t][m]concat=n=2:v=1:a=0[o]', '-map', '[o]',
      '-c:v', 'libx264', '-preset', 'medium', '-crf', '18', '-pix_fmt', 'yuv420p', full]);
    v = full; delay = `adelay=${Math.round(sec * 1000)}:all=1,`;
  }
  const enc = ['-c:v', 'copy', '-ar', '44100', '-c:a', 'aac', '-b:a', '192k', '-movflags', '+faststart', '-shortest'];
  execFileSync('ffmpeg', ['-y', '-loglevel', 'error', '-i', v, '-i', vo, '-i', bgm, '-filter_complex',
    '[2]lowpass=f=11000,volume=' + (process.env.BGM_VOL || '0.5') + '[b];[1]asplit[v][k];' +
    '[b][k]sidechaincompress=threshold=0.02:ratio=5:attack=20:release=300[bd];' +
    '[v][bd]amix=inputs=2:normalize=0,' + delay + 'loudnorm=I=-14:TP=-1.5:LRA=11[a]',
    '-map', '0:v', '-map', '[a]', ...enc, path.join(out, 'reel.mp4')]);
  execFileSync('ffmpeg', ['-y', '-loglevel', 'error', '-i', v, '-i', vo, '-af', delay + 'loudnorm=I=-14:TP=-1.5:LRA=11',
    '-map', '0:v', '-map', '1:a', ...enc, path.join(out, 'reel_no_bgm.mp4')]);
}
if (process.argv.includes('--remux')) { mux(); process.exit(0); }

(async () => {
  fs.mkdirSync(out, { recursive: true });
  const browser = await chromium.launch();
  const page = await browser.newPage({ viewport: { width: 1080, height: 1920 }, deviceScaleFactor: DSF });
  await page.goto('file://' + path.join(__dirname, 'index.html') + '?render', { waitUntil: 'domcontentloaded' });
  if (process.env.FONT_DIR) {
    for (const f of ['noto-sans-kr/500.css', 'noto-sans-kr/700.css', 'noto-sans-kr/900.css'])
      await page.addStyleTag({ url: 'file://' + path.join(process.env.FONT_DIR, f) });
  }
  // make every scene visible once so all glyph subsets load
  await page.evaluate(async () => {
    document.querySelectorAll('.p').forEach(s => s.style.opacity = 1);
    await document.fonts.ready; await new Promise(r => setTimeout(r, 1500)); await document.fonts.ready;
    document.querySelectorAll('.p').forEach(s => s.style.opacity = '');
  });
  const stage = await page.$('#stage');

  if (shotsArg > -1) {
    for (const t of process.argv[shotsArg + 1].split(',').map(Number)) {
      await page.evaluate(t => seek(t), t);
      await stage.screenshot({ path: path.join(out, `shot_${t}.png`) });
    }
  } else {
    const total = Math.ceil(await page.evaluate(() => DURATION) * FPS);
    const enc = spawn('ffmpeg', ['-y', '-loglevel', 'error', '-f', 'image2pipe', '-framerate', String(FPS), '-c:v', 'mjpeg', '-i', '-',
      '-c:v', 'libx264', '-preset', process.env.PRESET || 'medium', '-crf', '18', '-pix_fmt', 'yuv420p', '-r', String(FPS), path.join(out, 'video_only.mp4')], { stdio: ['pipe', 'inherit', 'inherit'] });
    const done = new Promise((res, rej) => enc.on('close', c => c ? rej(new Error('ffmpeg ' + c)) : res()));
    const t0 = Date.now();
    for (let i = 0; i < total; i++) {
      await page.evaluate(t => seek(t), i / FPS);
      const buf = await stage.screenshot({ type: 'jpeg', quality: 92 });
      if (!enc.stdin.write(buf)) await new Promise(r => enc.stdin.once('drain', r));
      if (i % 300 === 0) console.log(`frame ${i}/${total} ${((Date.now() - t0) / 1000).toFixed(0)}s`);
    }
    enc.stdin.end(); await done;
    await page.evaluate(() => seek(4.6));
    await stage.screenshot({ path: path.join(out, 'cover.jpg'), type: 'jpeg', quality: 95 });
    mux();
  }
  await browser.close();
})();
