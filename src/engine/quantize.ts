import { rgbToOklab, oklabToRgb } from "./color";

/** Deterministic PRNG (mulberry32). */
export function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export type Quantized = {
  /** Palette as sRGB triplets (index → [r,g,b]). */
  palette: [number, number, number][];
  /** Palette index per pixel. */
  indices: Uint8Array;
};

const MAX_TRAIN = 100_000;
const MAX_ITER = 20;
const SEED = 0x5eed;

/**
 * k-means in OKLab with k-means++ seeding (fixed seed → deterministic).
 * Trains on ≤100k sampled pixels, then assigns every pixel to its nearest centroid.
 */
export function quantize(rgba: Uint8ClampedArray, k: number): Quantized {
  const n = rgba.length / 4;
  const lab = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) {
    const [L, a, b] = rgbToOklab(rgba[i * 4], rgba[i * 4 + 1], rgba[i * 4 + 2]);
    lab[i * 3] = L;
    lab[i * 3 + 1] = a;
    lab[i * 3 + 2] = b;
  }
  const stride = Math.max(1, Math.ceil(n / MAX_TRAIN));
  const sample: number[] = [];
  for (let i = 0; i < n; i += stride) sample.push(i);
  const m = sample.length;
  const rand = mulberry32(SEED);

  const dist2 = (i: number, c: Float64Array, ci: number) => {
    const dL = lab[i * 3] - c[ci * 3], da = lab[i * 3 + 1] - c[ci * 3 + 1], db = lab[i * 3 + 2] - c[ci * 3 + 2];
    return dL * dL + da * da + db * db;
  };

  const kk = Math.max(1, Math.min(k, m));
  const cent = new Float64Array(kk * 3);
  const setCent = (ci: number, i: number) => {
    cent[ci * 3] = lab[i * 3];
    cent[ci * 3 + 1] = lab[i * 3 + 1];
    cent[ci * 3 + 2] = lab[i * 3 + 2];
  };
  setCent(0, sample[Math.floor(rand() * m)]);
  const minD = new Float64Array(m).fill(Infinity);
  for (let c = 1; c < kk; c++) {
    let total = 0;
    for (let s = 0; s < m; s++) {
      const d = dist2(sample[s], cent, c - 1);
      if (d < minD[s]) minD[s] = d;
      total += minD[s];
    }
    if (total <= 0) {
      // Fewer distinct colours than k: duplicate the last centroid (merged later).
      setCent(c, sample[Math.floor(rand() * m)]);
      continue;
    }
    let r = rand() * total;
    let pick = m - 1;
    for (let s = 0; s < m; s++) {
      r -= minD[s];
      if (r <= 0) { pick = s; break; }
    }
    setCent(c, sample[pick]);
  }

  const assign = new Int32Array(m);
  for (let iter = 0; iter < MAX_ITER; iter++) {
    const sums = new Float64Array(kk * 3);
    const counts = new Int32Array(kk);
    for (let s = 0; s < m; s++) {
      let best = 0, bd = Infinity;
      for (let c = 0; c < kk; c++) {
        const d = dist2(sample[s], cent, c);
        if (d < bd) { bd = d; best = c; }
      }
      assign[s] = best;
      counts[best]++;
      sums[best * 3] += lab[sample[s] * 3];
      sums[best * 3 + 1] += lab[sample[s] * 3 + 1];
      sums[best * 3 + 2] += lab[sample[s] * 3 + 2];
    }
    let moved = 0;
    for (let c = 0; c < kk; c++) {
      if (!counts[c]) continue;
      const nl = sums[c * 3] / counts[c], na = sums[c * 3 + 1] / counts[c], nb = sums[c * 3 + 2] / counts[c];
      // 0.5 on the 0–255 scale ≈ 0.5/255 in OKLab lightness units.
      moved = Math.max(moved, Math.hypot(nl - cent[c * 3], na - cent[c * 3 + 1], nb - cent[c * 3 + 2]) * 255);
      cent[c * 3] = nl; cent[c * 3 + 1] = na; cent[c * 3 + 2] = nb;
    }
    if (moved < 0.5) break;
  }

  const indices = new Uint8Array(n);
  for (let i = 0; i < n; i++) {
    let best = 0, bd = Infinity;
    for (let c = 0; c < kk; c++) {
      const d = dist2(i, cent, c);
      if (d < bd) { bd = d; best = c; }
    }
    indices[i] = best;
  }
  const palette: [number, number, number][] = [];
  for (let c = 0; c < kk; c++) palette.push(oklabToRgb(cent[c * 3], cent[c * 3 + 1], cent[c * 3 + 2]));
  return { palette, indices };
}
