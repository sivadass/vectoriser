import { useStore } from "react-redux";
import styles from "../layout/layout.module.css";
import { useAppSelector } from "../../state/hooks";
import { selectCanRedo, selectCanUndo } from "../../state/selectors";
import { doRedo, doUndo } from "../../state/history";
import type { AppStore } from "../../state/store";

export function useHistoryDeps() {
  const store = useStore() as AppStore;
  return { dispatch: store.dispatch as (a: never) => unknown, getDoc: () => store.getState().document } as unknown as Parameters<typeof doUndo>[0];
}

export function UndoRedoButtons() {
  const deps = useHistoryDeps();
  const canUndo = useAppSelector(selectCanUndo);
  const canRedo = useAppSelector(selectCanRedo);
  return (
    <>
      <button type="button" className={styles.iconBtn} disabled={!canUndo} onClick={() => doUndo(deps)} aria-label="Undo (Ctrl+Z)" title="Undo (Ctrl+Z)" data-testid="undo-button"><span className="material-symbols-outlined" aria-hidden="true">undo</span></button>
      <button type="button" className={styles.iconBtn} disabled={!canRedo} onClick={() => doRedo(deps)} aria-label="Redo (Ctrl+Shift+Z)" title="Redo (Ctrl+Shift+Z)" data-testid="redo-button"><span className="material-symbols-outlined" aria-hidden="true">redo</span></button>
    </>
  );
}
