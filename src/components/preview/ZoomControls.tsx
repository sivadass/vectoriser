import { Button, Container, FormControls, MenuList, Typography } from "cleanplate";
import { useAppDispatch, useAppSelector } from "../../state/hooks";
import { viewActions } from "../../state/slices/viewSlice";

export function ZoomControls() {
  const dispatch = useAppDispatch();
  const { zoom, showOutlines, previewBackground, viewMode } = useAppSelector((s) => s.view);
  return (
    <Container display="flex" align="center" gap="3" padding="0" className="toolbar-wrap">
      <Container display="flex" align="center" gap="1" padding="0">
        <Button variant="outline" size="small" prefixIcon="zoom_out" aria-label="Zoom out" onClick={() => dispatch(viewActions.zoomSet(zoom / 1.25))} data-testid="zoom-out" />
        <Typography variant="small" margin={["0", "x-1"]} aria-live="off" data-testid="zoom-label">{Math.round(zoom * 100)}%</Typography>
        <Button variant="outline" size="small" prefixIcon="zoom_in" aria-label="Zoom in" onClick={() => dispatch(viewActions.zoomSet(zoom * 1.25))} data-testid="zoom-in" />
        <Button variant="outline" size="small" prefixIcon="fit_screen" onClick={() => dispatch(viewActions.viewFitted())} data-testid="zoom-fit">Fit</Button>
      </Container>
      <FormControls.Toggle label="Show outlines" checked={showOutlines} onChange={(v) => dispatch(viewActions.showOutlinesSet(v))} dataTestId="outlines-toggle" />
      <MenuList
        direction="horizontal"
        size="small"
        activeItem={previewBackground}
        items={[{ label: "Checker", value: "checker" }, { label: "White", value: "white" }, { label: "Black", value: "black" }]}
        onMenuClick={(i) => dispatch(viewActions.previewBackgroundSet(i.value as "checker" | "white" | "black"))}
      />
      <MenuList
        direction="horizontal"
        size="small"
        activeItem={viewMode}
        items={[{ label: "Side by side", value: "side-by-side" }, { label: "Compare", value: "compare" }]}
        onMenuClick={(i) => dispatch(viewActions.viewModeSet(i.value as "side-by-side" | "compare"))}
      />
    </Container>
  );
}
