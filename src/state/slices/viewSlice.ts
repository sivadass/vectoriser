import { createSlice, type PayloadAction } from "@reduxjs/toolkit";

export type ViewState = {
  zoom: number;
  panX: number;
  panY: number;
  viewMode: "side-by-side" | "compare";
  comparePosition: number;
  previewBackground: "checker" | "white" | "black";
  showOutlines: boolean;
  sidebarOpen: boolean;
};

export const initialView: ViewState = {
  zoom: 1, panX: 0, panY: 0, viewMode: "side-by-side", comparePosition: 0.5,
  previewBackground: "checker", showOutlines: false, sidebarOpen: false,
};

export const MIN_ZOOM = 0.25;
export const MAX_ZOOM = 8;

const clamp = (n: number, a: number, b: number) => Math.min(b, Math.max(a, n));

const viewSlice = createSlice({
  name: "view",
  initialState: initialView,
  reducers: {
    zoomSet(state, a: PayloadAction<number>) { state.zoom = clamp(a.payload, MIN_ZOOM, MAX_ZOOM); },
    panSet(state, a: PayloadAction<{ x: number; y: number }>) { state.panX = a.payload.x; state.panY = a.payload.y; },
    viewFitted(state) { state.zoom = 1; state.panX = 0; state.panY = 0; },
    viewModeSet(state, a: PayloadAction<ViewState["viewMode"]>) { state.viewMode = a.payload; },
    comparePositionSet(state, a: PayloadAction<number>) { state.comparePosition = clamp(a.payload, 0, 1); },
    previewBackgroundSet(state, a: PayloadAction<ViewState["previewBackground"]>) { state.previewBackground = a.payload; },
    showOutlinesSet(state, a: PayloadAction<boolean>) { state.showOutlines = a.payload; },
    sidebarOpenSet(state, a: PayloadAction<boolean>) { state.sidebarOpen = a.payload; },
    viewHydrated(state, a: PayloadAction<Partial<ViewState>>) { Object.assign(state, a.payload); },
  },
});

export const viewActions = viewSlice.actions;
export const viewReducer = viewSlice.reducer;
