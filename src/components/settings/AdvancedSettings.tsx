import { useState } from "react";
import { useStore } from "react-redux";
import { Accordion, Badge, Button, ConfirmDialog, Container, FormControls } from "cleanplate";
import { useSettings } from "./useSettings";
import { RangeField } from "../ui/RangeField";
import { useAppDispatch, useAppSelector } from "../../state/hooks";
import { prefsActions, type PrefsState } from "../../state/slices/prefsSlice";
import { clearSavedDataAndReset } from "../../state/actions";
import { toast } from "../../state/notifier";
import type { AppStore } from "../../state/store";
import type { TurnPolicy } from "../../types";

const TURN: TurnPolicy[] = ["black", "white", "left", "right", "minority", "majority", "random"];

function Body() {
  const { settings: s, commit } = useSettings();
  const dispatch = useAppDispatch();
  const store = useStore() as AppStore;
  const prefs = useAppSelector((st) => st.prefs);
  const restorable = useAppSelector((st) => st.image.restorable);
  const hasImage = useAppSelector((st) => st.image.imageId !== null);
  const [confirm, setConfirm] = useState(false);
  const set = <K extends keyof PrefsState>(key: K, value: PrefsState[K]) => dispatch(prefsActions.prefChanged({ key, value }));
  return (
    <Container padding="0" gap="3">
      <FormControls.Select
        label="Turn policy"
        searchable={false}
        options={TURN.map((t) => ({ label: t, value: t }))}
        value={{ label: s.turnPolicy, value: s.turnPolicy }}
        onChange={(o) => { if (o && !Array.isArray(o)) commit("turnPolicy", o.value as TurnPolicy); }}
        dataTestId="turn-policy"
        isFluid
      />
      <RangeField label="Max trace size (px)" min={500} max={4000} step={100} value={prefs.maxTraceSize} unit="px" dataTestId="max-size"
        onChange={() => undefined} onCommit={(v) => set("maxTraceSize", v)} helpText="Larger images are downscaled for tracing; the SVG keeps the original size." />
      <FormControls.Select
        label="Treat transparency as"
        searchable={false}
        options={[{ label: "White", value: "white" }, { label: "Black", value: "black" }]}
        value={{ label: prefs.transparencyAs === "white" ? "White" : "Black", value: prefs.transparencyAs }}
        onChange={(o) => { if (o && !Array.isArray(o)) set("transparencyAs", o.value as PrefsState["transparencyAs"]); }}
        isFluid
      />
      <FormControls.Checkbox
        name="app-prefs"
        label="Preferences"
        options={[
          { label: "Optimize SVG output (SVGO)", value: "optimizeSvg", dataTestId: "pref-optimize" },
          { label: "Restore last image on reload", value: "restoreLastImage", dataTestId: "pref-restore" },
          { label: "Save undo history on reload", value: "persistHistory", dataTestId: "pref-history" },
        ]}
        value={(["optimizeSvg", "restoreLastImage", "persistHistory"] as const).filter((k) => prefs[k])}
        onChange={(v) => {
          for (const k of ["optimizeSvg", "restoreLastImage", "persistHistory"] as const) {
            if (v.includes(k) !== prefs[k]) set(k, v.includes(k));
          }
        }}
      />
      {hasImage && !restorable ? <Badge label="Image won't be restored after reload" variant="info" prefixIcon="info" /> : null}
      <Button variant="outline" size="small" prefixIcon="delete" onClick={() => setConfirm(true)} data-testid="clear-saved">Clear saved data</Button>
      <ConfirmDialog
        isOpen={confirm}
        variant="destructive"
        title="Clear saved data?"
        description="This removes your saved image, settings and history from this device and resets the app."
        primaryButtonLabel="Clear data"
        onPrimaryButtonClick={() => { clearSavedDataAndReset(store); toast("success", "Saved data cleared"); }}
        onClose={() => setConfirm(false)}
      />
    </Container>
  );
}

export function AdvancedSettings() {
  return <Accordion defaultExpandedIndex={-1} items={[{ title: "Advanced", content: <Body /> }]} />;
}
