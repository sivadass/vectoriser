import { useRef } from "react";
import { useAppDispatch, useAppSelector } from "../../state/hooks";
import { viewActions } from "../../state/slices/viewSlice";
import styles from "./preview.module.css";

/** Draggable divider for compare mode. Rendered over the viewport (not inside the zoomed stage). */
export function CompareSlider() {
  const dispatch = useAppDispatch();
  const pos = useAppSelector((s) => s.view.comparePosition);
  const wrap = useRef<HTMLDivElement>(null);
  const dragging = useRef(false);
  const setFromX = (clientX: number) => {
    const el = wrap.current?.parentElement;
    if (!el) return;
    const r = el.getBoundingClientRect();
    dispatch(viewActions.comparePositionSet((clientX - r.left) / r.width));
  };
  return (
    <div ref={wrap} className={styles.divider} style={{ left: `${pos * 100}%` }} data-no-pan>
      <button
        type="button"
        className={styles.dividerHandle}
        role="slider"
        aria-label="Comparison divider"
        aria-orientation="horizontal"
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={Math.round(pos * 100)}
        data-testid="compare-handle"
        onPointerDown={(e) => { dragging.current = true; e.currentTarget.setPointerCapture(e.pointerId); e.stopPropagation(); }}
        onPointerMove={(e) => { if (dragging.current) setFromX(e.clientX); }}
        onPointerUp={() => { dragging.current = false; }}
        onKeyDown={(e) => {
          if (e.key === "ArrowLeft") { e.preventDefault(); dispatch(viewActions.comparePositionSet(pos - 0.05)); }
          if (e.key === "ArrowRight") { e.preventDefault(); dispatch(viewActions.comparePositionSet(pos + 0.05)); }
        }}
      />
    </div>
  );
}
