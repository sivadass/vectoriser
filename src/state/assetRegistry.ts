// Non-serializable objects live here, never in Redux: ImageBitmaps, RGBA buffers and the SVG result cache.
import type { LayerInfo, TraceStats } from "../types";

export type CachedTrace = { svg: string; layers: LayerInfo[]; stats: TraceStats; compat: boolean };

export class LruCache<V> {
  private map = new Map<string, V>();
  constructor(private limit: number) {}
  get(key: string): V | undefined {
    const v = this.map.get(key);
    if (v !== undefined) {
      this.map.delete(key);
      this.map.set(key, v);
    }
    return v;
  }
  set(key: string, value: V) {
    this.map.delete(key);
    this.map.set(key, value);
    while (this.map.size > this.limit) {
      const oldest = this.map.keys().next().value as string;
      this.map.delete(oldest);
    }
  }
  has(key: string) { return this.map.has(key); }
  clear() { this.map.clear(); }
  get size() { return this.map.size; }
}

export type LoadedImage = {
  imageId: string;
  bitmap: ImageBitmap;
  /** Blob URL of the image used for the "original" pane. */
  url: string;
};

export const assetRegistry = {
  image: null as LoadedImage | null,
  /** RGBA at trace size, cached per (imageId, maxTraceSize). */
  traceImages: new Map<string, { width: number; height: number; rgba: Uint8ClampedArray }>(),
  traces: new LruCache<CachedTrace>(10),
  reset() {
    if (this.image) {
      this.image.bitmap.close?.();
      URL.revokeObjectURL(this.image.url);
    }
    this.image = null;
    this.traceImages.clear();
    this.traces.clear();
  },
};
