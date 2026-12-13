import { describe, it, expect, vi, beforeEach } from "vitest";
import { ActionCreators } from "redux-undo";
import { makeStore } from "../../src/state/store";
import { documentActions } from "../../src/state/slices/documentSlice";
import { draftActions } from "../../src/state/slices/draftSlice";
import { imageActions, type ImageMetaState } from "../../src/state/slices/imageSlice";
import { viewActions } from "../../src/state/slices/viewSlice";
import { prefsActions } from "../../src/state/slices/prefsSlice";
import { traceActions } from "../../src/state/slices/traceSlice";
import { selectCanUndo, selectCanRedo, selectEffectiveSettings, selectTraceCacheKey, selectVisibleLayers } from "../../src/state/selectors";
import { createGroupBy } from "../../src/state/history";
import { DEFAULT_SETTINGS, PRESETS } from "../../src/state/presets";

const meta: ImageMetaState = { imageId: "img1", fileName: "a.png", originalWidth: 10, originalHeight: 10, traceWidth: 10, traceHeight: 10, restorable: true };

beforeEach(() => { vi.useRealTimers(); });

function tick(ms: number) { return new Promise((r) => setTimeout(r, ms)); }

describe("document slice + undo", () => {
  it("records one entry per commit and undoes/redoes it", () => {
    const s = makeStore();
    expect(selectCanUndo(s.getState())).toBe(false);
    s.dispatch(documentActions.settingChanged({ field: "threshold", value: 140 }));
    expect(s.getState().document.present.settings.threshold).toBe(140);
    expect(s.getState().document.present.lastActionLabel).toBe("Threshold 128 → 140");
    expect(selectCanUndo(s.getState())).toBe(true);
    s.dispatch(ActionCreators.undo());
    expect(s.getState().document.present.settings.threshold).toBe(128);
    expect(selectCanRedo(s.getState())).toBe(true);
    s.dispatch(ActionCreators.redo());
    expect(s.getState().document.present.settings.threshold).toBe(140);
  });

  it("ignores no-op commits", () => {
    const s = makeStore();
    s.dispatch(documentActions.settingChanged({ field: "threshold", value: 128 }));
    expect(s.getState().document.past).toHaveLength(0);
  });

  it("slider drag: many previews + one commit = exactly one history entry", () => {
    const s = makeStore();
    for (let v = 0; v <= 255; v += 5) s.dispatch(draftActions.settingPreviewed({ field: "threshold", value: v }));
    expect(s.getState().document.past).toHaveLength(0);
    expect(selectEffectiveSettings(s.getState()).threshold).toBe(255);
    expect(s.getState().document.present.settings.threshold).toBe(128); // committed value untouched mid-drag
    s.dispatch(documentActions.settingChanged({ field: "threshold", value: 255 }));
    expect(s.getState().document.past).toHaveLength(1);
    expect(s.getState().draft.overrides).toEqual({});
    s.dispatch(ActionCreators.undo());
    expect(s.getState().document.present.settings.threshold).toBe(128);
  });

  it("merges rapid changes to the same field but not to different fields", async () => {
    const s = makeStore();
    s.dispatch(documentActions.settingChanged({ field: "speckles", value: 3 }));
    s.dispatch(documentActions.settingChanged({ field: "speckles", value: 4 }));
    s.dispatch(documentActions.settingChanged({ field: "speckles", value: 5 }));
    expect(s.getState().document.past).toHaveLength(1);
    s.dispatch(documentActions.settingChanged({ field: "threshold", value: 100 }));
    expect(s.getState().document.past).toHaveLength(2);
    await tick(550);
    s.dispatch(documentActions.settingChanged({ field: "threshold", value: 90 }));
    expect(s.getState().document.past).toHaveLength(3);
  });

  it("createGroupBy windows by time per field", () => {
    let t = 0;
    const g = createGroupBy(500, () => t);
    const a = (field: "threshold" | "speckles") => ({ type: "document/settingChanged", payload: { field, value: 1 } });
    const k1 = g(a("threshold")); t = 100;
    const k2 = g(a("threshold")); t = 700;
    const k3 = g(a("threshold"));
    expect(k1).toBe(k2);
    expect(k3).not.toBe(k2);
    expect(g({ type: "other" })).toBeNull();
  });

  it("applying a preset, reset, and layer toggles are single undoable steps", () => {
    const s = makeStore();
    s.dispatch(documentActions.presetApplied({ label: PRESETS[2].label, settings: PRESETS[2].settings }));
    expect(s.getState().document.past).toHaveLength(1);
    s.dispatch(documentActions.layerVisibilityToggled("layer-1"));
    expect(s.getState().document.present.hiddenLayerIds).toEqual(["layer-1"]);
    s.dispatch(documentActions.settingsReset());
    expect(s.getState().document.past).toHaveLength(3);
    expect(s.getState().document.present.settings).toEqual(DEFAULT_SETTINGS);
    s.dispatch(ActionCreators.undo());
    expect(s.getState().document.present.hiddenLayerIds).toEqual(["layer-1"]);
  });

  it("acceptance: threshold → mode → preset → hide layer; 4× undo restores start, 4× redo restores end", async () => {
    const s = makeStore();
    const start = s.getState().document.present;
    s.dispatch(documentActions.settingChanged({ field: "threshold", value: 90 }));
    await tick(520);
    s.dispatch(documentActions.settingChanged({ field: "mode", value: "colors" }));
    s.dispatch(documentActions.presetApplied({ label: "Posterized", settings: PRESETS[3].settings }));
    s.dispatch(documentActions.layerVisibilityToggled("layer-2"));
    const end = s.getState().document.present;
    for (let i = 0; i < 4; i++) s.dispatch(ActionCreators.undo());
    expect(s.getState().document.present).toEqual(start);
    expect(selectCanUndo(s.getState())).toBe(false);
    for (let i = 0; i < 4; i++) s.dispatch(ActionCreators.redo());
    expect(s.getState().document.present).toEqual(end);
  });

  it("limits history to 100 steps", () => {
    const s = makeStore();
    for (let i = 0; i < 130; i++) s.dispatch(documentActions.presetApplied({ label: `p${i}`, settings: { ...DEFAULT_SETTINGS, speckles: i % 100 } }));
    expect(s.getState().document.past.length).toBeLessThanOrEqual(100);
  });

  it("opening a new image clears history but keeps settings", () => {
    const s = makeStore();
    s.dispatch(documentActions.settingChanged({ field: "threshold", value: 33 }));
    s.dispatch(imageActions.imageLoaded(meta));
    expect(s.getState().document.past).toHaveLength(0);
    expect(s.getState().document.present.settings.threshold).toBe(33);
  });

  it("restoring a saved image does NOT clear history", () => {
    const s = makeStore();
    s.dispatch(documentActions.settingChanged({ field: "threshold", value: 33 }));
    s.dispatch(imageActions.imageRestored(meta));
    expect(s.getState().document.past).toHaveLength(1);
  });

  it("non-undoable state (view, prefs) never enters history", () => {
    const s = makeStore();
    s.dispatch(viewActions.zoomSet(2));
    s.dispatch(viewActions.viewModeSet("compare"));
    s.dispatch(prefsActions.prefChanged({ key: "maxTraceSize", value: 1000 }));
    expect(s.getState().document.past).toHaveLength(0);
  });
});

describe("other slices", () => {
  it("view clamps zoom and compare position", () => {
    const s = makeStore();
    s.dispatch(viewActions.zoomSet(100));
    expect(s.getState().view.zoom).toBe(8);
    s.dispatch(viewActions.zoomSet(0.01));
    expect(s.getState().view.zoom).toBe(0.25);
    s.dispatch(viewActions.comparePositionSet(3));
    expect(s.getState().view.comparePosition).toBe(1);
    s.dispatch(viewActions.viewFitted());
    expect(s.getState().view.zoom).toBe(1);
  });
  it("prefs clamp max trace size", () => {
    const s = makeStore();
    s.dispatch(prefsActions.prefChanged({ key: "maxTraceSize", value: 99999 }));
    expect(s.getState().prefs.maxTraceSize).toBe(4000);
    s.dispatch(prefsActions.prefChanged({ key: "maxTraceSize", value: 1 }));
    expect(s.getState().prefs.maxTraceSize).toBe(500);
  });
  it("trace slice lifecycle", () => {
    const s = makeStore();
    s.dispatch(traceActions.traceStarted({ jobId: 1 }));
    expect(s.getState().trace.status).toBe("tracing");
    s.dispatch(traceActions.traceSucceeded({ jobId: 1, resultKey: "k", layers: [{ id: "layer-0", color: "#000", pixelPercent: 5 }], stats: { paths: 1, nodes: 2, bytes: 3, ms: 4 }, compat: false }));
    expect(s.getState().trace.status).toBe("done");
    s.dispatch(traceActions.traceFailed({ jobId: 2, error: { code: "trace-failed", message: "x" } }));
    expect(s.getState().trace.status).toBe("error");
    s.dispatch(traceActions.errorDismissed());
    expect(s.getState().trace.status).toBe("done");
  });
});

describe("selectors", () => {
  it("cache key depends on image + settings (+ drafts) but not on hidden layers", () => {
    const s = makeStore();
    s.dispatch(imageActions.imageLoaded(meta));
    const k0 = selectTraceCacheKey(s.getState());
    expect(k0).toBeTruthy();
    s.dispatch(documentActions.layerVisibilityToggled("layer-0"));
    expect(selectTraceCacheKey(s.getState())).toBe(k0);
    s.dispatch(draftActions.settingPreviewed({ field: "threshold", value: 5 }));
    expect(selectTraceCacheKey(s.getState())).not.toBe(k0);
  });
  it("key is null without an image; undo returns to the original key", () => {
    const s = makeStore();
    expect(selectTraceCacheKey(s.getState())).toBeNull();
    s.dispatch(imageActions.imageLoaded(meta));
    const k0 = selectTraceCacheKey(s.getState());
    s.dispatch(documentActions.settingChanged({ field: "threshold", value: 10 }));
    s.dispatch(ActionCreators.undo());
    expect(selectTraceCacheKey(s.getState())).toBe(k0);
  });
  it("visible layers exclude hidden ones", () => {
    const s = makeStore();
    s.dispatch(traceActions.traceSucceeded({ jobId: 1, resultKey: "k", layers: [{ id: "layer-0", color: "#fff", pixelPercent: 1 }, { id: "layer-1", color: "#000", pixelPercent: 2 }], stats: { paths: 1, nodes: 1, bytes: 1, ms: 1 }, compat: false }));
    s.dispatch(documentActions.layerVisibilityToggled("layer-0"));
    expect(selectVisibleLayers(s.getState()).map((l) => l.id)).toEqual(["layer-1"]);
  });
});
