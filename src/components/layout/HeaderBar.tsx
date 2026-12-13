import { UndoRedoButtons } from "../history/UndoRedoButtons";
import { HistoryMenu } from "../history/HistoryMenu";
import styles from "./layout.module.css";

type Props = { onShortcuts: () => void; onToggleSidebar: () => void; showSidebarToggle: boolean };

const Sym = ({ name }: { name: string }) => <span className="material-symbols-outlined" aria-hidden="true">{name}</span>;

export function HeaderBar({ onShortcuts, onToggleSidebar, showSidebarToggle }: Props) {
  return (
    <header className={styles.header}>
      <div className={styles.brand}>
        {showSidebarToggle ? (
          <button type="button" className={styles.iconBtn} onClick={onToggleSidebar} aria-label="Open settings" data-testid="open-settings"><Sym name="tune" /></button>
        ) : null}
        <div className={styles.logo}><Sym name="draw" /></div>
        <span className={styles.name}>Browser Image Tracer</span>
        <span className={styles.tag}>SVG</span>
      </div>
      <div className={styles.center} role="toolbar" aria-label="History">
        <UndoRedoButtons />
        <HistoryMenu />
      </div>
      <div className={styles.right}>
        <span className={styles.privacy}><Sym name="lock" />Your image never leaves your device</span>
        <button type="button" className={styles.iconBtn} onClick={onShortcuts} aria-label="Keyboard shortcuts (?)" title="Keyboard shortcuts (?)" data-testid="shortcuts-button"><Sym name="keyboard" /></button>
      </div>
    </header>
  );
}
