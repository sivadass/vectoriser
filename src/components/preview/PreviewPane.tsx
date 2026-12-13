import { Alert, Badge, Container, FeedbackState, Spinner, Typography } from "cleanplate";
import { useAppDispatch, useAppSelector } from "../../state/hooks";
import { traceActions } from "../../state/slices/traceSlice";
import { Viewport } from "./Viewport";
import { CompareSlider } from "./CompareSlider";
import { ZoomControls } from "./ZoomControls";
import { useBlobUrl, useOriginalUrl, useTracedSvgText } from "./useTracedSvg";
import styles from "./preview.module.css";

function TracedOverlay() {
  const dispatch = useAppDispatch();
  const status = useAppSelector((s) => s.trace.status);
  const error = useAppSelector((s) => s.trace.error);
  const stats = useAppSelector((s) => s.trace.stats);
  return (
    <>
      {status === "done" && stats && stats.paths === 0 && (
        <div className={styles.center} data-no-pan>
          <FeedbackState variant="empty" icon="search_off" title="Nothing to trace" description="Nothing to trace — try adjusting the threshold." size="small" dataTestId="nothing-to-trace" />
        </div>
      )}
      {status === "error" && error && (
        <div className={styles.center} data-no-pan>
          <Alert variant="error" message={error.message} canDismiss onDismiss={() => dispatch(traceActions.errorDismissed())} />
        </div>
      )}
      {status === "tracing" && (
        <div className={styles.overlay} role="status" aria-label="Tracing" data-testid="tracing-spinner"><Spinner size="large" /></div>
      )}
    </>
  );
}

export function PreviewPane() {
  const viewMode = useAppSelector((s) => s.view.viewMode);
  const comparePos = useAppSelector((s) => s.view.comparePosition);
  const showOutlines = useAppSelector((s) => s.view.showOutlines);
  const scaledTo = useAppSelector((s) => s.trace.scaledTo);
  const compat = useAppSelector((s) => s.trace.compat);
  const originalUrl = useOriginalUrl();
  const svgText = useTracedSvgText(showOutlines);
  const svgUrl = useBlobUrl(svgText);

  const original = originalUrl ? <img className={styles.layer} src={originalUrl} alt="Original image" draggable={false} data-testid="original-img" /> : null;
  const traced = svgUrl ? <img className={styles.layer} src={svgUrl} alt="Traced SVG" draggable={false} data-testid="traced-img" /> : null;

  return (
    <div className={styles.workspace}>
      <Container display="flex" align="center" gap="3" padding="0" className={styles.toolbar}>
        <ZoomControls />
        {scaledTo ? <Badge label={`Scaled to ${scaledTo} px for tracing`} variant="info" /> : null}
        {compat ? <Badge label="Compatibility mode" variant="warning" /> : null}
      </Container>
      {viewMode === "side-by-side" ? (
        <div className={styles.panes}>
          <div className={styles.pane}>
            <Typography variant="small" isBold margin={["0", "b-1"]}>Original</Typography>
            <div className={styles.frame}>
              <Viewport label="Original" testId="viewport-original">{original}</Viewport>
            </div>
          </div>
          <div className={styles.pane}>
            <Typography variant="small" isBold margin={["0", "b-1"]}>Traced SVG</Typography>
            <div className={styles.frame}>
              <Viewport label="Traced SVG" testId="viewport-traced">{traced}</Viewport>
              <TracedOverlay />
            </div>
          </div>
        </div>
      ) : (
        <div className={`${styles.panes} ${styles.panesCompare}`}>
          <div className={styles.pane}>
            <Typography variant="small" isBold margin={["0", "b-1"]}>Original (left) · Traced SVG (right)</Typography>
            <div className={styles.frame}>
              <Viewport label="Comparison" testId="viewport-compare" clipped={traced} clipLeft={comparePos}>{original}</Viewport>
              <CompareSlider />
              <TracedOverlay />
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
