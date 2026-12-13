import { Container, FormControls } from "cleanplate";
import { useSettings } from "./useSettings";
import { MODE_GROUPS, MODE_LABELS, isMultiple } from "../../state/presets";
import type { ScanMode } from "../../types";
import type { RadioOption } from "cleanplate/dist/components/form-controls/Radio";

export function ModeSelector() {
  const { settings, commit } = useSettings();
  const group = isMultiple(settings.mode) ? "multiple" : "single";
  const modes = MODE_GROUPS[group];
  return (
    <Container padding="0" gap="3" margin={["0", "b-3"]}>
      <FormControls.SegmentedControl
        name="scan-group"
        label="Scan type"
        options={[
          { label: "Single scan", value: "single", dataTestId: "group-single" },
          { label: "Multiple scans", value: "multiple", dataTestId: "group-multiple" },
        ]}
        value={group}
        onChange={(v) => {
          if (v === group) return;
          commit("mode", MODE_GROUPS[v as "single" | "multiple"][0] as ScanMode);
        }}
        isFluid
      />
      <FormControls.Radio
        name="scan-mode"
        label="Mode"
        options={modes.map((m) => ({ label: MODE_LABELS[m], value: m, dataTestId: `mode-${m}` })) as [RadioOption, ...RadioOption[]]}
        value={settings.mode}
        onChange={(v) => commit("mode", v as ScanMode)}
      />
    </Container>
  );
}
