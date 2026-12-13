import { listenerMiddleware, type RootState } from "./store";
import { selectEffectiveSettings, selectTraceCacheKey } from "./selectors";
import { assetRegistry } from "./assetRegistry";
import { getTraceImage, traceDimensions } from "./imageAssets";
import { traceActions } from "./slices/traceSlice";
import { tracer } from "../worker/client";
import { toast, announce } from "./notifier";

export const TRACE_DEBOUNCE_MS = 250;
let lastJobId = 0;

/** Injection point so integration tests can run the pipeline without a real Worker. */
export type TraceRunner = (req: Parameters<typeof tracer.trace>[0]) => ReturnType<typeof tracer.trace>;
export const runnerHolder: { run: TraceRunner; ensureImage: (key: string, w: number, h: number, rgba: Uint8ClampedArray) => void } = {
  run: (r) => tracer.trace(r),
  ensureImage: (key, w, h, rgba) => { if (!tracer.hasImage(key)) tracer.setImage(key, w, h, rgba); },
};

/**
 * One listener triggers a trace whenever the cache key changes (settings incl. in-drag overrides,
 * image, max trace size, transparency, optimize). Cached results are applied instantly (undo/redo);
 * otherwise the trace is debounced by 250 ms and stale jobs are discarded by job id.
 */
export function registerListeners() {
  listenerMiddleware.startListening({
    predicate: (_a, cur, prev) => selectTraceCacheKey(cur as RootState) !== selectTraceCacheKey(prev as RootState),
    effect: async (_action, api) => {
      api.cancelActiveListeners();
      const state = api.getState() as RootState;
      const key = selectTraceCacheKey(state);
      if (!key) { api.dispatch(traceActions.traceReset()); return; }

      const cached = assetRegistry.traces.get(key);
      if (cached) {
        lastJobId++;
        api.dispatch(traceActions.traceSucceeded({ jobId: lastJobId, resultKey: key, layers: cached.layers, stats: cached.stats, compat: cached.compat }));
        return;
      }
      try { await api.delay(TRACE_DEBOUNCE_MS); } catch { return; } // superseded by a newer change

      const s = api.getState() as RootState;
      const imageId = s.image.imageId;
      if (!imageId) return;
      const jobId = ++lastJobId;
      api.dispatch(traceActions.traceStarted({ jobId }));
      try {
        const img = getTraceImage(imageId, s.prefs.maxTraceSize);
        if (!img) throw new Error("Image data is not available.");
        const dim = traceDimensions(s.image.originalWidth, s.image.originalHeight, s.prefs.maxTraceSize);
        api.dispatch(traceActions.scaledToSet(dim.scaled ? Math.max(img.width, img.height) : null));
        runnerHolder.ensureImage(img.key, img.width, img.height, img.rgba);
        const res = await runnerHolder.run({
          jobId,
          imageKey: img.key,
          originalSize: { width: s.image.originalWidth || img.width, height: s.image.originalHeight || img.height },
          settings: selectEffectiveSettings(s),
          prefs: { transparencyAs: s.prefs.transparencyAs, optimizeSvg: s.prefs.optimizeSvg },
        });
        if (jobId !== lastJobId) return; // stale
        if (!res.ok) {
          api.dispatch(traceActions.traceFailed({ jobId, error: res.error }));
          toast("error", res.error.message);
          return;
        }
        assetRegistry.traces.set(key, { svg: res.svg, layers: res.layers, stats: res.stats, compat: res.compat });
        api.dispatch(traceActions.traceSucceeded({ jobId, resultKey: key, layers: res.layers, stats: res.stats, compat: res.compat }));
        announce(`Tracing complete: ${res.stats.paths} paths`);
      } catch (e) {
        if (jobId !== lastJobId) return;
        const message = e instanceof Error ? e.message : "Tracing failed.";
        api.dispatch(traceActions.traceFailed({ jobId, error: { code: "trace-failed", message } }));
        toast("error", message);
      }
    },
  });
}

export function resetTraceJobs() { lastJobId = 0; }
