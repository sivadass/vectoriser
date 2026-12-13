import { useStore } from "react-redux";
import { Button } from "cleanplate";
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
      <Button variant="ghost" size="small" prefixIcon="undo" isDisabled={!canUndo} onClick={() => doUndo(deps)} aria-label="Undo (Ctrl+Z)" title="Undo (Ctrl+Z)" data-testid="undo-button">
        Undo
      </Button>
      <Button variant="ghost" size="small" prefixIcon="redo" isDisabled={!canRedo} onClick={() => doRedo(deps)} aria-label="Redo (Ctrl+Shift+Z)" title="Redo (Ctrl+Shift+Z)" data-testid="redo-button">
        Redo
      </Button>
    </>
  );
}
