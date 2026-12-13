import { blurChannel } from "./preprocess";

/**
 * Simplified Canny: Gaussian blur (σ≈1) → Sobel magnitude → non-maximum suppression →
 * hysteresis. `high` is the threshold (0–255), low = 0.5 × high. Returns 1 for edge pixels.
 */
export function edgeMask(gray: Float32Array, w: number, h: number, high: number): Uint8Array {
  const low = high * 0.5;
  const b = blurChannel(gray, w, h, 1);
  const mag = new Float32Array(w * h);
  const dir = new Uint8Array(w * h); // 0: horizontal grad, 1: 45°, 2: vertical, 3: 135°
  const at = (x: number, y: number) => b[Math.min(h - 1, Math.max(0, y)) * w + Math.min(w - 1, Math.max(0, x))];
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const gx = -at(x - 1, y - 1) - 2 * at(x - 1, y) - at(x - 1, y + 1) + at(x + 1, y - 1) + 2 * at(x + 1, y) + at(x + 1, y + 1);
      const gy = -at(x - 1, y - 1) - 2 * at(x, y - 1) - at(x + 1, y - 1) + at(x - 1, y + 1) + 2 * at(x, y + 1) + at(x + 1, y + 1);
      const i = y * w + x;
      mag[i] = Math.hypot(gx, gy) / 4; // normalise so a full 0→255 step ≈ 255
      let ang = (Math.atan2(gy, gx) * 180) / Math.PI;
      if (ang < 0) ang += 180;
      dir[i] = ang < 22.5 || ang >= 157.5 ? 0 : ang < 67.5 ? 1 : ang < 112.5 ? 2 : 3;
    }
  }
  const nms = new Float32Array(w * h);
  for (let y = 1; y < h - 1; y++) {
    for (let x = 1; x < w - 1; x++) {
      const i = y * w + x;
      const d = dir[i];
      const [dx, dy] = d === 0 ? [1, 0] : d === 1 ? [1, 1] : d === 2 ? [0, 1] : [1, -1];
      const m = mag[i];
      if (m >= mag[(y + dy) * w + x + dx] && m >= mag[(y - dy) * w + x - dx]) nms[i] = m;
    }
  }
  const out = new Uint8Array(w * h);
  const stack: number[] = [];
  for (let i = 0; i < nms.length; i++) {
    if (nms[i] >= high) {
      out[i] = 1;
      stack.push(i);
    }
  }
  while (stack.length) {
    const i = stack.pop() as number;
    const x = i % w, y = (i / w) | 0;
    for (let dy = -1; dy <= 1; dy++) {
      for (let dx = -1; dx <= 1; dx++) {
        const xx = x + dx, yy = y + dy;
        if (xx < 0 || yy < 0 || xx >= w || yy >= h) continue;
        const j = yy * w + xx;
        if (!out[j] && nms[j] >= low) {
          out[j] = 1;
          stack.push(j);
        }
      }
    }
  }
  return out;
}
