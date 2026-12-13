import type { TraceSettings } from "../types";

export const DEFAULT_SETTINGS: TraceSettings = {
  mode: "brightness-cutoff",
  threshold: 128,
  invert: false,
  edgeThreshold: 65,
  quantColors: 8,
  brightnessSteps: 4,
  colors: 8,
  smooth: true,
  stack: true,
  removeBackground: false,
  speckles: 2,
  cornerSmooth: 1,
  optimizePaths: true,
  optTolerance: 0.2,
  turnPolicy: "minority",
};

export type PresetId = "logo" | "line-art" | "colour" | "posterized";

export const PRESETS: { id: PresetId; label: string; settings: TraceSettings }[] = [
  { id: "logo", label: "Logo (B/W)", settings: { ...DEFAULT_SETTINGS, mode: "brightness-cutoff", threshold: 128, speckles: 2 } },
  { id: "line-art", label: "Line art scan", settings: { ...DEFAULT_SETTINGS, mode: "brightness-cutoff", threshold: 150, speckles: 4, cornerSmooth: 0.8 } },
  { id: "colour", label: "Colour illustration (8 colours)", settings: { ...DEFAULT_SETTINGS, mode: "colors", colors: 8, smooth: true, stack: true, speckles: 4 } },
  { id: "posterized", label: "Posterized photo (16 colours)", settings: { ...DEFAULT_SETTINGS, mode: "colors", colors: 16, smooth: true, stack: true, speckles: 6 } },
];

export const FIELD_LABELS: Record<keyof TraceSettings, string> = {
  mode: "Mode",
  threshold: "Threshold",
  invert: "Invert image",
  edgeThreshold: "Edge threshold",
  quantColors: "Colours",
  brightnessSteps: "Scans",
  colors: "Colours",
  smooth: "Smooth",
  stack: "Stack scans",
  removeBackground: "Remove background",
  speckles: "Speckles",
  cornerSmooth: "Smooth corners",
  optimizePaths: "Optimize paths",
  optTolerance: "Optimize tolerance",
  turnPolicy: "Turn policy",
};

export const MODE_LABELS: Record<TraceSettings["mode"], string> = {
  "brightness-cutoff": "Brightness cutoff",
  "edge-detection": "Edge detection",
  "quantize-single": "Colour quantization",
  "brightness-steps": "Brightness steps",
  colors: "Colours",
  greys: "Greys",
};

export const MODE_GROUPS = {
  single: ["brightness-cutoff", "edge-detection", "quantize-single"],
  multiple: ["brightness-steps", "colors", "greys"],
} as const;

export function isMultiple(mode: TraceSettings["mode"]): boolean {
  return (MODE_GROUPS.multiple as readonly string[]).includes(mode);
}

export function formatValue(v: unknown): string {
  if (typeof v === "boolean") return v ? "on" : "off";
  if (typeof v === "number") return Number.isInteger(v) ? String(v) : v.toFixed(2);
  return String(v);
}
