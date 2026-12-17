// REALTY VAULT reel renderer: graded live-footage track + transparent motion-graphics layer -> 60 fps H.264.
//
//   1. footage.json  -> out/bg.mp4        (each scene's clips: cover-crop to 1080x1920, slow camera drift,
//                                          unified navy/champagne grade, cross-dissolves; navy fill under graphics scenes)
//   2. graphics.html -> PNG frames with alpha at RENDER_FPS (default 120), streamed straight into ffmpeg
//   3. overlay at 120 fps, 2-frame temporal blend (180° shutter motion blur), output 60 fps
//   4. audio: narration + score ducked under the voice, -14 LUFS, AAC 48 kHz; plus a no-narration version
//
// Usage:  node render.js                 full render (needs footage listed in footage.json)
//         node render.js --shots 1,5,9   stills of the graphics layer (over footage frames if present)
//         node render.js --remux         redo only the audio mux
// Env:    RENDER_FPS=60 for a faster draft, ALLOW_NO_FOOTAGE=1 to render with navy placeholders (draft only)
const { chromium } = require('playwright');
const { execFileSync, spawn } = require('child_process');
const fs = require('fs'), path = require('path');

const OUT_FPS = 60, RFPS = Number(process.env.RENDER_FPS || 120);
const W = 1080, H = 1920, XF = 0.45;           // cross-dissolve length between footage segments
const dir = __dirname, out = path.join(dir, 'out');
const ff = (args) => execFileSync('ffmpeg', ['-y', '-hide_banner', '-loglevel', 'error', ...args], { stdio: 'inherit' });
const probe = (f, e) => execFileSync('ffprobe', ['-v', 'error', '-select_streams', 'v:0', '-show_entries', e, '-of', 'csv=p=0', f]).toString().trim();
const GRADE = 'eq=contrast=1.07:saturation=0.82:brightness=-0.035:gamma=0.97,' +
              'colorbalance=rs=-0.04:gs=-0.01:bs=0.06:rm=-0.01:bm=0.02:rh=0.04:gh=0.02:bh=-0.03';

function mux() {
  const v = path.join(out, 'video_only.mp4'), vo = path.join(out, 'narration.wav'), bgm = path.join(out, 'bgm.wav');
  const enc = ['-map', '0:v', '-map', '[a]', '-c:v', 'copy', '-c:a', 'aac', '-b:a', '256k', '-ar', '48000', '-movflags', '+faststart', '-shortest'];
  ff(['-i', v, '-i', vo, '-i', bgm, '-filter_complex',
    '[2]volume=0.42[b];[1]asplit[v][k];[b][k]sidechaincompress=threshold=0.03:ratio=6:attack=15:release=450[bd];' +
    '[v][bd]amix=inputs=2:normalize=0,loudnorm=I=-14:TP=-1.5:LRA=9,aresample=48000[a]', ...enc, path.join(out, 'REALTY_VAULT_compound_reel.mp4')]);
  ff(['-i', v, '-i', bgm, '-filter_complex', '[1]loudnorm=I=-14:TP=-1.5:LRA=9,aresample=48000[a]', ...enc,
    path.join(out, 'REALTY_VAULT_compound_reel_no_narration.mp4')]);
}
if (process.argv.includes('--remux')) { mux(); process.exit(0); }

// ---- footage track -------------------------------------------------------------------------------
function buildBackground(scenes, duration) {
  const cfg = JSON.parse(fs.readFileSync(path.join(dir, 'footage.json'), 'utf8'));
  const segs = [];                                   // {start, end, clip|null}
  for (const s of scenes) {
    const clips = (cfg[s.id] || []).filter(c => fs.existsSync(path.join(dir, c.file)));
    const start = Math.max(0, s.in), end = Math.min(duration, s.out);
    if (!clips.length) {
      if ((cfg[s.id] || []).length && !process.env.ALLOW_NO_FOOTAGE) throw new Error(`footage missing for ${s.id}: ${cfg[s.id].map(c => c.file)}`);
      segs.push({ start, end, clip: null }); continue;
    }
    const step = (end - start) / clips.length;
    clips.forEach((c, k) => segs.push({ start: start + k * step, end: start + (k + 1) * step, clip: c }));
  }
  // make the segments tile 0..duration exactly
  segs.sort((a, b) => a.start - b.start); segs[0].start = 0;
  for (let i = 1; i < segs.length; i++) segs[i].start = segs[i - 1].end;
  segs[segs.length - 1].end = duration;

  const tmp = path.join(out, 'seg'); fs.mkdirSync(tmp, { recursive: true });
  const files = segs.map((s, i) => {
    const len = (s.end - s.start) + (i < segs.length - 1 ? XF : 0), f = path.join(tmp, `seg${i}.mp4`);
    const enc = ['-an', '-c:v', 'libx264', '-preset', 'medium', '-crf', '12', '-pix_fmt', 'yuv420p', '-r', String(OUT_FPS), '-t', len.toFixed(3), f];
    if (!s.clip) { ff(['-f', 'lavfi', '-i', `color=c=0x070b16:s=${W}x${H}:r=${OUT_FPS}`, ...enc]); return { f, len }; }
    const src = path.join(dir, s.clip.file), srcFps = eval(probe(src, 'stream=r_frame_rate'));
    // cover-crop with 10% headroom so the crop window can drift (slow camera move, no still-image zooming)
    const drift = s.clip.drift || 'up';
    const xE = drift === 'left' ? `(iw-${W})*(1-t/${len})` : drift === 'right' ? `(iw-${W})*t/${len}` : `(iw-${W})/2`;
    const yE = drift === 'up' ? `(ih-${H})*(1-t/${len})` : drift === 'down' ? `(ih-${H})*t/${len}` : `(ih-${H})/2`;
    const rate = srcFps >= 50 ? `fps=${OUT_FPS}` :                         // real 50/60p source: keep its motion
      `minterpolate=fps=${OUT_FPS}:mi_mode=mci:mc_mode=aobmc:me_mode=bidir:vsbmc=1`;   // 24-30p: motion-compensated, not duplicated
    ff(['-ss', String(s.clip.in || 0), '-i', src, '-vf',
      `scale=${Math.round(W * 1.1)}:${Math.round(H * 1.1)}:force_original_aspect_ratio=increase:flags=lanczos,` +
      `crop=${W}:${H}:'${xE}':'${yE}',${rate},${GRADE}${s.clip.vf ? ',' + s.clip.vf : ''}`, ...enc]);
    return { f, len };
  });
  // chain cross-dissolves
  const bg = path.join(out, 'bg.mp4');
  if (files.length === 1) { fs.copyFileSync(files[0].f, bg); return bg; }
  const args = files.flatMap(x => ['-i', x.f]);
  let fc = '', last = '[0:v]';
  for (let i = 1; i < files.length; i++) {
    const lbl = i === files.length - 1 ? '[v]' : `[x${i}]`;
    fc += `${last}[${i}:v]xfade=transition=fade:duration=${XF}:offset=${segs[i].start.toFixed(3)}${lbl};`;
    last = lbl;
  }
  ff([...args, '-filter_complex', fc.slice(0, -1), '-map', '[v]', '-c:v', 'libx264', '-preset', 'medium', '-crf', '12',
    '-pix_fmt', 'yuv420p', '-r', String(OUT_FPS), '-t', String(duration), bg]);
  fs.rmSync(tmp, { recursive: true });
  return bg;
}

(async () => {
  fs.mkdirSync(out, { recursive: true });
  const browser = await chromium.launch();
  const page = await browser.newPage({ viewport: { width: W, height: H }, deviceScaleFactor: 1 });
  await page.goto('file://' + path.join(dir, 'graphics.html') + '?render', { waitUntil: 'load' });
  await page.evaluate(async () => {           // load every glyph subset before the first frame
    document.querySelectorAll('.scene').forEach(s => s.style.opacity = 1);
    await document.fonts.ready; await new Promise(r => setTimeout(r, 800)); await document.fonts.ready;
    seek(0);
  });
  const { scenes, duration } = await page.evaluate(() => ({ scenes: window.SCENES, duration: window.DURATION }));
  const stage = await page.$('#stage');

  const shots = process.argv.indexOf('--shots');
  if (shots > -1) {
    const ts = process.argv[shots + 1].split(',').map(Number);
    const bg = fs.existsSync(path.join(out, 'bg.mp4')) ? path.join(out, 'bg.mp4') : null;
    for (const t of ts) {
      await page.evaluate(t => seek(t), t);
      const png = path.join(out, `g_${t}.png`);
      await stage.screenshot({ path: png, omitBackground: true });
      // preview over the real footage frame if built, else over a neutral dark plate
      const base = bg ? ['-ss', String(t), '-i', bg] : ['-f', 'lavfi', '-i', `gradients=s=${W}x${H}:c0=0x2a3242:c1=0x0d1018:x0=0:y0=0:x1=0:y1=${H}:d=1`];
      ff([...base, '-i', png, '-filter_complex', '[0:v][1:v]overlay', '-frames:v', '1', path.join(out, `shot_${t}.png`)]);
      fs.rmSync(png);
    }
    await browser.close(); return;
  }

  const bg = buildBackground(scenes, duration);
  const total = Math.round(duration * RFPS);
  const vOnly = path.join(out, 'video_only.mp4');
  const blend = RFPS >= 2 * OUT_FPS ? `tmix=frames=${RFPS / OUT_FPS}:weights='1 1',` : '';
  const enc = spawn('ffmpeg', ['-y', '-hide_banner', '-loglevel', 'error',
    '-i', bg, '-f', 'image2pipe', '-framerate', String(RFPS), '-c:v', 'png', '-i', '-',
    '-filter_complex',
    `[0:v]fps=${RFPS},scale=in_color_matrix=bt709:in_range=tv,format=gbrp[b];[1:v]format=rgba[o];` +
    `[b][o]overlay=format=gbrp:shortest=1,${blend}fps=${OUT_FPS},scale=out_color_matrix=bt709:out_range=tv:flags=accurate_rnd,format=yuv420p[v]`,
    '-map', '[v]', '-c:v', 'libx264', '-profile:v', 'high', '-level', '4.2', '-preset', 'slow',
    '-b:v', '20M', '-maxrate', '25M', '-bufsize', '40M', '-g', '120', '-r', String(OUT_FPS),
    '-colorspace', 'bt709', '-color_primaries', 'bt709', '-color_trc', 'bt709', '-color_range', 'tv',
    '-movflags', '+faststart', vOnly], { stdio: ['pipe', 'inherit', 'inherit'] });
  const done = new Promise((res, rej) => enc.on('close', c => c ? rej(new Error('ffmpeg exit ' + c)) : res()));
  const t0 = Date.now();
  for (let i = 0; i < total; i++) {
    await page.evaluate(t => seek(t), i / RFPS);
    const buf = await stage.screenshot({ omitBackground: true, type: 'png' });
    if (!enc.stdin.write(buf)) await new Promise(r => enc.stdin.once('drain', r));
    if (i % (RFPS * 5) === 0) console.log(`frame ${i}/${total}  ${((Date.now() - t0) / 1000).toFixed(0)}s`);
  }
  enc.stdin.end(); await done; await browser.close();
  mux();
  console.log('done');
})();
