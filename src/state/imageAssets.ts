import { assetRegistry } from "./assetRegistry";
import { hashBytes } from "../utils/hash";
import type { ErrorCode } from "../types";

export const MAX_FILE_BYTES = 25 * 1024 * 1024;
const ACCEPTED = ["image/png", "image/jpeg", "image/webp", "image/gif", "image/bmp"];

export class ImageError extends Error {
  constructor(public code: ErrorCode, message: string) { super(message); }
}

export function validateFile(file: File): void {
  if (file.type === "image/svg+xml" || /\.svg$/i.test(file.name)) {
    throw new ImageError("unsupported-file", "SVG files can't be traced — it's already a vector. Please choose a PNG, JPEG, WebP, GIF or BMP.");
  }
  if (!ACCEPTED.includes(file.type) && !/\.(png|jpe?g|webp|gif|bmp)$/i.test(file.name)) {
    throw new ImageError("unsupported-file", "Unsupported file type. Please choose a PNG, JPEG, WebP, GIF or BMP image.");
  }
  if (file.size > MAX_FILE_BYTES) {
    throw new ImageError("file-too-large", "This file is larger than 25 MB.");
  }
}

export type DecodedImage = { imageId: string; bitmap: ImageBitmap; url: string; fileName: string; width: number; height: number };

export async function decodeFile(file: File): Promise<DecodedImage> {
  validateFile(file);
  const buf = await file.arrayBuffer();
  let bitmap: ImageBitmap;
  try {
    bitmap = await createImageBitmap(new Blob([buf], { type: file.type || "image/png" }));
  } catch {
    throw new ImageError("decode-failed", "This image couldn't be decoded. It may be corrupt.");
  }
  const imageId = await hashBytes(buf);
  const url = URL.createObjectURL(new Blob([buf], { type: file.type || "image/png" }));
  return { imageId, bitmap, url, fileName: file.name, width: bitmap.width, height: bitmap.height };
}

export function traceDimensions(width: number, height: number, maxSize: number) {
  const longest = Math.max(width, height);
  if (longest <= maxSize) return { width, height, scaled: false };
  const k = maxSize / longest;
  return { width: Math.max(1, Math.round(width * k)), height: Math.max(1, Math.round(height * k)), scaled: true };
}

/** RGBA pixels at trace size for the current image (cached per max size). */
export function getTraceImage(imageId: string, maxSize: number) {
  const key = `${imageId}:${maxSize}`;
  const cached = assetRegistry.traceImages.get(key);
  if (cached) return { key, ...cached };
  const img = assetRegistry.image;
  if (!img || img.imageId !== imageId) return null;
  const dim = traceDimensions(img.bitmap.width, img.bitmap.height, maxSize);
  const canvas = new OffscreenCanvas(dim.width, dim.height);
  const ctx = canvas.getContext("2d", { willReadFrequently: true });
  if (!ctx) throw new ImageError("decode-failed", "Canvas is not available in this browser.");
  ctx.imageSmoothingQuality = "high";
  ctx.drawImage(img.bitmap, 0, 0, dim.width, dim.height);
  const data = ctx.getImageData(0, 0, dim.width, dim.height);
  assetRegistry.traceImages.clear(); // keep just one resolution in memory
  const entry = { width: dim.width, height: dim.height, rgba: data.data };
  assetRegistry.traceImages.set(key, entry);
  return { key, ...entry };
}

/** Encodes the trace-size image as a WebP data URL for persistence (≤ max trace size). */
export async function encodeForStorage(imageId: string, maxSize: number): Promise<string | null> {
  const t = getTraceImage(imageId, maxSize);
  if (!t) return null;
  try {
    const canvas = new OffscreenCanvas(t.width, t.height);
    const ctx = canvas.getContext("2d");
    if (!ctx) return null;
    ctx.putImageData(new ImageData(new Uint8ClampedArray(t.rgba), t.width, t.height), 0, 0);
    const blob = await canvas.convertToBlob({ type: "image/webp", quality: 0.92 });
    return await new Promise<string>((resolve, reject) => {
      const r = new FileReader();
      r.onload = () => resolve(String(r.result));
      r.onerror = () => reject(r.error);
      r.readAsDataURL(blob);
    });
  } catch {
    return null;
  }
}

/** Decodes a base64 data URL without fetch() (the CSP's connect-src is 'self' only). */
export function dataUrlToBlob(dataUrl: string): Blob {
  const comma = dataUrl.indexOf(",");
  const mime = /^data:([^;,]+)/.exec(dataUrl)?.[1] ?? "image/webp";
  const bin = atob(dataUrl.slice(comma + 1));
  const bytes = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
  return new Blob([bytes], { type: mime });
}
