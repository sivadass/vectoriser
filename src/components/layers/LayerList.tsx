import { Badge, Container, FormControls, Typography } from "cleanplate";
import { useAppDispatch, useAppSelector } from "../../state/hooks";
import { documentActions } from "../../state/slices/documentSlice";
import { isMultiple } from "../../state/presets";
import styles from "./LayerList.module.css";

export function LayerList() {
  const dispatch = useAppDispatch();
  const layers = useAppSelector((s) => s.trace.layers);
  const hidden = useAppSelector((s) => s.document.present.hiddenLayerIds);
  const multiple = useAppSelector((s) => isMultiple(s.document.present.settings.mode));
  if (!multiple || layers.length === 0) return null;
  // Show top (darkest) layer first.
  const rows = [...layers].reverse();
  return (
    <Container padding="0" margin={["0", "b-3"]} gap="2" data-testid="layer-list">
      <Typography variant="small" isBold margin={["0", "b-1"]}>Colour layers</Typography>
      {rows.map((l, i) => (
        <Container key={l.id} display="flex" align="center" justify="space-between" gap="2" padding={["1", "y-1"]}>
          <Container display="flex" align="center" gap="2" padding="0">
            <svg className={styles.swatch} viewBox="0 0 1 1" aria-hidden="true"><rect width="1" height="1" fill={l.color} /></svg>
            <Badge label={`${l.pixelPercent}%`} variant="default" appearance="outline" />
          </Container>
          <FormControls.Toggle
            label={l.color.toUpperCase()}
            checked={!hidden.includes(l.id)}
            onChange={() => dispatch(documentActions.layerVisibilityToggled(l.id))}
            dataTestId={`layer-toggle-${rows.length - 1 - i}`}
          />
        </Container>
      ))}
    </Container>
  );
}
