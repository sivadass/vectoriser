import { useStore } from "react-redux";
import { Dropdown, MenuList } from "cleanplate";
import styles from "../layout/layout.module.css";
import { useAppDispatch, useAppSelector } from "../../state/hooks";
import { selectHistoryEntries } from "../../state/selectors";
import { historyActions } from "../../state/history";
import { announce } from "../../state/notifier";
import type { AppStore } from "../../state/store";

/** FR-77: lists the most recent 20 actions; choosing one jumps to that state. */
function HistoryList({ onClose }: { onClose?: () => void }) {
  const dispatch = useAppDispatch();
  const store = useStore() as AppStore;
  const { items, current } = useAppSelector(selectHistoryEntries);
  const start = Math.max(0, items.length - 20);
  const shown = items.slice(start).reverse(); // newest first
  const menu = shown.map((it) => ({
    label: `${it.index === current ? "● " : ""}${it.label}`,
    value: String(it.index),
  }));
  return (
    <MenuList
      direction="vertical"
      size="small"
      variant="light"
      items={menu}
      activeItem={String(current)}
      onMenuClick={(item) => {
        const target = Number(item.value);
        dispatch(historyActions.jump(target - current));
        announce(`Jumped to: ${store.getState().document.present.lastActionLabel}`);
        onClose?.();
      }}
    />
  );
}

export function HistoryMenu() {
  return (
    <Dropdown
      placement="bottom-start"
      trigger={<button type="button" className={styles.iconBtn} aria-label="History" title="History" data-testid="history-button"><span className="material-symbols-outlined" aria-hidden="true">history</span></button>}
      content={<HistoryList />}
    />
  );
}
