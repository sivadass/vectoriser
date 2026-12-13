import { luma, toHex } from "./color";
import { brightnessMask } from "./threshold";
import { edgeMask } from "./edges";
import { quantize } from "./quantize";
import { blurChannel, blurRgba, toGray } from "./preprocess";
import type { TraceSettings } from "../types";

export type MaskLayer = {
  id: string;
  color: string;
  /** 1 = foreground (traced), 0 = background. */
  mask: Uint8Array;
  /** Share of image pixels that belong to this layer (own pixels, not the stacked mask). */
  pixelPercent: number;
};

function count(mask: Uint8Array): number {
  let c = 0;
  for (let i = 0; i < mask.length; i++) c += mask[i];
  return c;
}

const round2 = (n: number) => Math.round(n * 100) / 100;

/**
 * Builds the layers to trace from an opaque RGBA image according to the mode.
 * Multiple-scan layers are ordered lightest (bottom, index 0) → darkest (top).
 */
export function buildLayers(rgba: Uint8ClampedArray, w: number, h: number, s: TraceSettings): MaskLayer[] {
  const n = w * h;
  switch (s.mode) {
    case "brightness-cutoff": {
      const mask = brightnessMask(toGray(rgba), s.threshold, s.invert);
      return [{ id: "layer-0", color: "#000000", mask, pixelPercent: round2((count(mask) / n) * 100) }];
    }
    case "edge-detection": {
      const mask = edgeMask(toGray(rgba), w, h, s.edgeThreshold);
      return [{ id: "layer-0", color: "#000000", mask, pixelPercent: round2((count(mask) / n) * 100) }];
    }
    case "quantize-single": {
      const { palette, indices } = quantize(rgba, s.quantColors);
      // Sort darkest → lightest so that "odd index = foreground" is deterministic.
      const order = palette.map((_, i) => i).sort((a, b) => luma(...palette[a]) - luma(...palette[b]) || a - b);
      const rank = new Int32Array(palette.length);
      order.forEach((pi, r) => (rank[pi] = r));
      const mask = new Uint8Array(n);
      for (let i = 0; i < n; i++) mask[i] = rank[indices[i]] % 2 === 1 ? 1 : 0;
      return [{ id: "layer-0", color: "#000000", mask, pixelPercent: round2((count(mask) / n) * 100) }];
    }
    case "brightness-steps": {
      const steps = s.brightnessSteps;
      let gray = toGray(rgba);
      if (s.smooth) gray = blurChannel(gray, w, h, 1);
      const band = new Uint8Array(n);
      const counts = new Int32Array(steps);
      for (let i = 0; i < n; i++) {
        const b = Math.min(steps - 1, Math.max(0, Math.floor((gray[i] * steps) / 256)));
        band[i] = b;
        counts[b]++;
      }
      const layers: MaskLayer[] = [];
      for (let b = steps - 1; b >= 0; b--) {
        if (!counts[b]) continue;
        const mask = new Uint8Array(n);
        for (let i = 0; i < n; i++) mask[i] = (s.stack ? band[i] <= b : band[i] === b) ? 1 : 0;
        const g = Math.round(((b + 0.5) * 255) / steps);
        layers.push({ id: "", color: toHex(g, g, g), mask, pixelPercent: round2((counts[b] / n) * 100) });
      }
      return finalize(layers, s);
    }
    case "colors":
    case "greys": {
      let src = s.smooth ? blurRgba(rgba, w, h, 1) : rgba;
      if (s.mode === "greys") {
        const g = new Uint8ClampedArray(src.length);
        for (let i = 0; i < n; i++) {
          const y = luma(src[i * 4], src[i * 4 + 1], src[i * 4 + 2]);
          g[i * 4] = g[i * 4 + 1] = g[i * 4 + 2] = y;
          g[i * 4 + 3] = 255;
        }
        src = g;
      }
      const { palette, indices } = quantize(src, s.colors);
      const counts = new Int32Array(palette.length);
      for (let i = 0; i < n; i++) counts[indices[i]]++;
      // lightest → darkest
      const order = palette
        .map((_, i) => i)
        .filter((i) => counts[i] > 0)
        .sort((a, b) => luma(...palette[b]) - luma(...palette[a]) || a - b);
      const rank = new Int32Array(palette.length).fill(-1);
      order.forEach((pi, r) => (rank[pi] = r));
      const layers: MaskLayer[] = order.map((pi, r) => {
        const mask = new Uint8Array(n);
        for (let i = 0; i < n; i++) {
          const rk = rank[indices[i]];
          mask[i] = (s.stack ? rk >= r : rk === r) ? 1 : 0;
        }
        const [R, G, B] = palette[pi];
        return { id: "", color: toHex(R, G, B), mask, pixelPercent: round2((counts[pi] / n) * 100) };
      });
      return finalize(layers, s);
    }
  }
}

/** Drops the background (lightest) layer if requested and assigns stable ids. */
function finalize(layers: MaskLayer[], s: TraceSettings): MaskLayer[] {
  const kept = s.removeBackground && layers.length > 1 ? layers.slice(1) : layers;
  return kept.map((l, i) => ({ ...l, id: `layer-${i}` }));
}
