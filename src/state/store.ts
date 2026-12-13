import { combineReducers, configureStore, createListenerMiddleware, type Reducer, type UnknownAction } from "@reduxjs/toolkit";
import { undoableDocument } from "./history";
import { draftReducer } from "./slices/draftSlice";
import { viewReducer } from "./slices/viewSlice";
import { prefsReducer } from "./slices/prefsSlice";
import { imageReducer } from "./slices/imageSlice";
import { traceReducer } from "./slices/traceSlice";

export const rootReducer = combineReducers({
  document: undoableDocument(),
  draft: draftReducer,
  view: viewReducer,
  prefs: prefsReducer,
  image: imageReducer,
  trace: traceReducer,
});

export type RootState = ReturnType<typeof rootReducer>;

export const listenerMiddleware = createListenerMiddleware();

export function makeStore(preloadedState?: Partial<RootState>) {
  return configureStore({
    reducer: rootReducer as Reducer<RootState, UnknownAction>,
    preloadedState: preloadedState as RootState | undefined,
    middleware: (gdm) => gdm({ serializableCheck: true, immutableCheck: { warnAfter: 100 } }).prepend(listenerMiddleware.middleware),
  });
}

export type AppStore = ReturnType<typeof makeStore>;
export type AppDispatch = AppStore["dispatch"];
