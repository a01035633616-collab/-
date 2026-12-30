// REALTY VAULT reel renderer (full motion graphics): graphics.html -> 60 fps H.264 MP4.
//
//   1. graphics.html is stepped with seek(t) at RENDER_FPS (default 120) and captured over CDP (fast, no element waits)
//   2. frames stream straight into ffmpeg: 2-frame temporal blend (180° shutter motion blur) -> real 60 fps motion
//   3. H.264 High, yuv420p, BT.709, 20 Mbps (max 25), faststart
//   4. audio: narration + score ducked under the voice, -14 LUFS, AAC 48 kHz; plus a no-narration version
//
// Usage:  node render.js                 full render
//         node render.js --shots 1,5,9   stills to out/shot_<t>.png
//         node render.js --remux         redo only the audio mux
// Env:    RENDER_FPS=60 for a faster draft
const { chromium } = require('playwright');
const { execFileSync, spawn } = require('child_process');
const fs = require('fs'), path = require('path');

const OUT_FPS = 60, RFPS = Number(process.env.RENDER_FPS || 120);
const W = 1080, H = 1920;
const dir = __dirname, out = path.join(dir, 'out');
const PAGE = process.env.PAGE || 'scene.html', TAG = process.env.TAG || '';   // e.g. PAGE=premium.html TAG=_premium
const VONLY = path.join(out, `video_only${TAG}.mp4`), NAME = `REALTY_VAULT_pension_tax_credit_reel${TAG}`;
const ff = (args) => execFileSync('ffmpeg', ['-y', '-hide_banner', '-loglevel', 'error', ...args], { stdio: 'inherit' });

function mux() {   // narration + score (ducked under the voice) + sfx; plus no-BGM and no-narration versions
  const v = VONLY, vo = path.join(out, 'narration.wav'), bgm = path.join(out, 'bgm.wav'), fx = path.join(out, 'sfx.wav');
  const enc = ['-map', '0:v', '-map', '[a]', '-c:v', 'copy', '-c:a', 'aac', '-b:a', '256k', '-ar', '48000', '-movflags', '+faststart', '-shortest'];
  const ln = 'loudnorm=I=-14:TP=-1.5:LRA=9,aresample=48000[a]';
  ff(['-i', v, '-i', vo, '-i', bgm, '-i', fx, '-filter_complex',
    '[1]acompressor=threshold=-22dB:ratio=3:attack=5:release=150:makeup=2,loudnorm=I=-15:TP=-2:LRA=7,asplit[v][k];[2]volume=0.22[b];[b][k]sidechaincompress=threshold=0.03:ratio=8:attack=10:release=400[bd];' +
    '[3]volume=0.30[f];[v][bd][f]amix=inputs=3:normalize=0,' + ln, ...enc, path.join(out, NAME + '.mp4')]);
  ff(['-i', v, '-i', vo, '-i', fx, '-filter_complex', '[1]acompressor=threshold=-22dB:ratio=3:attack=5:release=150:makeup=2,loudnorm=I=-15:TP=-2:LRA=7[v];[2]volume=0.30[f];[v][f]amix=inputs=2:normalize=0,' + ln, ...enc, path.join(out, NAME + '_no_bgm.mp4')]);
  ff(['-i', v, '-i', bgm, '-i', fx, '-filter_complex', '[2]volume=0.55[f];[1][f]amix=inputs=2:normalize=0,' + ln, ...enc, path.join(out, NAME + '_no_narration.mp4')]);
}
if (process.argv.includes('--remux')) { mux(); process.exit(0); }
if (process.argv.includes('--concat')) {   // join SEGS parts rendered in parallel, then mux
  const n = Number(process.env.SEGS), list = path.join(out, `parts${TAG}.txt`);
  fs.writeFileSync(list, Array.from({ length: n }, (_, i) => `file '${VONLY.replace('.mp4', `_part${i}.mp4`)}'`).join('\n'));
  ff(['-f', 'concat', '-safe', '0', '-i', list, '-c', 'copy', '-movflags', '+faststart', VONLY]); mux(); process.exit(0);
}

(async () => {
  fs.mkdirSync(out, { recursive: true });
  const browser = await chromium.launch({ args: ['--allow-file-access-from-files', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
  const page = await browser.newPage({ viewport: { width: W, height: H }, deviceScaleFactor: 1 });
  await page.goto('file://' + path.join(dir, PAGE) + '?render', { waitUntil: 'load' });
  await page.waitForFunction(() => typeof window.seek === 'function', null, { timeout: 120000 });
  await page.evaluate(async () => {           // load every glyph subset before the first frame
    document.querySelectorAll('.scene').forEach(s => s.style.opacity = 1);
    await document.fonts.ready; await new Promise(r => setTimeout(r, 800)); await document.fonts.ready;
    seek(0);
  });
  const duration = await page.evaluate(() => window.DURATION);
  const cdp = await page.context().newCDPSession(page);
  const grab = async (fmt = 'jpeg') => Buffer.from((await cdp.send('Page.captureScreenshot',
    { format: fmt, quality: fmt === 'jpeg' ? 96 : undefined, clip: { x: 0, y: 0, width: W, height: H, scale: 1 }, optimizeForSpeed: true })).data, 'base64');
  // seek, then wait one animation frame so the canvas and layout are committed before capture
  const at = t => page.evaluate(t => new Promise(r => { seek(t); requestAnimationFrame(() => r()); }), t);

  const shots = process.argv.indexOf('--shots');
  if (shots > -1) {
    for (const t of process.argv[shots + 1].split(',').map(Number)) { await at(t); fs.writeFileSync(path.join(out, `shot_${t}.png`), await grab('png')); }
    await browser.close(); return;
  }

  const total = Math.round(duration * RFPS);
  const SEG = Number(process.env.SEG || 0), SEGS = Number(process.env.SEGS || 1);
  let f0 = Math.floor(total * SEG / SEGS), f1 = Math.floor(total * (SEG + 1) / SEGS);
  if (process.env.F0) { f0 = Number(process.env.F0); f1 = Number(process.env.F1); }   // re-render a frame range (patch)
  const VOUT = process.env.F0 ? VONLY.replace('.mp4', `_patch.mp4`) : SEGS > 1 ? VONLY.replace('.mp4', `_part${SEG}.mp4`) : VONLY;
  const blend = RFPS >= 2 * OUT_FPS ? `tmix=frames=${RFPS / OUT_FPS},` : '';
  const enc = spawn('ffmpeg', ['-y', '-hide_banner', '-loglevel', 'error',
    '-f', 'image2pipe', '-framerate', String(RFPS), '-c:v', 'mjpeg', '-i', '-',
    '-vf', `scale=in_range=pc:in_color_matrix=bt601,format=gbrp,${blend}fps=${OUT_FPS},scale=out_color_matrix=bt709:out_range=tv:flags=accurate_rnd,format=yuv420p`,
    '-c:v', 'libx264', '-profile:v', 'high', '-level', '4.2', '-preset', 'slow', '-tune', 'film',
    '-b:v', '20M', '-maxrate', '25M', '-bufsize', '40M', '-g', '120', '-r', String(OUT_FPS),
    '-colorspace', 'bt709', '-color_primaries', 'bt709', '-color_trc', 'bt709', '-color_range', 'tv',
    '-movflags', '+faststart', VOUT], { stdio: ['pipe', 'inherit', 'inherit'] });
  const done = new Promise((res, rej) => enc.on('close', c => c ? rej(new Error('ffmpeg exit ' + c)) : res()));
  const t0 = Date.now();
  for (let i = f0; i < f1; i++) {
    await at(i / RFPS);
    if (!enc.stdin.write(await grab())) await new Promise(r => enc.stdin.once('drain', r));
    if (i % (RFPS * 5) === 0) console.log(`seg${SEG} frame ${i}/${total}  ${((Date.now() - t0) / 1000).toFixed(0)}s`);
  }
  enc.stdin.end(); await done; await browser.close();
  if (SEGS > 1 || process.env.F0) return;
  mux();
  console.log(`done in ${((Date.now() - t0) / 1000).toFixed(0)}s`);
})();
