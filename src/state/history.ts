import { useEffect } from "react";
import undoable, { ActionCreators, type UndoableOptions } from "redux-undo";
import type { UnknownAction } from "@reduxjs/toolkit";
import { documentActions, documentReducer, type DocumentState } from "./slices/documentSlice";
import { imageActions } from "./slices/imageSlice";
import { announce } from "./notifier";

export const HISTORY_LIMIT = 100;
export const MERGE_WINDOW_MS = 500;

/**
 * Groups rapid `settingChanged` actions for the SAME field (within 500 ms) into one history entry.
 * redux-undo merges consecutive actions that return the same non-null group key.
 */
export function createGroupBy(windowMs = MERGE_WINDOW_MS, now: () => number = Date.now) {
  let last: { field: string; t: number } | null = null;
  let token = 0;
  return (action: UnknownAction): string | null => {
    if (!documentActions.settingChanged.match(action)) {
      last = null;
      return null;
    }
    const t = now();
    const field = action.payload.field;
    if (!(last && last.field === field && t - last.t < windowMs)) token++;
    last = { field, t };
    return `${field}#${token}`;
  };
}

export const undoOptions = (): UndoableOptions<DocumentState> => ({
  limit: HISTORY_LIMIT,
  groupBy: createGroupBy(),
  clearHistoryType: imageActions.imageLoaded.type,
});

export const undoableDocument = () => undoable(documentReducer, undoOptions());

export const historyActions = {
  undo: () => ActionCreators.undo(),
  redo: () => ActionCreators.redo(),
  jump: (n: number) => ActionCreators.jump(n),
};

type HistoryDeps = {
  dispatch: (a: UnknownAction) => unknown;
  getDoc: () => { past: DocumentState[]; present: DocumentState; future: DocumentState[] };
};

export function doUndo({ dispatch, getDoc }: HistoryDeps) {
  const d = getDoc();
  if (!d.past.length) return;
  const label = d.present.lastActionLabel;
  dispatch(historyActions.undo());
  announce(`Undone: ${label}`);
}

export function doRedo({ dispatch, getDoc }: HistoryDeps) {
  const d = getDoc();
  if (!d.future.length) return;
  dispatch(historyActions.redo());
  announce(`Redone: ${getDoc().present.lastActionLabel}`);
}

function isTextEntry(el: EventTarget | null): boolean {
  if (!(el instanceof HTMLElement)) return false;
  if (el.isContentEditable || el instanceof HTMLTextAreaElement) return true;
  if (el instanceof HTMLInputElement) {
    // Range/checkbox/file inputs have no text undo, so shortcuts stay active there.
    return !["range", "checkbox", "radio", "button", "file", "submit"].includes(el.type);
  }
  return false;
}

/** Single place that wires Ctrl/Cmd+Z, Ctrl/Cmd+Shift+Z and Ctrl+Y. Ignored while typing in text fields. */
export function useHistoryShortcuts(deps: HistoryDeps) {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (!(e.ctrlKey || e.metaKey) || e.altKey) return;
      if (isTextEntry(e.target)) return;
      const k = e.key.toLowerCase();
      if (k === "z" && !e.shiftKey) { e.preventDefault(); doUndo(deps); }
      else if ((k === "z" && e.shiftKey) || (k === "y" && !e.metaKey)) { e.preventDefault(); doRedo(deps); }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [deps]);
}
