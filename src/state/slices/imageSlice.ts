import { createSlice, type PayloadAction } from "@reduxjs/toolkit";

export type ImageMetaState = {
  imageId: string | null;
  fileName: string | null;
  originalWidth: number;
  originalHeight: number;
  traceWidth: number;
  traceHeight: number;
  /** False when the image was too large to persist (shown as an info badge in Advanced). */
  restorable: boolean;
};

export const initialImage: ImageMetaState = {
  imageId: null, fileName: null, originalWidth: 0, originalHeight: 0, traceWidth: 0, traceHeight: 0, restorable: true,
};

const imageSlice = createSlice({
  name: "image",
  initialState: initialImage,
  reducers: {
    /** A NEW image was opened by the user — clears undo history (see history.ts clearHistoryType). */
    imageLoaded(_s, a: PayloadAction<ImageMetaState>) { return a.payload; },
    /** The saved image was restored after reload — does NOT clear history. */
    imageRestored(_s, a: PayloadAction<ImageMetaState>) { return a.payload; },
    traceSizeUpdated(s, a: PayloadAction<{ traceWidth: number; traceHeight: number }>) {
      s.traceWidth = a.payload.traceWidth; s.traceHeight = a.payload.traceHeight;
    },
    restorableSet(s, a: PayloadAction<boolean>) { s.restorable = a.payload; },
    imageCleared() { return initialImage; },
  },
});

export const imageActions = imageSlice.actions;
export const imageReducer = imageSlice.reducer;
