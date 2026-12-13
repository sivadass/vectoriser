import { createSlice, type PayloadAction } from "@reduxjs/toolkit";
import type { ErrorCode, LayerInfo, TraceStats } from "../../types";

export type TraceStatusState = {
  status: "idle" | "tracing" | "done" | "error";
  jobId: number;
  /** Key of the result in the asset-registry cache (the SVG itself never enters the store). */
  resultKey: string | null;
  layers: LayerInfo[];
  stats: TraceStats | null;
  compat: boolean;
  scaledTo: number | null;
  error: { code: ErrorCode; message: string } | null;
};

export const initialTrace: TraceStatusState = {
  status: "idle", jobId: 0, resultKey: null, layers: [], stats: null, compat: false, scaledTo: null, error: null,
};

const traceSlice = createSlice({
  name: "trace",
  initialState: initialTrace,
  reducers: {
    traceStarted(s, a: PayloadAction<{ jobId: number }>) { s.status = "tracing"; s.jobId = a.payload.jobId; s.error = null; },
    traceSucceeded(s, a: PayloadAction<{ jobId: number; resultKey: string; layers: LayerInfo[]; stats: TraceStats; compat: boolean }>) {
      s.status = "done"; s.jobId = a.payload.jobId; s.resultKey = a.payload.resultKey;
      s.layers = a.payload.layers; s.stats = a.payload.stats; s.compat = a.payload.compat; s.error = null;
    },
    traceFailed(s, a: PayloadAction<{ jobId: number; error: { code: ErrorCode; message: string } }>) {
      s.status = "error"; s.jobId = a.payload.jobId; s.error = a.payload.error;
    },
    traceReset() { return initialTrace; },
    scaledToSet(s, a: PayloadAction<number | null>) { s.scaledTo = a.payload; },
    errorDismissed(s) { if (s.status === "error") { s.status = s.resultKey ? "done" : "idle"; s.error = null; } },
  },
});

export const traceActions = traceSlice.actions;
export const traceReducer = traceSlice.reducer;
