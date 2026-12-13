import { createContext, useCallback, useContext, useMemo, useState, type ReactNode } from "react";
import { useStore } from "react-redux";
import type { AppStore } from "../state/store";
import { openImageFile } from "../state/actions";
import { selectCanUndo } from "../state/selectors";
import { toast } from "../state/notifier";
import { ConfirmDialog } from "cleanplate";

type Ctx = {
  requestOpen: (file: File) => void;
  openSample: (name: string) => Promise<void>;
  inputError: string | null;
  dismissError: () => void;
};

const AppCtx = createContext<Ctx | null>(null);

export function useApp(): Ctx {
  const c = useContext(AppCtx);
  if (!c) throw new Error("AppProvider missing");
  return c;
}

/** Handles opening images: validation errors (Alert + Toast) and the FR-7 "history will be cleared" confirmation. */
export function AppProvider({ children }: { children: ReactNode }) {
  const store = useStore() as AppStore;
  const [pending, setPending] = useState<File | null>(null);
  const [inputError, setInputError] = useState<string | null>(null);

  const doOpen = useCallback(async (file: File) => {
    const res = await openImageFile(store, file);
    if (res.ok) setInputError(null);
    else {
      setInputError(res.message);
      toast("error", res.message);
    }
  }, [store]);

  const requestOpen = useCallback((file: File) => {
    if (selectCanUndo(store.getState())) setPending(file);
    else void doOpen(file);
  }, [store, doOpen]);

  const openSample = useCallback(async (name: string) => {
    try {
      const res = await fetch(`${import.meta.env.BASE_URL}samples/${name}`);
      if (!res.ok) throw new Error("sample missing");
      const blob = await res.blob();
      requestOpen(new File([blob], name, { type: blob.type || "image/png" }));
    } catch {
      toast("error", "The sample image couldn't be loaded.");
    }
  }, [requestOpen]);

  const value = useMemo(() => ({ requestOpen, openSample, inputError, dismissError: () => setInputError(null) }), [requestOpen, openSample, inputError]);

  return (
    <AppCtx.Provider value={value}>
      {children}
      <ConfirmDialog
        isOpen={pending !== null}
        title="Open a new image?"
        description="Your undo history for the current image will be cleared. Settings are kept."
        primaryButtonLabel="Open image"
        onPrimaryButtonClick={() => { if (pending) void doOpen(pending); }}
        onClose={() => setPending(null)}
      />
    </AppCtx.Provider>
  );
}
