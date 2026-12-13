export type ScanMode =
  | "brightness-cutoff"
  | "edge-detection"
  | "quantize-single"
  | "brightness-steps"
  | "colors"
  | "greys";

export type ScanGroup = "single" | "multiple";

export type TurnPolicy = "black" | "white" | "left" | "right" | "minority" | "majority" | "random";

export type TraceSettings = {
  mode: ScanMode;
  /** Brightness cutoff threshold 0–255. */
  threshold: number;
  invert: boolean;
  /** Edge detection high threshold 0–255. */
  edgeThreshold: number;
  /** Colour count for single-scan quantization (2–64). */
  quantColors: number;
  /** Band count for multiple-scan brightness steps (2–64). */
  brightnessSteps: number;
  /** Colour count for multiple-scan colours / greys (2–64). */
  colors: number;
  smooth: boolean;
  stack: boolean;
  removeBackground: boolean;
  speckles: number;
  cornerSmooth: number;
  optimizePaths: boolean;
  optTolerance: number;
  turnPolicy: TurnPolicy;
};

export type TransparencyAs = "white" | "black";

export type ErrorCode =
  | "unsupported-file"
  | "file-too-large"
  | "decode-failed"
  | "wasm-failed"
  | "worker-crash"
  | "trace-failed"
  | "storage-full";

export type LayerInfo = { id: string; color: string; pixelPercent: number };
export type TraceStats = { paths: number; nodes: number; bytes: number; ms: number };

export type TraceRequest = {
  jobId: number;
  imageKey: string;
  originalSize: { width: number; height: number };
  settings: TraceSettings;
  prefs: { transparencyAs: TransparencyAs; optimizeSvg: boolean };
};

export type TraceResponse =
  | { jobId: number; ok: true; svg: string; layers: LayerInfo[]; stats: TraceStats; compat: boolean }
  | { jobId: number; ok: false; error: { code: ErrorCode; message: string } };

export type WorkerIn =
  | { type: "setImage"; imageKey: string; width: number; height: number; rgba: ArrayBuffer }
  | { type: "trace"; request: TraceRequest };

export type WorkerOut = { type: "result"; response: TraceResponse } | { type: "ready" };
