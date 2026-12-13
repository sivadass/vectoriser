import { Alert, FormControls } from "cleanplate";
import { useApp } from "../AppContext";
import { SampleImages } from "../input/SampleImages";
import { PresetSelect } from "../settings/PresetSelect";
import { ModeSelector } from "../settings/ModeSelector";
import { ModeOptions } from "../settings/ModeOptions";
import { TraceOptions } from "../settings/TraceOptions";
import { AdvancedSettings } from "../settings/AdvancedSettings";
import { LayerList } from "../layers/LayerList";
import { Section } from "../ui/Section";
import { useAppSelector } from "../../state/hooks";

export function SidebarPanel() {
  const { requestOpen, inputError, dismissError } = useApp();
  const hasImage = useAppSelector((s) => s.image.imageId !== null);
  return (
    <div data-testid="sidebar" data-panel="settings">
      <Section title="Source">
        {hasImage && inputError ? <Alert variant="error" message={inputError} canDismiss onDismiss={dismissError} /> : null}
        <FormControls.File
          name="open-image"
          label="Open image"
          accept="image/png,image/jpeg,image/webp,image/gif,image/bmp,.svg"
          buttonLabel="Open image…"
          dataTestId="sidebar-file"
          onChange={(files) => { if (files[0]) requestOpen(files[0]); }}
        />
        {hasImage ? (
          <div>
            <div className="field-label">Samples</div>
            <SampleImages />
          </div>
        ) : null}
      </Section>
      <Section title="Quick start"><PresetSelect /></Section>
      <Section title="Scan"><ModeSelector /></Section>
      <Section title="Adjust"><ModeOptions /><TraceOptions /></Section>
      <LayerList />
      <Section title="More"><AdvancedSettings /></Section>
    </div>
  );
}
