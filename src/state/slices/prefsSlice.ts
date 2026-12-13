import { createSlice, type PayloadAction } from "@reduxjs/toolkit";
import type { TransparencyAs } from "../../types";

export type PrefsState = {
  maxTraceSize: number;
  transparencyAs: TransparencyAs;
  optimizeSvg: boolean;
  restoreLastImage: boolean;
  persistHistory: boolean;
};

export const initialPrefs: PrefsState = {
  maxTraceSize: 2000, transparencyAs: "white", optimizeSvg: true, restoreLastImage: true, persistHistory: true,
};

const prefsSlice = createSlice({
  name: "prefs",
  initialState: initialPrefs,
  reducers: {
    prefChanged<K extends keyof PrefsState>(state: PrefsState, a: PayloadAction<{ key: K; value: PrefsState[K] }>) {
      const { key, value } = a.payload;
      state[key] = key === "maxTraceSize" ? (Math.min(4000, Math.max(500, Math.round(Number(value)))) as PrefsState[K]) : value;
    },
    prefsReset() { return initialPrefs; },
  },
});

export const prefsActions = prefsSlice.actions;
export const prefsReducer = prefsSlice.reducer;
