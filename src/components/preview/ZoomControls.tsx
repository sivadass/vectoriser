import { FormControls } from "cleanplate";
import styles from "./toolbar.module.css";
import { useAppDispatch, useAppSelector } from "../../state/hooks";
import { viewActions } from "../../state/slices/viewSlice";

const Sym = ({ n }: { n: string }) => <span className="material-symbols-outlined" aria-hidden="true">{n}</span>;

export function ZoomControls() {
  const dispatch = useAppDispatch();
  const { zoom, showOutlines, previewBackground, viewMode } = useAppSelector((s) => s.view);
  const Seg = <T extends string>({ items, value, onPick, label }: { items: { label: string; value: T }[]; value: T; onPick: (v: T) => void; label: string }) => (
    <div className={styles.seg} role="group" aria-label={label}>
      {items.map((i) => (
        <button key={i.value} type="button" className={`${styles.segBtn} ${i.value === value ? styles.segOn : ""}`} aria-pressed={i.value === value} onClick={() => onPick(i.value)}>{i.label}</button>
      ))}
    </div>
  );
  return (
    <div className={styles.pill} role="toolbar" aria-label="View controls">
      <div className={styles.group}>
        <button type="button" className={styles.tool} aria-label="Zoom out" onClick={() => dispatch(viewActions.zoomSet(zoom / 1.25))} data-testid="zoom-out"><Sym n="remove" /></button>
        <span className={styles.zoom} aria-live="off" data-testid="zoom-label">{Math.round(zoom * 100)}%</span>
        <button type="button" className={styles.tool} aria-label="Zoom in" onClick={() => dispatch(viewActions.zoomSet(zoom * 1.25))} data-testid="zoom-in"><Sym n="add" /></button>
        <button type="button" className={styles.toolText} onClick={() => dispatch(viewActions.viewFitted())} data-testid="zoom-fit"><Sym n="fit_screen" />Fit</button>
      </div>
      <span className={styles.sep} />
      <Seg label="Preview background" value={previewBackground} onPick={(v) => dispatch(viewActions.previewBackgroundSet(v))}
        items={[{ label: "Checker", value: "checker" }, { label: "White", value: "white" }, { label: "Black", value: "black" }]} />
      <span className={styles.sep} />
      <Seg label="View mode" value={viewMode} onPick={(v) => dispatch(viewActions.viewModeSet(v))}
        items={[{ label: "Side by side", value: "side-by-side" }, { label: "Compare", value: "compare" }]} />
      <span className={styles.sep} />
      <div className={styles.toggle}>
        <FormControls.Toggle label="Outlines" checked={showOutlines} onChange={(v) => dispatch(viewActions.showOutlinesSet(v))} dataTestId="outlines-toggle" />
      </div>
    </div>
  );
}
