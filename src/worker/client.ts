import type { TraceRequest, TraceResponse, WorkerIn, WorkerOut } from "../types";

type Pending = { resolve: (r: TraceResponse) => void };

/** Typed wrapper around the tracing worker. Responses for stale job IDs are dropped by the caller. */
export class TracerClient {
  private worker: Worker | null = null;
  private pending = new Map<number, Pending>();
  private currentImageKey: string | null = null;

  private ensure(): Worker {
    if (this.worker) return this.worker;
    const w = new Worker(new URL("./tracer.worker.ts", import.meta.url), { type: "module" });
    w.onmessage = (e: MessageEvent<WorkerOut>) => {
      if (e.data.type !== "result") return;
      const p = this.pending.get(e.data.response.jobId);
      if (p) {
        this.pending.delete(e.data.response.jobId);
        p.resolve(e.data.response);
      }
    };
    w.onerror = () => this.crash("The tracing worker crashed.");
    this.worker = w;
    return w;
  }

  private crash(message: string) {
    this.worker?.terminate();
    this.worker = null;
    this.currentImageKey = null;
    for (const [jobId, p] of this.pending) {
      p.resolve({ jobId, ok: false, error: { code: "worker-crash", message } });
    }
    this.pending.clear();
  }

  hasImage(key: string): boolean {
    return this.worker !== null && this.currentImageKey === key;
  }

  setImage(key: string, width: number, height: number, rgba: Uint8ClampedArray) {
    const copy = rgba.buffer.slice(rgba.byteOffset, rgba.byteOffset + rgba.byteLength) as ArrayBuffer;
    const msg: WorkerIn = { type: "setImage", imageKey: key, width, height, rgba: copy };
    this.ensure().postMessage(msg, [copy]);
    this.currentImageKey = key;
  }

  trace(request: TraceRequest): Promise<TraceResponse> {
    return new Promise((resolve) => {
      this.pending.set(request.jobId, { resolve });
      const msg: WorkerIn = { type: "trace", request };
      this.ensure().postMessage(msg);
    });
  }

  /** Terminates in-flight work (used to discard stale jobs when they are expensive). */
  cancelAll() {
    this.crash("cancelled");
  }
}

export const tracer = new TracerClient();
