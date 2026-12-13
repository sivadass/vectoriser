// The ONLY file that imports the Potrace library. All option-name mapping lives here.
import type { TurnPolicy } from "../types";
import { traceContours } from "./contours";

export type PotraceOptions = {
  speckles: number;
  cornerSmooth: number;
  optimizePaths: boolean;
  optTolerance: number;
  turnPolicy: TurnPolicy;
};

export type PathResult = {
  /** Path data in Potrace units: 0.1 px, y axis pointing up. */
  d: string;
  /** True when the pure-JS fallback was used. */
  compat: boolean;
};

// esm-potrace-wasm turnpolicy enum (potrace.h): BLACK=0, WHITE=1, LEFT=2, RIGHT=3, MINORITY=4, MAJORITY=5, RANDOM=6
const TURN_POLICY: Record<TurnPolicy, number> = {
  black: 0, white: 1, left: 2, right: 3, minority: 4, majority: 5, random: 6,
};

type PotraceModule = typeof import("esm-potrace-wasm");
let modulePromise: Promise<PotraceModule> | null = null;

async function loadModule(): Promise<PotraceModule> {
  if (!modulePromise) {
    modulePromise = (async () => {
      const mod = await import("esm-potrace-wasm");
      await mod.init();
      return mod;
    })();
    modulePromise.catch(() => { modulePromise = null; });
  }
  return modulePromise;
}

export function wasmAvailable(): boolean {
  return typeof WebAssembly !== "undefined" && typeof WebAssembly.instantiate === "function";
}

/** Traces a binary mask (1 = foreground) to path data. */
export async function traceMask(mask: Uint8Array, w: number, h: number, o: PotraceOptions): Promise<PathResult> {
  if (!wasmAvailable()) {
    return { d: traceContours(mask, w, h, o.speckles), compat: true };
  }
  const mod = await loadModule();
  const data = new Uint8ClampedArray(w * h * 4);
  for (let i = 0; i < mask.length; i++) {
    const v = mask[i] ? 0 : 255;
    data[i * 4] = v; data[i * 4 + 1] = v; data[i * 4 + 2] = v; data[i * 4 + 3] = 255;
  }
  const parts = await mod.potrace(
    { data, width: w, height: h } as unknown as ImageData,
    {
      turdsize: o.speckles,
      turnpolicy: TURN_POLICY[o.turnPolicy],
      alphamax: o.cornerSmooth,
      opticurve: o.optimizePaths ? 1 : 0,
      opttolerance: o.optTolerance,
      pathonly: true,
      extractcolors: false,
    },
  );
  return { d: parts.join(""), compat: false };
}
