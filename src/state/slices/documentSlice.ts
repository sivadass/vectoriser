import { createSlice, type PayloadAction } from "@reduxjs/toolkit";
import type { TraceSettings } from "../../types";
import { DEFAULT_SETTINGS, FIELD_LABELS, MODE_LABELS, formatValue } from "../presets";

export type DocumentState = {
  settings: TraceSettings;
  hiddenLayerIds: string[];
  lastActionLabel: string;
};

export const initialDocument: DocumentState = {
  settings: DEFAULT_SETTINGS,
  hiddenLayerIds: [],
  lastActionLabel: "Initial state",
};

export type SettingChange = { [K in keyof TraceSettings]: { field: K; value: TraceSettings[K] } }[keyof TraceSettings];

const documentSlice = createSlice({
  name: "document",
  initialState: initialDocument,
  reducers: {
    /** Commits one setting change → one history entry (rapid changes to the same field merge, see history.ts). */
    settingChanged(state, action: PayloadAction<SettingChange>) {
      const { field, value } = action.payload;
      const current = state.settings[field];
      if (current === value) return;
      (state.settings as Record<string, unknown>)[field] = value;
      state.lastActionLabel =
        field === "mode"
          ? `Mode: ${MODE_LABELS[value as TraceSettings["mode"]]}`
          : `${FIELD_LABELS[field]} ${formatValue(current)} → ${formatValue(value)}`;
    },
    presetApplied(state, action: PayloadAction<{ label: string; settings: TraceSettings }>) {
      state.settings = action.payload.settings;
      state.lastActionLabel = `Preset: ${action.payload.label}`;
    },
    settingsReset(state) {
      state.settings = DEFAULT_SETTINGS;
      state.hiddenLayerIds = [];
      state.lastActionLabel = "Reset to defaults";
    },
    layerVisibilityToggled(state, action: PayloadAction<string>) {
      const id = action.payload;
      const i = state.hiddenLayerIds.indexOf(id);
      if (i >= 0) {
        state.hiddenLayerIds.splice(i, 1);
        state.lastActionLabel = `Show ${id}`;
      } else {
        state.hiddenLayerIds.push(id);
        state.lastActionLabel = `Hide ${id}`;
      }
    },
  },
});

export const documentActions = documentSlice.actions;
export const documentReducer = documentSlice.reducer;
