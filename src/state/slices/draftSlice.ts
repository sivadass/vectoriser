import { createSlice, type PayloadAction } from "@reduxjs/toolkit";
import type { TraceSettings } from "../../types";
import { documentActions, type SettingChange } from "./documentSlice";

/**
 * Live (in-drag) setting overrides. NOT undoable. `settingPreviewed` updates the preview while a
 * slider is being dragged; `settingChanged` (commit) clears the override and creates the history entry.
 * See DECISIONS.md: redux-undo's filter cannot express "update present without polluting history".
 */
type DraftState = { overrides: Partial<TraceSettings> };

const draftSlice = createSlice({
  name: "draft",
  initialState: { overrides: {} } as DraftState,
  reducers: {
    settingPreviewed(state, action: PayloadAction<SettingChange>) {
      (state.overrides as Record<string, unknown>)[action.payload.field] = action.payload.value;
    },
    draftCleared(state) {
      state.overrides = {};
    },
  },
  extraReducers: (b) => {
    b.addCase(documentActions.settingChanged, (state, action) => {
      delete (state.overrides as Record<string, unknown>)[action.payload.field];
    });
    b.addCase(documentActions.presetApplied, (state) => { state.overrides = {}; });
    b.addCase(documentActions.settingsReset, (state) => { state.overrides = {}; });
  },
});

export const draftActions = draftSlice.actions;
export const draftReducer = draftSlice.reducer;
