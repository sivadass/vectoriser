import { luma } from "./color";

/** Composite RGBA onto an opaque background; returns a new RGBA buffer (alpha = 255). */
export function flattenAlpha(rgba: Uint8ClampedArray, background: "white" | "black"): Uint8ClampedArray {
  const out = new Uint8ClampedArray(rgba.length);
  const bg = background === "white" ? 255 : 0;
  for (let i = 0; i < rgba.length; i += 4) {
    const a = rgba[i + 3] / 255;
    out[i] = rgba[i] * a + bg * (1 - a);
    out[i + 1] = rgba[i + 1] * a + bg * (1 - a);
    out[i + 2] = rgba[i + 2] * a + bg * (1 - a);
    out[i + 3] = 255;
  }
  return out;
}

export function toGray(rgba: Uint8ClampedArray): Float32Array {
  const n = rgba.length / 4;
  const g = new Float32Array(n);
  for (let i = 0; i < n; i++) g[i] = luma(rgba[i * 4], rgba[i * 4 + 1], rgba[i * 4 + 2]);
  return g;
}

function gaussianKernel(sigma: number): Float32Array {
  const radius = Math.max(1, Math.ceil(sigma * 3));
  const k = new Float32Array(radius * 2 + 1);
  let sum = 0;
  for (let i = -radius; i <= radius; i++) {
    const v = Math.exp(-(i * i) / (2 * sigma * sigma));
    k[i + radius] = v;
    sum += v;
  }
  for (let i = 0; i < k.length; i++) k[i] /= sum;
  return k;
}

/** Separable Gaussian blur of a single channel (edge-clamped). */
export function blurChannel(src: Float32Array, w: number, h: number, sigma: number): Float32Array {
  const k = gaussianKernel(sigma);
  const r = (k.length - 1) / 2;
  const tmp = new Float32Array(src.length);
  const out = new Float32Array(src.length);
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      let acc = 0;
      for (let i = -r; i <= r; i++) {
        const xx = Math.min(w - 1, Math.max(0, x + i));
        acc += src[y * w + xx] * k[i + r];
      }
      tmp[y * w + x] = acc;
    }
  }
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      let acc = 0;
      for (let i = -r; i <= r; i++) {
        const yy = Math.min(h - 1, Math.max(0, y + i));
        acc += tmp[yy * w + x] * k[i + r];
      }
      out[y * w + x] = acc;
    }
  }
  return out;
}

/** Blur an RGBA image (colour channels only); alpha stays 255. */
export function blurRgba(rgba: Uint8ClampedArray, w: number, h: number, sigma: number): Uint8ClampedArray {
  const n = w * h;
  const out = new Uint8ClampedArray(rgba.length);
  for (let c = 0; c < 3; c++) {
    const ch = new Float32Array(n);
    for (let i = 0; i < n; i++) ch[i] = rgba[i * 4 + c];
    const b = blurChannel(ch, w, h, sigma);
    for (let i = 0; i < n; i++) out[i * 4 + c] = b[i];
  }
  for (let i = 0; i < n; i++) out[i * 4 + 3] = 255;
  return out;
}
