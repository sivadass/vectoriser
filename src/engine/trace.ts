import type { LayerInfo, TraceSettings, TraceStats, TransparencyAs } from "../types";
import { buildLayers } from "./masks";
import { flattenAlpha } from "./preprocess";
import { buildSvg, withComment } from "./svgBuilder";
import { svgPathStats } from "./stats";
import type { PathResult, PotraceOptions } from "./potraceAdapter";

export type TraceDeps = {
  tracePath: (mask: Uint8Array, w: number, h: number, o: PotraceOptions) => Promise<PathResult>;
  optimize: (svg: string) => string;
  now: () => number;
};

export type TraceInput = {
  rgba: Uint8ClampedArray;
  width: number;
  height: number;
  originalSize: { width: number; height: number };
  settings: TraceSettings;
  prefs: { transparencyAs: TransparencyAs; optimizeSvg: boolean };
};

export type TraceOutput = { svg: string; layers: LayerInfo[]; stats: TraceStats; compat: boolean };

/** Full pipeline: flatten → masks → trace each layer → SVG → optional SVGO → stats. Deterministic. */
export async function runTrace(input: TraceInput, deps: TraceDeps): Promise<TraceOutput> {
  const t0 = deps.now();
  const { width, height, settings } = input;
  const flat = flattenAlpha(input.rgba, input.prefs.transparencyAs);
  const masks = buildLayers(flat, width, height, settings);
  const opts: PotraceOptions = {
    speckles: settings.speckles,
    cornerSmooth: settings.cornerSmooth,
    optimizePaths: settings.optimizePaths,
    optTolerance: settings.optTolerance,
    turnPolicy: settings.turnPolicy,
  };
  let compat = false;
  const built = [];
  for (const layer of masks) {
    const r = await deps.tracePath(layer.mask, width, height, opts);
    compat = compat || r.compat;
    built.push({ id: layer.id, color: layer.color, d: r.d });
  }
  let svg = buildSvg(built, input.originalSize, { width, height });
  if (input.prefs.optimizeSvg) svg = deps.optimize(svg);
  svg = withComment(svg);
  const { paths, nodes } = svgPathStats(svg);
  const layers: LayerInfo[] = masks.map((l) => ({ id: l.id, color: l.color, pixelPercent: l.pixelPercent }));
  const bytes = new TextEncoder().encode(svg).length;
  return { svg, layers, stats: { paths, nodes, bytes, ms: Math.round(deps.now() - t0) }, compat };
}
