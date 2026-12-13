import { assetRegistry } from "../../state/assetRegistry";
import { removeLayers } from "../../engine/svgBuilder";
import type { RootState } from "../../state/store";

/** Export-ready SVG for the current result: hidden layers excluded, no preview-only styling. */
export function currentExportSvg(state: RootState): string | null {
  const key = state.trace.resultKey;
  if (!key) return null;
  const cached = assetRegistry.traces.get(key);
  if (!cached) return null;
  return removeLayers(cached.svg, state.document.present.hiddenLayerIds);
}

const MAX_DIM = 16384;

export async function svgToPngBlob(svg: string, width: number, height: number, scale: number): Promise<Blob> {
  const w = Math.min(MAX_DIM, Math.round(width * scale));
  const h = Math.min(MAX_DIM, Math.round(height * scale));
  const url = URL.createObjectURL(new Blob([svg], { type: "image/svg+xml" }));
  try {
    const img = new Image();
    img.decoding = "async";
    await new Promise<void>((resolve, reject) => {
      img.onload = () => resolve();
      img.onerror = () => reject(new Error("The SVG couldn't be rendered to PNG."));
      img.src = url;
    });
    const canvas = document.createElement("canvas");
    canvas.width = w;
    canvas.height = h;
    const ctx = canvas.getContext("2d");
    if (!ctx) throw new Error("Canvas is not available.");
    ctx.drawImage(img, 0, 0, w, h);
    return await new Promise<Blob>((resolve, reject) => canvas.toBlob((b) => (b ? resolve(b) : reject(new Error("PNG encoding failed."))), "image/png"));
  } finally {
    URL.revokeObjectURL(url);
  }
}
