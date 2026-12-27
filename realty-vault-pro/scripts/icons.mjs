// PWA 아이콘 생성: node scripts/icons.mjs
import sharp from "sharp";
const svg = (pad, r) => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512"><rect width="512" height="512" rx="${r}" fill="#0a1120"/><g transform="translate(256 256) scale(${pad}) translate(-256 -256)" fill="none" stroke="#d8b46a" stroke-width="26" stroke-linejoin="miter"><path d="M112 400V212L256 112l144 100v188z"/><path d="M196 400V292M256 400V236M316 400V268"/></g></svg>`;
const out = [["icon-192", 192, 1, 96], ["icon-512", 512, 1, 96], ["icon-maskable-512", 512, 0.74, 0], ["apple-touch-icon", 180, 0.86, 0]];
for (const [n, s, p, r] of out) await sharp(Buffer.from(svg(p, r))).resize(s, s).png().toFile(`public/${n}.png`);
