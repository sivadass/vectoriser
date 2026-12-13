import { z } from "zod";
import type { RootState, AppStore } from "./store";
import { toast } from "./notifier";
import type { DocumentState } from "./slices/documentSlice";
import { initialDocument } from "./slices/documentSlice";
import { initialView, type ViewState } from "./slices/viewSlice";
import { initialPrefs, type PrefsState } from "./slices/prefsSlice";
import type { ImageMetaState } from "./slices/imageSlice";

export const KEYS = {
  settings: "bit:v1:settings",
  history: "bit:v1:history",
  view: "bit:v1:view",
  prefs: "bit:v1:prefs",
  image: "bit:v1:image",
} as const;
export const SCHEMA_VERSION = 1;
export const MAX_IMAGE_BYTES = 2 * 1024 * 1024;
const HISTORY_CAP = 50;

const settingsSchema = z.object({
  mode: z.enum(["brightness-cutoff", "edge-detection", "quantize-single", "brightness-steps", "colors", "greys"]),
  threshold: z.number().min(0).max(255),
  invert: z.boolean(),
  edgeThreshold: z.number().min(0).max(255),
  quantColors: z.number().int().min(2).max(64),
  brightnessSteps: z.number().int().min(2).max(64),
  colors: z.number().int().min(2).max(64),
  smooth: z.boolean(),
  stack: z.boolean(),
  removeBackground: z.boolean(),
  speckles: z.number().min(0).max(100),
  cornerSmooth: z.number().min(0).max(1.34),
  optimizePaths: z.boolean(),
  optTolerance: z.number().min(0).max(5),
  turnPolicy: z.enum(["black", "white", "left", "right", "minority", "majority", "random"]),
});
const documentSchema = z.object({
  settings: settingsSchema,
  hiddenLayerIds: z.array(z.string()),
  lastActionLabel: z.string(),
});
const historySchema = z.object({ past: z.array(documentSchema), future: z.array(documentSchema) });
const viewSchema = z.object({
  viewMode: z.enum(["side-by-side", "compare"]),
  previewBackground: z.enum(["checker", "white", "black"]),
  showOutlines: z.boolean(),
  comparePosition: z.number().min(0).max(1),
});
const prefsSchema = z.object({
  maxTraceSize: z.number().min(500).max(4000),
  transparencyAs: z.enum(["white", "black"]),
  optimizeSvg: z.boolean(),
  restoreLastImage: z.boolean(),
  persistHistory: z.boolean(),
});
const imageSchema = z.object({
  dataUrl: z.string().startsWith("data:image/"),
  meta: z.object({
    imageId: z.string(),
    fileName: z.string().nullable(),
    originalWidth: z.number().positive(),
    originalHeight: z.number().positive(),
    traceWidth: z.number().positive(),
    traceHeight: z.number().positive(),
    restorable: z.boolean(),
  }),
});

const envelope = <T extends z.ZodTypeAny>(data: T) => z.object({ version: z.number(), data });

/** Migrations by stored version. v1 is the first schema, so there is nothing to migrate yet. */
function migrate(version: number, data: unknown): unknown | null {
  if (version === SCHEMA_VERSION) return data;
  return null; // unknown (future/older-unmigratable) version → discard safely
}

function read<T extends z.ZodTypeAny>(key: string, schema: T): z.infer<T> | null {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return null;
    const env = z.object({ version: z.number(), data: z.unknown() }).safeParse(JSON.parse(raw));
    if (!env.success) return null;
    const migrated = migrate(env.data.version, env.data.data);
    if (migrated === null) return null;
    const parsed = envelope(schema).safeParse({ version: SCHEMA_VERSION, data: migrated });
    return parsed.success ? (parsed.data.data as z.infer<T>) : null;
  } catch {
    return null;
  }
}

export type Loaded = {
  preloaded: Partial<RootState>;
  image: { dataUrl: string; meta: ImageMetaState } | null;
};

/** Reads all saved state. Corrupt or unknown data is ignored — never throws. */
export function loadPersisted(): Loaded {
  const prefs: PrefsState = { ...initialPrefs, ...(read(KEYS.prefs, prefsSchema) ?? {}) };
  const settings = read(KEYS.settings, documentSchema);
  const history = prefs.persistHistory ? read(KEYS.history, historySchema) : null;
  const view = read(KEYS.view, viewSchema);
  const image = prefs.restoreLastImage ? read(KEYS.image, imageSchema) : null;

  const present: DocumentState = settings ?? initialDocument;
  const past = (settings && history?.past) || [];
  const future = (settings && history?.future) || [];
  const doc = {
    past, present, future,
    _latestUnfiltered: present, group: null, index: past.length, limit: past.length + future.length + 1,
  };
  return {
    preloaded: {
      document: doc as RootState["document"],
      prefs,
      view: { ...initialView, ...(view ?? {}) } as ViewState,
    },
    image: image ? { dataUrl: image.dataUrl, meta: image.meta } : null,
  };
}

function isQuota(e: unknown): boolean {
  return e instanceof DOMException && (e.name === "QuotaExceededError" || e.name === "NS_ERROR_DOM_QUOTA_REACHED" || e.code === 22);
}

let warned = false;
function setItem(key: string, data: unknown): boolean {
  const value = JSON.stringify({ version: SCHEMA_VERSION, data });
  try {
    localStorage.setItem(key, value);
    return true;
  } catch (e) {
    if (!isQuota(e)) return false;
    // Drop the image first, then history, and retry once.
    for (const victim of [KEYS.image, KEYS.history]) {
      if (key === victim) continue;
      try { localStorage.removeItem(victim); } catch { /* ignore */ }
      try {
        localStorage.setItem(key, value);
        warnFull();
        return true;
      } catch { /* try next victim */ }
    }
    warnFull();
    return false;
  }
}

function warnFull() {
  if (warned) return;
  warned = true;
  toast("warning", "Storage is full — your image won't be restored next time.");
}

export function clearAllSaved() {
  try {
    Object.keys(localStorage).filter((k) => k.startsWith("bit:v1:")).forEach((k) => localStorage.removeItem(k));
  } catch { /* ignore */ }
}

export function saveImage(dataUrl: string | null, meta: ImageMetaState): boolean {
  if (!dataUrl || dataUrl.length > MAX_IMAGE_BYTES) {
    try { localStorage.removeItem(KEYS.image); } catch { /* ignore */ }
    return false;
  }
  return setItem(KEYS.image, { dataUrl, meta });
}

const timers = new Map<string, { t: ReturnType<typeof setTimeout>; fn: () => void }>();
function debounced(key: string, ms: number, fn: () => void) {
  const existing = timers.get(key);
  if (existing) clearTimeout(existing.t);
  timers.set(key, {
    t: setTimeout(() => { timers.delete(key); fn(); }, ms),
    fn,
  });
}

/** Runs every pending debounced write immediately (called when the page is hidden/unloaded). */
export function flushPendingWrites() {
  const pending = [...timers.values()];
  timers.clear();
  pending.forEach(({ t, fn }) => { clearTimeout(t); fn(); });
}

let resync: (() => void) | null = null;

/** Cancels pending debounced writes and treats the current state as already saved. */
export function cancelPendingWrites() {
  timers.forEach(({ t }) => clearTimeout(t));
  timers.clear();
  resync?.();
}

export function attachPersistence(store: AppStore): () => void {
  let prev = store.getState();
  resync = () => { prev = store.getState(); };
  return store.subscribe(() => {
    const s = store.getState();
    const docChanged = s.document.present !== prev.document.present || s.document.past !== prev.document.past || s.document.future !== prev.document.future;
    if (docChanged || s.prefs.persistHistory !== prev.prefs.persistHistory) {
      // Settings and history are written together so a reload can never see a present state that
      // disagrees with its undo stack (see DECISIONS.md).
      debounced("document", 500, () => {
        const st = store.getState();
        setItem(KEYS.settings, st.document.present);
        if (!st.prefs.persistHistory) { try { localStorage.removeItem(KEYS.history); } catch { /* ignore */ } return; }
        setItem(KEYS.history, { past: st.document.past.slice(-HISTORY_CAP), future: st.document.future.slice(0, HISTORY_CAP) });
      });
    }
    const v = s.view, pv = prev.view;
    if (v.viewMode !== pv.viewMode || v.previewBackground !== pv.previewBackground || v.showOutlines !== pv.showOutlines || v.comparePosition !== pv.comparePosition) {
      debounced("view", 500, () => {
        const x = store.getState().view;
        setItem(KEYS.view, { viewMode: x.viewMode, previewBackground: x.previewBackground, showOutlines: x.showOutlines, comparePosition: x.comparePosition });
      });
    }
    if (s.prefs !== prev.prefs) {
      setItem(KEYS.prefs, s.prefs);
      if (!s.prefs.restoreLastImage && prev.prefs.restoreLastImage) {
        try { localStorage.removeItem(KEYS.image); } catch { /* ignore */ }
      }
    }
    prev = s;
  });
}

/** Flushes pending writes when the tab is hidden or unloaded so a quick reload never loses the last edits. */
export function attachFlushOnHide(): () => void {
  const onHide = () => { if (document.visibilityState === "hidden") flushPendingWrites(); };
  window.addEventListener("pagehide", flushPendingWrites);
  document.addEventListener("visibilitychange", onHide);
  return () => {
    window.removeEventListener("pagehide", flushPendingWrites);
    document.removeEventListener("visibilitychange", onHide);
  };
}
