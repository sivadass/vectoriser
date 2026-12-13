import { Container, FormControls } from "cleanplate";
import { useSettings } from "./useSettings";
import { RangeField } from "../ui/RangeField";
import { isMultiple } from "../../state/presets";

/** Options specific to the chosen mode (threshold, colour counts, smooth/stack/remove background…). */
export function ModeOptions() {
  const { settings: s, commit, preview } = useSettings();
  return (
    <Container padding="0" margin={["0", "b-3"]}>
      {s.mode === "brightness-cutoff" && (
        <>
          <RangeField label="Brightness threshold" min={0} max={255} step={1} value={s.threshold} dataTestId="threshold"
            onChange={(v) => preview("threshold", v)} onCommit={(v) => commit("threshold", v)} />
          <FormControls.Checkbox name="invert" label="Options" options={[{ label: "Invert image", value: "invert", dataTestId: "opt-invert" }]}
            value={s.invert ? ["invert"] : []} onChange={(v) => commit("invert", v.includes("invert"))} />
        </>
      )}
      {s.mode === "edge-detection" && (
        <RangeField label="Edge threshold" min={0} max={255} step={1} value={s.edgeThreshold} dataTestId="edge-threshold"
          onChange={(v) => preview("edgeThreshold", v)} onCommit={(v) => commit("edgeThreshold", v)} />
      )}
      {s.mode === "quantize-single" && (
        <RangeField label="Number of colours" min={2} max={64} step={1} value={s.quantColors} dataTestId="quant-colors"
          onChange={(v) => preview("quantColors", v)} onCommit={(v) => commit("quantColors", v)} />
      )}
      {s.mode === "brightness-steps" && (
        <RangeField label="Scans" min={2} max={64} step={1} value={s.brightnessSteps} dataTestId="steps"
          onChange={(v) => preview("brightnessSteps", v)} onCommit={(v) => commit("brightnessSteps", v)} />
      )}
      {(s.mode === "colors" || s.mode === "greys") && (
        <RangeField label={s.mode === "colors" ? "Number of colours" : "Number of greys"} min={2} max={64} step={1} value={s.colors} dataTestId="colors"
          onChange={(v) => preview("colors", v)} onCommit={(v) => commit("colors", v)} />
      )}
      {isMultiple(s.mode) && (
        <FormControls.Checkbox
          name="multi-options"
          label="Multiple-scan options"
          options={[
            { label: "Smooth", value: "smooth", dataTestId: "opt-smooth" },
            { label: "Stack scans", value: "stack", dataTestId: "opt-stack" },
            { label: "Remove background", value: "removeBackground", dataTestId: "opt-remove-bg" },
          ]}
          value={[s.smooth && "smooth", s.stack && "stack", s.removeBackground && "removeBackground"].filter(Boolean) as string[]}
          onChange={(v) => {
            const set = new Set(v.map(String));
            if (set.has("smooth") !== s.smooth) commit("smooth", set.has("smooth"));
            if (set.has("stack") !== s.stack) commit("stack", set.has("stack"));
            if (set.has("removeBackground") !== s.removeBackground) commit("removeBackground", set.has("removeBackground"));
          }}
        />
      )}
    </Container>
  );
}
