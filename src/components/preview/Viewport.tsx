import { useEffect, useRef, type ReactNode } from "react";
import { useAppDispatch, useAppSelector } from "../../state/hooks";
import { viewActions } from "../../state/slices/viewSlice";
import styles from "./preview.module.css";

const BG = { checker: styles.bgChecker, white: styles.bgWhite, black: styles.bgBlack } as const;

type Props = { label: string; children: ReactNode; testId: string; clipped?: ReactNode; clipLeft?: number };

/** Zoom/pan surface. Zoom and pan live in Redux (non-undoable) so both panes stay in sync. */
export function Viewport({ label, children, testId, clipped, clipLeft = 0 }: Props) {
  const dispatch = useAppDispatch();
  const { zoom, panX, panY, previewBackground } = useAppSelector((s) => s.view);
  const ref = useRef<HTMLDivElement>(null);
  const live = useRef({ zoom, panX, panY });
  live.current = { zoom, panX, panY };
  const drag = useRef<{ x: number; y: number; px: number; py: number } | null>(null);

  // Non-passive wheel listener so we can preventDefault page scroll while zooming.
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const onWheel = (e: WheelEvent) => {
      e.preventDefault();
      dispatch(viewActions.zoomSet(live.current.zoom * (e.deltaY < 0 ? 1.1 : 1 / 1.1)));
    };
    el.addEventListener("wheel", onWheel, { passive: false });
    return () => el.removeEventListener("wheel", onWheel);
  }, [dispatch]);

  return (
    <div
      ref={ref}
      className={`${styles.viewport} ${BG[previewBackground]}`}
      role="group"
      aria-label={`${label} preview. Use plus and minus to zoom, zero to fit.`}
      tabIndex={0}
      data-testid={testId}
      onPointerDown={(e) => {
        if ((e.target as HTMLElement).closest("[data-no-pan]")) return;
        drag.current = { x: e.clientX, y: e.clientY, px: live.current.panX, py: live.current.panY };
        e.currentTarget.setPointerCapture(e.pointerId);
      }}
      onPointerMove={(e) => {
        const d = drag.current;
        if (d) dispatch(viewActions.panSet({ x: d.px + e.clientX - d.x, y: d.py + e.clientY - d.y }));
      }}
      onPointerUp={() => { drag.current = null; }}
      onPointerCancel={() => { drag.current = null; }}
      onKeyDown={(e) => {
        if (e.key === "+" || e.key === "=") dispatch(viewActions.zoomSet(live.current.zoom * 1.25));
        else if (e.key === "-") dispatch(viewActions.zoomSet(live.current.zoom / 1.25));
        else if (e.key === "0") dispatch(viewActions.viewFitted());
        else if (e.key.startsWith("Arrow") && e.target === e.currentTarget) {
          const step = 30;
          const dx = e.key === "ArrowLeft" ? step : e.key === "ArrowRight" ? -step : 0;
          const dy = e.key === "ArrowUp" ? step : e.key === "ArrowDown" ? -step : 0;
          dispatch(viewActions.panSet({ x: live.current.panX + dx, y: live.current.panY + dy }));
        }
      }}
    >
      <div className={styles.stage} style={{ transform: `translate(${panX}px, ${panY}px) scale(${zoom})` }}>{children}</div>
      {clipped ? (
        <div className={styles.clipper} style={{ clipPath: `inset(0 0 0 ${clipLeft * 100}%)` }}>
          <div className={styles.stage} style={{ transform: `translate(${panX}px, ${panY}px) scale(${zoom})` }}>{clipped}</div>
        </div>
      ) : null}
    </div>
  );
}
