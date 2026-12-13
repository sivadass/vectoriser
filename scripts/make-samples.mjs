// Generates the three original sample images (public/samples/*.png). Pure Node, no dependencies.
import { deflateSync } from "node:zlib";
import { writeFileSync, mkdirSync } from "node:fs";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";

const out = join(dirname(fileURLToPath(import.meta.url)), "../public/samples");
mkdirSync(out, { recursive: true });

function crc32(buf) {
  let c, crc = ~0;
  for (let n = 0; n < buf.length; n++) {
    c = (crc ^ buf[n]) & 0xff;
    for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    crc = (crc >>> 8) ^ c;
  }
  return ~crc >>> 0;
}
function chunk(type, data) {
  const len = Buffer.alloc(4); len.writeUInt32BE(data.length);
  const td = Buffer.concat([Buffer.from(type), data]);
  const crc = Buffer.alloc(4); crc.writeUInt32BE(crc32(td));
  return Buffer.concat([len, td, crc]);
}
function png(w, h, rgba) {
  const raw = Buffer.alloc((w * 4 + 1) * h);
  for (let y = 0; y < h; y++) { raw[y * (w * 4 + 1)] = 0; rgba.copy(raw, y * (w * 4 + 1) + 1, y * w * 4, (y + 1) * w * 4); }
  const ihdr = Buffer.alloc(13); ihdr.writeUInt32BE(w, 0); ihdr.writeUInt32BE(h, 4); ihdr[8] = 8; ihdr[9] = 6;
  return Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk("IHDR", ihdr), chunk("IDAT", deflateSync(raw)), chunk("IEND", Buffer.alloc(0))]);
}
function render(w, h, fn) {
  const b = Buffer.alloc(w * h * 4);
  const SS = 3; // supersampling for smooth edges
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    let r = 0, g = 0, bl = 0;
    for (let sy = 0; sy < SS; sy++) for (let sx = 0; sx < SS; sx++) {
      const c = fn(x + (sx + 0.5) / SS, y + (sy + 0.5) / SS);
      r += c[0]; g += c[1]; bl += c[2];
    }
    const i = (y * w + x) * 4;
    b[i] = r / SS ** 2; b[i + 1] = g / SS ** 2; b[i + 2] = bl / SS ** 2; b[i + 3] = 255;
  }
  return b;
}
const W = [255, 255, 255], K = [20, 20, 24];
const dist = (x, y, cx, cy) => Math.hypot(x - cx, y - cy);

// 1. Logo: black ring + diamond + bars (strict B/W)
writeFileSync(join(out, "logo.png"), png(480, 480, render(480, 480, (x, y) => {
  const d = dist(x, y, 240, 240);
  if (d < 200 && d > 150) return K;
  if (Math.abs(x - 240) + Math.abs(y - 240) < 100 && Math.abs(x - 240) + Math.abs(y - 240) > 55) return K;
  if (d < 28) return K;
  if (y > 395 && y < 420 && x > 120 && x < 360) return K;
  return W;
})));

// 2. Line art scan: hand-drawn-looking wavy lines + spiral, light paper with noise
let seed = 7; const rnd = () => ((seed = (seed * 1664525 + 1013904223) >>> 0) / 4294967296);
const noise = new Float32Array(520 * 360).map(() => rnd() * 18);
writeFileSync(join(out, "line-art.png"), png(520, 360, render(520, 360, (x, y) => {
  const n = noise[Math.floor(y) * 520 + Math.floor(x)];
  let ink = 0;
  for (let k = 0; k < 4; k++) {
    const yy = 70 + k * 55 + Math.sin(x / 38 + k) * 14;
    if (Math.abs(y - yy) < 2.2) ink = 1;
  }
  const dx = x - 390, dy = y - 190, r = Math.hypot(dx, dy), a = Math.atan2(dy, dx);
  if (r < 110 && Math.abs(((r - a * 6 + 600) % 22) - 11) < 2.3 && r > 6) ink = 1;
  if (Math.abs(x - 110) + Math.abs(y - 300) < 40 && Math.abs(x - 110) + Math.abs(y - 300) > 35) ink = 1;
  const paper = 238 - n;
  return ink ? [40 + n, 38 + n, 44 + n] : [paper, paper - 3, paper - 10];
})));

// 3. Colour illustration: sunset over hills with a sun and sky bands
writeFileSync(join(out, "illustration.png"), png(560, 400, render(560, 400, (x, y) => {
  const hill1 = 290 + Math.sin(x / 70) * 28;
  const hill2 = 330 + Math.sin(x / 50 + 2) * 20;
  if (y > hill2) return [34, 82, 64];
  if (y > hill1) return [62, 128, 84];
  if (dist(x, y, 380, 200) < 62) return [255, 214, 79];
  if (dist(x, y, 380, 200) < 80) return [255, 168, 92];
  const t = y / 300;
  if (y < 300) {
    if (t < 0.25) return [58, 74, 148];
    if (t < 0.5) return [150, 98, 168];
    if (t < 0.75) return [240, 120, 120];
    return [252, 178, 120];
  }
  return [252, 178, 120];
})));
process.stdout.write("samples written\n");
