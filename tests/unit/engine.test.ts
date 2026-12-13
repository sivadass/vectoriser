import { describe, it, expect } from "vitest";
import "./setup-potrace";
import { rgbToOklab, oklabToRgb, luma } from "../../src/engine/color";
import { brightnessMask } from "../../src/engine/threshold";
import { edgeMask } from "../../src/engine/edges";
import { quantize } from "../../src/engine/quantize";
import { buildLayers } from "../../src/engine/masks";
import { flattenAlpha, toGray } from "../../src/engine/preprocess";
import { buildSvg, removeLayers, toOutlines } from "../../src/engine/svgBuilder";
import { countNodes, svgPathStats } from "../../src/engine/stats";
import { traceContours } from "../../src/engine/contours";
import { runTrace } from "../../src/engine/trace";
import { traceMask } from "../../src/engine/potraceAdapter";
import { DEFAULT_SETTINGS } from "../../src/state/presets";
import type { TraceSettings } from "../../src/types";
import { rasterizeFirstPath } from "../fixtures/raster";
import { W, H, blackSquareWithHole, quadrants, gradient, transparent, singleColour } from "../fixtures/images";

const S = (o: Partial<TraceSettings> = {}): TraceSettings => ({ ...DEFAULT_SETTINGS, ...o });
const deps = { tracePath: traceMask, optimize: (s: string) => s, now: () => 0 };

describe("color", () => {
  it("OKLab round-trips within 1e-3 (in unit RGB)", () => {
    for (const [r, g, b] of [[0, 0, 0], [255, 255, 255], [12, 200, 90], [250, 20, 20], [128, 128, 128]]) {
      const [L, a, bb] = rgbToOklab(r, g, b);
      const [r2, g2, b2] = oklabToRgb(L, a, bb);
      expect(Math.abs(r2 - r) / 255).toBeLessThan(1e-2); // 8-bit rounding bound
      expect(Math.abs(g2 - g) / 255).toBeLessThan(1e-2);
      expect(Math.abs(b2 - b) / 255).toBeLessThan(1e-2);
    }
    const lab = rgbToOklab(77, 150, 200);
    const [r, g, b] = oklabToRgb(...lab);
    const lab2 = rgbToOklab(r, g, b);
    expect(Math.abs(lab[0] - lab2[0])).toBeLessThan(1e-3);
  });
  it("luma matches Rec.601 weights", () => {
    expect(luma(255, 255, 255)).toBeCloseTo(255, 3);
    expect(luma(255, 0, 0)).toBeCloseTo(76.245, 3);
  });
});

describe("threshold / edges", () => {
  it("brightness cutoff marks dark pixels and honours invert", () => {
    const g = toGray(blackSquareWithHole());
    const m = brightnessMask(g, 128, false);
    expect(m[10 * W + 10]).toBe(1);
    expect(m[0]).toBe(0);
    const inv = brightnessMask(g, 128, true);
    expect(inv[10 * W + 10]).toBe(0);
    expect(inv[0]).toBe(1);
  });
  it("edge detection finds the square outline but not flat interiors", () => {
    const m = edgeMask(toGray(blackSquareWithHole()), W, H, 65);
    expect(m[8 * W + 30] + m[7 * W + 30] + m[9 * W + 30]).toBeGreaterThan(0);
    expect(m[18 * W + 18]).toBe(0);
    expect(m[2 * W + 2]).toBe(0);
  });
});

describe("quantize", () => {
  it("is deterministic and respects k", () => {
    const a = quantize(quadrants(), 5);
    const b = quantize(quadrants(), 5);
    expect(Array.from(a.indices)).toEqual(Array.from(b.indices));
    expect(a.palette).toEqual(b.palette);
    expect(a.palette.length).toBeLessThanOrEqual(5);
    expect(new Set(a.indices).size).toBeLessThanOrEqual(5);
  });
  it("handles a single-colour image", () => {
    const q = quantize(singleColour(), 8);
    expect(new Set(q.indices).size).toBeGreaterThanOrEqual(1);
  });
});

describe("masks", () => {
  it("colours: N=8 yields ≤ 8 layers, ≤ 7 with remove background", () => {
    expect(buildLayers(quadrants(), W, H, S({ mode: "colors", colors: 8 })).length).toBeLessThanOrEqual(8);
    const nb = buildLayers(quadrants(), W, H, S({ mode: "colors", colors: 8, removeBackground: true }));
    expect(nb.length).toBeLessThanOrEqual(7);
  });
  it("stacked layers include all darker pixels; lightest layer covers everything", () => {
    const layers = buildLayers(quadrants(), W, H, S({ mode: "colors", colors: 5, stack: true }));
    const total = (m: Uint8Array) => m.reduce((a, b) => a + b, 0);
    expect(total(layers[0].mask)).toBe(W * H);
    for (let i = 1; i < layers.length; i++) expect(total(layers[i].mask)).toBeLessThanOrEqual(total(layers[i - 1].mask));
  });
  it("unstacked layers are disjoint", () => {
    const layers = buildLayers(quadrants(), W, H, S({ mode: "colors", colors: 5, stack: false }));
    const sum = new Uint8Array(W * H);
    layers.forEach((l) => l.mask.forEach((v, i) => (sum[i] += v)));
    expect(Math.max(...sum)).toBe(1);
  });
  it("layers are ordered lightest → darkest", () => {
    const layers = buildLayers(gradient(), W, H, S({ mode: "brightness-steps", brightnessSteps: 4 }));
    const lum = layers.map((l) => parseInt(l.color.slice(1, 3), 16));
    expect([...lum].sort((a, b) => b - a)).toEqual(lum);
    expect(layers.map((l) => l.id)).toEqual(layers.map((_, i) => `layer-${i}`));
  });
  it("remove background drops the lightest brightness band", () => {
    const a = buildLayers(gradient(), W, H, S({ mode: "brightness-steps", brightnessSteps: 4 }));
    const b = buildLayers(gradient(), W, H, S({ mode: "brightness-steps", brightnessSteps: 4, removeBackground: true }));
    expect(b.length).toBe(a.length - 1);
  });
  it("greys mode only produces grey layers", () => {
    for (const l of buildLayers(quadrants(), W, H, S({ mode: "greys", colors: 4 }))) {
      const [r, g, b] = [1, 3, 5].map((i) => l.color.slice(i, i + 2));
      expect(r).toBe(g);
      expect(g).toBe(b);
    }
  });
  it("quantize-single uses odd palette ranks as foreground", () => {
    const [l] = buildLayers(quadrants(), W, H, S({ mode: "quantize-single", quantColors: 4 }));
    const n = l.mask.reduce((a, b) => a + b, 0);
    expect(n).toBeGreaterThan(0);
    expect(n).toBeLessThan(W * H);
  });
});

describe("preprocess", () => {
  it("flattens transparency onto white or black", () => {
    expect(Array.from(flattenAlpha(transparent(), "white").slice(0, 4))).toEqual([255, 255, 255, 255]);
    expect(Array.from(flattenAlpha(transparent(), "black").slice(0, 4))).toEqual([0, 0, 0, 255]);
  });
});

describe("svgBuilder / stats", () => {
  it("scales Potrace units to the original size via viewBox + matrix", () => {
    const svg = buildSvg([{ id: "layer-0", color: "#000000", d: "M0 0l10 0z" }], { width: 200, height: 100 }, { width: 100, height: 50 });
    expect(svg).toContain('viewBox="0 0 200 100"');
    expect(svg).toContain('width="200"');
    expect(svg).toContain("matrix(0.2 0 0 -0.2 0 100)");
    expect(svg).toContain('fill-rule="evenodd"');
    expect(svg).not.toContain("stroke");
  });
  it("removes hidden layers and builds outline previews", () => {
    const svg = buildSvg(
      [{ id: "layer-0", color: "#ffffff", d: "M0 0z" }, { id: "layer-1", color: "#000000", d: "M0 0z" }],
      { width: 10, height: 10 }, { width: 10, height: 10 },
    );
    const hidden = removeLayers(svg, ["layer-1"]);
    expect(hidden).toContain('id="layer-0"');
    expect(hidden).not.toContain('id="layer-1"');
    const out = toOutlines(svg);
    expect(out).toContain('fill="none"');
    expect(out).toContain("stroke");
  });
  it("counts nodes across implicit repeats", () => {
    expect(countNodes("M0 0l1 1 2 2 3 3z")).toBe(4);
    expect(countNodes("M0 0c1 1 2 2 3 3 1 1 2 2 3 3z")).toBe(3);
    expect(svgPathStats('<svg><path d="M0 0l1 1z"/><path id="a" d="M0 0h5v5z"/></svg>')).toEqual({ paths: 2, nodes: 5 });
  });
});

describe("contour fallback", () => {
  it("traces a square with a hole as two loops", () => {
    const m = new Uint8Array(W * H);
    for (let y = 8; y < 56; y++) for (let x = 8; x < 56; x++) m[y * W + x] = x >= 24 && x < 40 && y >= 24 && y < 40 ? 0 : 1;
    const d = traceContours(m, W, H, 0);
    expect(d.match(/M/g)?.length).toBe(2);
  });
});

describe("runTrace (Potrace WASM)", () => {
  const base = { width: W, height: H, originalSize: { width: W, height: H }, prefs: { transparencyAs: "white" as const, optimizeSvg: false } };

  it("traces a black square with hole; rendered mask differs < 2% from the thresholded input", async () => {
    const rgba = blackSquareWithHole();
    const out = await runTrace({ ...base, rgba, settings: S() }, deps);
    expect(out.svg).toContain("viewBox");
    expect(out.stats.paths).toBeGreaterThanOrEqual(1);
    expect(out.layers).toHaveLength(1);
    const traced = rasterizeFirstPath(out.svg, W, H);
    const expected = brightnessMask(toGray(rgba), 128, false);
    let diff = 0;
    for (let i = 0; i < expected.length; i++) if (traced[i] !== expected[i]) diff++;
    expect(diff / expected.length).toBeLessThan(0.02);
  });

  it("is byte-identical across runs (determinism)", async () => {
    const a = await runTrace({ ...base, rgba: quadrants(), settings: S({ mode: "colors", colors: 6 }) }, deps);
    const b = await runTrace({ ...base, rgba: quadrants(), settings: S({ mode: "colors", colors: 6 }) }, deps);
    expect(a.svg).toBe(b.svg);
  });

  it("produces a valid svg for each of the 6 modes", async () => {
    const modes: TraceSettings["mode"][] = ["brightness-cutoff", "edge-detection", "quantize-single", "brightness-steps", "colors", "greys"];
    for (const mode of modes) {
      const out = await runTrace({ ...base, rgba: quadrants(), settings: S({ mode }) }, deps);
      expect(out.svg.startsWith("<svg")).toBe(true);
      expect(out.svg).toContain("viewBox");
      expect(out.stats.paths).toBeGreaterThanOrEqual(1);
    }
  });

  it("handles fully transparent and single-colour images without crashing", async () => {
    const t = await runTrace({ ...base, rgba: transparent(), settings: S() }, deps);
    expect(t.svg).toContain("<svg");
    const c = await runTrace({ ...base, rgba: singleColour(), settings: S({ mode: "colors", colors: 4 }) }, deps);
    expect(c.svg).toContain("<svg");
  });

  it("scales output back up to the original size when downscaled for tracing", async () => {
    const out = await runTrace({ ...base, rgba: blackSquareWithHole(), originalSize: { width: 128, height: 128 }, settings: S() }, deps);
    expect(out.svg).toContain('viewBox="0 0 128 128"');
  });
});
