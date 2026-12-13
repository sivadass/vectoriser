import { Alert, Container, FormControls, Typography } from "cleanplate";
import { useApp } from "../AppContext";
import { SampleImages } from "../input/SampleImages";
import { PresetSelect } from "../settings/PresetSelect";
import { ModeSelector } from "../settings/ModeSelector";
import { ModeOptions } from "../settings/ModeOptions";
import { TraceOptions } from "../settings/TraceOptions";
import { AdvancedSettings } from "../settings/AdvancedSettings";
import { LayerList } from "../layers/LayerList";
import { useAppSelector } from "../../state/hooks";

export function SidebarPanel() {
  const { requestOpen, inputError, dismissError } = useApp();
  const hasImage = useAppSelector((s) => s.image.imageId !== null);
  return (
    <Container padding="0" gap="3" data-testid="sidebar">
      {hasImage && inputError ? <Alert variant="error" message={inputError} canDismiss onDismiss={dismissError} margin="b-3" /> : null}
      <Container padding="0" margin={["0", "b-3"]}>
        <FormControls.File
          name="open-image"
          label="Open image"
          accept="image/png,image/jpeg,image/webp,image/gif,image/bmp,.svg"
          buttonLabel="Open image…"
          dataTestId="sidebar-file"
          onChange={(files) => { if (files[0]) requestOpen(files[0]); }}
        />
        {hasImage ? (
          <>
            <Typography variant="small" margin={["2", "b-1"]}>Samples</Typography>
            <SampleImages />
          </>
        ) : null}
      </Container>
      <PresetSelect />
      <ModeSelector />
      <ModeOptions />
      <TraceOptions />
      <LayerList />
      <AdvancedSettings />
    </Container>
  );
}
