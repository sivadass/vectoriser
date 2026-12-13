import { Container, FormControls } from "cleanplate";
import { useSettings } from "./useSettings";
import { RangeField } from "../ui/RangeField";

export function TraceOptions() {
  const { settings: s, commit, preview } = useSettings();
  return (
    <Container padding="0" margin={["0", "b-3"]}>
      <RangeField label="Speckles (suppress)" min={0} max={100} step={1} value={s.speckles} dataTestId="speckles"
        onChange={(v) => preview("speckles", v)} onCommit={(v) => commit("speckles", v)} helpText="Ignore blobs smaller than this many pixels." />
      <RangeField label="Smooth corners" min={0} max={1.34} step={0.01} value={s.cornerSmooth} dataTestId="corners"
        onChange={(v) => preview("cornerSmooth", v)} onCommit={(v) => commit("cornerSmooth", v)} />
      <FormControls.Checkbox name="optimize-paths" label="Path optimization" options={[{ label: "Optimize paths", value: "opt", dataTestId: "opt-optimize" }]}
        value={s.optimizePaths ? ["opt"] : []} onChange={(v) => commit("optimizePaths", v.includes("opt"))} />
      <RangeField label="Optimization tolerance" min={0} max={5} step={0.05} value={s.optTolerance} disabled={!s.optimizePaths} dataTestId="tolerance"
        onChange={(v) => preview("optTolerance", v)} onCommit={(v) => commit("optTolerance", v)} />
    </Container>
  );
}
