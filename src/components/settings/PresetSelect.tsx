import { useState } from "react";
import { Button, Container, FormControls } from "cleanplate";
import { ConfirmDialog } from "cleanplate";
import { PRESETS } from "../../state/presets";
import { useAppDispatch } from "../../state/hooks";
import { documentActions } from "../../state/slices/documentSlice";

export function PresetSelect() {
  const dispatch = useAppDispatch();
  const [confirm, setConfirm] = useState(false);
  return (
    <Container padding="0" margin={["0", "b-3"]} gap="2">
      <FormControls.Select
        label="Preset"
        placeholder="Choose a preset…"
        searchable={false}
        options={PRESETS.map((p) => ({ label: p.label, value: p.id }))}
        dataTestId="preset-select"
        isFluid
        onChange={(o) => {
          if (!o || Array.isArray(o)) return;
          const p = PRESETS.find((x) => x.id === o.value);
          if (p) dispatch(documentActions.presetApplied({ label: p.label, settings: p.settings }));
        }}
      />
      <Button variant="ghost" size="small" prefixIcon="restart_alt" onClick={() => setConfirm(true)} data-testid="reset-defaults">Reset to defaults</Button>
      <ConfirmDialog
        isOpen={confirm}
        title="Reset to defaults?"
        description="All tracing options return to their defaults. You can undo this."
        primaryButtonLabel="Reset"
        onPrimaryButtonClick={() => dispatch(documentActions.settingsReset())}
        onClose={() => setConfirm(false)}
      />
    </Container>
  );
}
