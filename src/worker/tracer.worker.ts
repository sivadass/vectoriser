/// <reference lib="webworker" />
import { runTrace } from "../engine/trace";
import { traceMask } from "../engine/potraceAdapter";
import { optimizeSvg } from "../engine/optimize";
import type { WorkerIn, WorkerOut, TraceResponse, ErrorCode } from "../types";

type Img = { width: number; height: number; rgba: Uint8ClampedArray };
const images = new Map<string, Img>();
const ctx = self as unknown as DedicatedWorkerGlobalScope;

function post(msg: WorkerOut) {
  ctx.postMessage(msg);
}

ctx.onmessage = async (e: MessageEvent<WorkerIn>) => {
  const msg = e.data;
  if (msg.type === "setImage") {
    images.clear(); // only the current image is kept
    images.set(msg.imageKey, { width: msg.width, height: msg.height, rgba: new Uint8ClampedArray(msg.rgba) });
    return;
  }
  const req = msg.request;
  const img = images.get(req.imageKey);
  let response: TraceResponse;
  if (!img) {
    response = { jobId: req.jobId, ok: false, error: { code: "trace-failed", message: "Image is not loaded in the worker." } };
  } else {
    try {
      const out = await runTrace(
        { rgba: img.rgba, width: img.width, height: img.height, originalSize: req.originalSize, settings: req.settings, prefs: req.prefs },
        { tracePath: traceMask, optimize: optimizeSvg, now: () => performance.now() },
      );
      response = { jobId: req.jobId, ok: true, ...out };
    } catch (err) {
      const message = err instanceof Error ? err.message : String(err);
      const code: ErrorCode = /wasm|WebAssembly|Aborted/i.test(message) ? "wasm-failed" : "trace-failed";
      response = { jobId: req.jobId, ok: false, error: { code, message } };
    }
  }
  post({ type: "result", response });
};

post({ type: "ready" });
