// @vitest-environment jsdom
import { describe, it, expect, vi, beforeEach } from "vitest";
import { ActionCreators } from "redux-undo";
import { makeStore } from "../../src/state/store";
import { registerListeners, runnerHolder, resetTraceJobs, TRACE_DEBOUNCE_MS } from "../../src/state/listeners";
import { assetRegistry } from "../../src/state/assetRegistry";
import { documentActions } from "../../src/state/slices/documentSlice";
import { draftActions } from "../../src/state/slices/draftSlice";
import { imageActions } from "../../src/state/slices/imageSlice";
import * as imageAssets from "../../src/state/imageAssets";
import type { TraceRequest, TraceResponse } from "../../src/types";

const meta = { imageId: "img", fileName: "a.png", originalWidth: 8, originalHeight: 8, traceWidth: 8, traceHeight: 8, restorable: true };
const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));

let calls: TraceRequest[] = [];
let registered = false;

beforeEach(() => {
  calls = [];
  resetTraceJobs();
  assetRegistry.traces.clear();
  vi.spyOn(imageAssets, "getTraceImage").mockReturnValue({ key: "img:2000", width: 8, height: 8, rgba: new Uint8ClampedArray(8 * 8 * 4) });
  runnerHolder.ensureImage = () => undefined;
  runnerHolder.run = async (req): Promise<TraceResponse> => {
    calls.push(req);
    return {
      jobId: req.jobId, ok: true, svg: `<svg data-threshold="${req.settings.threshold}"/>`,
      layers: [{ id: "layer-0", color: "#000000", pixelPercent: 10 }], stats: { paths: 1, nodes: 2, bytes: 3, ms: 1 }, compat: false,
    };
  };
  if (!registered) { registerListeners(); registered = true; }
});

describe("trace listener", () => {
  it("runs one trace for a burst of changes, using the last value", async () => {
    const s = makeStore();
    s.dispatch(imageActions.imageLoaded(meta));
    for (let v = 10; v < 30; v++) s.dispatch(draftActions.settingPreviewed({ field: "threshold", value: v }));
    await wait(TRACE_DEBOUNCE_MS + 150);
    expect(calls).toHaveLength(1);
    expect(calls[0].settings.threshold).toBe(29);
    expect(s.getState().trace.status).toBe("done");
  });

  it("serves undo/redo from the LRU cache without re-tracing", async () => {
    const s = makeStore();
    s.dispatch(imageActions.imageLoaded(meta));
    await wait(TRACE_DEBOUNCE_MS + 150);
    s.dispatch(documentActions.settingChanged({ field: "threshold", value: 50 }));
    await wait(TRACE_DEBOUNCE_MS + 150);
    expect(calls).toHaveLength(2);
    const keyAt50 = s.getState().trace.resultKey;
    s.dispatch(ActionCreators.undo());
    // cached → applied synchronously, no debounce
    expect(s.getState().trace.status).toBe("done");
    expect(s.getState().trace.resultKey).not.toBe(keyAt50);
    s.dispatch(ActionCreators.redo());
    expect(s.getState().trace.resultKey).toBe(keyAt50);
    await wait(TRACE_DEBOUNCE_MS + 100);
    expect(calls).toHaveLength(2);
  });

  it("does not re-trace when a layer is hidden", async () => {
    const s = makeStore();
    s.dispatch(imageActions.imageLoaded(meta));
    await wait(TRACE_DEBOUNCE_MS + 150);
    s.dispatch(documentActions.layerVisibilityToggled("layer-0"));
    await wait(TRACE_DEBOUNCE_MS + 100);
    expect(calls).toHaveLength(1);
  });

  it("drops stale responses (last job wins)", async () => {
    let release: (r: TraceResponse) => void = () => undefined;
    runnerHolder.run = (req) => new Promise((resolve) => {
      calls.push(req);
      if (calls.length === 1) release = resolve;
      else resolve({ jobId: req.jobId, ok: true, svg: "<svg id='second'/>", layers: [], stats: { paths: 1, nodes: 1, bytes: 1, ms: 1 }, compat: false });
    });
    const s = makeStore();
    s.dispatch(imageActions.imageLoaded(meta));
    await wait(TRACE_DEBOUNCE_MS + 50); // first job now in flight
    s.dispatch(documentActions.settingChanged({ field: "threshold", value: 77 }));
    await wait(TRACE_DEBOUNCE_MS + 100); // second job completes
    release({ jobId: calls[0].jobId, ok: true, svg: "<svg id='first'/>", layers: [], stats: { paths: 9, nodes: 9, bytes: 9, ms: 9 }, compat: false });
    await wait(50);
    expect(s.getState().trace.stats?.paths).toBe(1);
    expect(assetRegistry.traces.get(s.getState().trace.resultKey as string)?.svg).toContain("second");
  });

  it("reports worker failures through the trace slice", async () => {
    runnerHolder.run = async (req) => ({ jobId: req.jobId, ok: false, error: { code: "worker-crash", message: "boom" } });
    const s = makeStore();
    s.dispatch(imageActions.imageLoaded(meta));
    await wait(TRACE_DEBOUNCE_MS + 150);
    expect(s.getState().trace.status).toBe("error");
    expect(s.getState().trace.error?.code).toBe("worker-crash");
  });
});
