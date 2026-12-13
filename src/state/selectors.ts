import { createSelector } from "@reduxjs/toolkit";
import type { RootState } from "./store";
import { hashString } from "../utils/hash";

export const selectDocument = (s: RootState) => s.document;
export const selectPresent = (s: RootState) => s.document.present;
const selectOverrides = (s: RootState) => s.draft.overrides;

/** Committed settings with any in-drag overrides applied. This is what gets traced. */
export const selectEffectiveSettings = createSelector([(s: RootState) => s.document.present.settings, selectOverrides], (settings, o) =>
  Object.keys(o).length ? { ...settings, ...o } : settings,
);

export const selectCanUndo = (s: RootState) => s.document.past.length > 0;
export const selectCanRedo = (s: RootState) => s.document.future.length > 0;

export const selectHiddenLayerIds = (s: RootState) => s.document.present.hiddenLayerIds;

export const selectVisibleLayers = createSelector([(s: RootState) => s.trace.layers, selectHiddenLayerIds], (layers, hidden) =>
  layers.filter((l) => !hidden.includes(l.id)),
);

/** Cache key: hash of imageId + everything that influences the traced SVG. */
export const selectTraceCacheKey = createSelector(
  [
    (s: RootState) => s.image.imageId,
    selectEffectiveSettings,
    (s: RootState) => s.prefs.maxTraceSize,
    (s: RootState) => s.prefs.transparencyAs,
    (s: RootState) => s.prefs.optimizeSvg,
  ],
  (imageId, settings, maxTraceSize, transparencyAs, optimizeSvg) =>
    imageId ? hashString(JSON.stringify({ imageId, settings, maxTraceSize, transparencyAs, optimizeSvg })) : null,
);

export const selectHistoryEntries = createSelector([(s: RootState) => s.document], (d) => {
  const items = [...d.past, d.present, ...d.future].map((doc, i) => ({ index: i, label: doc.lastActionLabel }));
  const current = d.past.length;
  return { items, current };
});
