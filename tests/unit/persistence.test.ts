// @vitest-environment jsdom
import { describe, it, expect, beforeEach, vi } from "vitest";
import { makeStore } from "../../src/state/store";
import { KEYS, loadPersisted, attachPersistence, clearAllSaved, saveImage, flushPendingWrites } from "../../src/state/persistence";
import { documentActions } from "../../src/state/slices/documentSlice";
import { viewActions } from "../../src/state/slices/viewSlice";
import { prefsActions } from "../../src/state/slices/prefsSlice";
import { subscribe } from "../../src/state/notifier";
import { ActionCreators } from "redux-undo";

const meta = { imageId: "x", fileName: "a.png", originalWidth: 2, originalHeight: 2, traceWidth: 2, traceHeight: 2, restorable: true };

beforeEach(() => { localStorage.clear(); vi.useRealTimers(); });
const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));

describe("persistence", () => {
  it("round-trips settings, history and view across a reload", async () => {
    const a = makeStore();
    attachPersistence(a);
    a.dispatch(documentActions.settingChanged({ field: "threshold", value: 77 }));
    a.dispatch(documentActions.layerVisibilityToggled("layer-1"));
    a.dispatch(viewActions.viewModeSet("compare"));
    a.dispatch(viewActions.zoomSet(3));
    await wait(650);
    const { preloaded } = loadPersisted();
    const b = makeStore(preloaded);
    expect(b.getState().document.present.settings.threshold).toBe(77);
    expect(b.getState().document.present.hiddenLayerIds).toEqual(["layer-1"]);
    expect(b.getState().document.past).toHaveLength(2);
    expect(b.getState().view.viewMode).toBe("compare");
    expect(b.getState().view.zoom).toBe(1); // zoom is not persisted
    b.dispatch(ActionCreators.undo());
    expect(b.getState().document.present.hiddenLayerIds).toEqual([]);
    b.dispatch(ActionCreators.undo());
    expect(b.getState().document.present.settings.threshold).toBe(128);
  });

  it("flushPendingWrites persists immediately (reload right after an edit)", () => {
    const a = makeStore();
    attachPersistence(a);
    a.dispatch(documentActions.settingChanged({ field: "threshold", value: 42 }));
    expect(localStorage.getItem(KEYS.settings)).toBeNull();
    flushPendingWrites();
    const b = makeStore(loadPersisted().preloaded);
    expect(b.getState().document.present.settings.threshold).toBe(42);
    expect(b.getState().document.past).toHaveLength(1);
  });

  it("honours persistHistory=false", async () => {
    const a = makeStore();
    attachPersistence(a);
    a.dispatch(prefsActions.prefChanged({ key: "persistHistory", value: false }));
    a.dispatch(documentActions.settingChanged({ field: "threshold", value: 60 }));
    await wait(650);
    expect(localStorage.getItem(KEYS.history)).toBeNull();
    const b = makeStore(loadPersisted().preloaded);
    expect(b.getState().document.past).toHaveLength(0);
    expect(b.getState().document.present.settings.threshold).toBe(60);
  });

  it("ignores corrupt, mis-versioned and invalid data", () => {
    localStorage.setItem(KEYS.settings, "{not json");
    localStorage.setItem(KEYS.prefs, JSON.stringify({ version: 99, data: { maxTraceSize: 1 } }));
    localStorage.setItem(KEYS.view, JSON.stringify({ version: 1, data: { viewMode: "nope" } }));
    localStorage.setItem(KEYS.history, JSON.stringify({ version: 1, data: { past: [{ bad: true }], future: [] } }));
    localStorage.setItem(KEYS.image, JSON.stringify({ version: 1, data: { dataUrl: "javascript:alert(1)", meta } }));
    const { preloaded, image } = loadPersisted();
    const s = makeStore(preloaded);
    expect(s.getState().document.present.settings.threshold).toBe(128);
    expect(s.getState().prefs.maxTraceSize).toBe(2000);
    expect(s.getState().view.viewMode).toBe("side-by-side");
    expect(image).toBeNull();
  });

  it("quota error: drops image then history, retries once, and warns", async () => {
    const msgs: string[] = [];
    const off = subscribe((e) => { if (e.kind === "toast") msgs.push(e.message); });
    localStorage.setItem(KEYS.image, "big");
    localStorage.setItem(KEYS.history, "big");
    const real = Storage.prototype.setItem;
    let calls = 0;
    vi.spyOn(Storage.prototype, "setItem").mockImplementation(function (this: Storage, k: string, v: string) {
      calls++;
      if (calls <= 1) throw new DOMException("full", "QuotaExceededError");
      return real.call(this, k, v);
    });
    const a = makeStore();
    attachPersistence(a);
    a.dispatch(documentActions.settingChanged({ field: "threshold", value: 10 }));
    await wait(650);
    expect(localStorage.getItem(KEYS.image)).toBeNull();
    expect(msgs.join("|")).toContain("Storage is full");
    expect(a.getState().document.present.settings.threshold).toBe(10); // app unaffected
    vi.restoreAllMocks();
    off();
  });

  it("never crashes when setItem always throws", async () => {
    vi.spyOn(Storage.prototype, "setItem").mockImplementation(() => { throw new DOMException("full", "QuotaExceededError"); });
    const a = makeStore();
    attachPersistence(a);
    expect(() => a.dispatch(prefsActions.prefChanged({ key: "optimizeSvg", value: false }))).not.toThrow();
    a.dispatch(documentActions.settingChanged({ field: "threshold", value: 11 }));
    await wait(650);
    expect(saveImage("data:image/webp;base64,AAAA", meta)).toBe(false);
    vi.restoreAllMocks();
  });

  it("skips images over 2 MB", () => {
    const big = "data:image/webp;base64," + "A".repeat(2 * 1024 * 1024 + 10);
    expect(saveImage(big, meta)).toBe(false);
    expect(localStorage.getItem(KEYS.image)).toBeNull();
    expect(saveImage("data:image/webp;base64,AAAA", meta)).toBe(true);
  });

  it("clearAllSaved removes every bit:v1:* key and nothing else", () => {
    Object.values(KEYS).forEach((k) => localStorage.setItem(k, "{}"));
    localStorage.setItem("other", "keep");
    clearAllSaved();
    expect(Object.keys(localStorage)).toEqual(["other"]);
  });
});
