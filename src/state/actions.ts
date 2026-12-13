import type { AppStore } from "./store";
import { assetRegistry } from "./assetRegistry";
import { ImageError, decodeFile, encodeForStorage, dataUrlToBlob, traceDimensions } from "./imageAssets";
import { imageActions, type ImageMetaState } from "./slices/imageSlice";
import { saveImage, clearAllSaved, cancelPendingWrites } from "./persistence";
import { toast } from "./notifier";
import { traceActions } from "./slices/traceSlice";
import { prefsActions } from "./slices/prefsSlice";
import { viewActions, initialView } from "./slices/viewSlice";
import { documentActions } from "./slices/documentSlice";
import { draftActions } from "./slices/draftSlice";
import { ActionCreators } from "redux-undo";

export type OpenResult = { ok: true } | { ok: false; code: string; message: string };

async function installDecoded(store: AppStore, d: Awaited<ReturnType<typeof decodeFile>>) {
  assetRegistry.reset();
  assetRegistry.image = { imageId: d.imageId, bitmap: d.bitmap, url: d.url };
  const dim = traceDimensions(d.width, d.height, store.getState().prefs.maxTraceSize);
  const meta: ImageMetaState = {
    imageId: d.imageId, fileName: d.fileName, originalWidth: d.width, originalHeight: d.height,
    traceWidth: dim.width, traceHeight: dim.height, restorable: true,
  };
  store.dispatch(viewActions.viewFitted());
  store.dispatch(imageActions.imageLoaded(meta));
  return meta;
}

async function persistImage(store: AppStore, meta: ImageMetaState) {
  const { prefs } = store.getState();
  if (!prefs.restoreLastImage) return;
  const url = await encodeForStorage(meta.imageId as string, prefs.maxTraceSize);
  const ok = saveImage(url, meta);
  if (store.getState().image.imageId === meta.imageId) store.dispatch(imageActions.restorableSet(ok || !url ? ok : false));
}

/** Opens a user-selected file. Errors are returned (not thrown) so the UI can show an Alert + Toast. */
export async function openImageFile(store: AppStore, file: File): Promise<OpenResult> {
  try {
    const decoded = await decodeFile(file);
    const meta = await installDecoded(store, decoded);
    void persistImage(store, meta);
    return { ok: true };
  } catch (e) {
    const err = e instanceof ImageError ? e : new ImageError("decode-failed", "This image couldn't be opened.");
    return { ok: false, code: err.code, message: err.message };
  }
}

/** Restores the saved image after a reload without clearing the restored undo history. */
export async function restoreSavedImage(store: AppStore, dataUrl: string, meta: ImageMetaState) {
  try {
    const blob = dataUrlToBlob(dataUrl);
    const bitmap = await createImageBitmap(blob);
    assetRegistry.reset();
    assetRegistry.image = { imageId: meta.imageId as string, bitmap, url: URL.createObjectURL(blob) };
    store.dispatch(imageActions.imageRestored(meta));
  } catch {
    toast("warning", "Your saved image couldn't be restored.");
  }
}

/** "Clear saved data": removes every bit:v1:* key and resets the app. */
export function clearSavedDataAndReset(store: AppStore) {
  clearAllSaved();
  assetRegistry.reset();
  store.dispatch(imageActions.imageCleared());
  store.dispatch(traceActions.traceReset());
  store.dispatch(prefsActions.prefsReset());
  store.dispatch(viewActions.viewHydrated(initialView));
  store.dispatch(draftActions.draftCleared());
  store.dispatch(documentActions.settingsReset());
  store.dispatch(ActionCreators.clearHistory());
  // Pending debounced writes must not resurrect the keys we just removed.
  cancelPendingWrites();
  clearAllSaved();
}
