import { makeStore, type AppStore } from "./state/store";
import { loadPersisted, attachPersistence, attachFlushOnHide } from "./state/persistence";
import { registerListeners } from "./state/listeners";
import { restoreSavedImage } from "./state/actions";

/** Creates the store from persisted state (before first render), wires side effects, restores the saved image. */
export function bootstrap(): AppStore {
  const { preloaded, image } = loadPersisted();
  const store = makeStore(preloaded);
  registerListeners();
  attachPersistence(store);
  attachFlushOnHide();
  if (image) void restoreSavedImage(store, image.dataUrl, image.meta);
  return store;
}
