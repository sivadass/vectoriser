import { useEffect, useId, useRef, useState } from "react";
import { FormControls } from "cleanplate";
import styles from "./RangeField.module.css";

export type RangeFieldProps = {
  label: string;
  min: number;
  max: number;
  step: number;
  value: number;
  /** Fires continuously while dragging. */
  onChange: (value: number) => void;
  /** Fires once when the user finishes a change (release / key press / stepper edit). */
  onCommit: (value: number) => void;
  disabled?: boolean;
  helpText?: string;
  /** Optional unit appended to the spoken value, e.g. "px". */
  unit?: string;
  dataTestId?: string;
};

const decimals = (step: number) => (String(step).split(".")[1] ?? "").length;
const clamp = (n: number, a: number, b: number) => Math.min(b, Math.max(a, n));

/**
 * Labelled native range slider paired with a CleanPlate numeric Stepper bound to the same value.
 * Written without app-specific imports so it can be contributed to CleanPlate (see DECISIONS.md).
 */
export function RangeField({ label, min, max, step, value, onChange, onCommit, disabled, helpText, unit, dataTestId }: RangeFieldProps) {
  const id = useId();
  const ref = useRef<HTMLInputElement>(null);
  const latest = useRef({ onCommit });
  latest.current = { onCommit };
  const [text, setText] = useState(String(value));
  const dp = decimals(step);

  useEffect(() => {
    ref.current?.style.setProperty("--fill", `${max > min ? ((value - min) / (max - min)) * 100 : 0}%`);
  }, [value, min, max]);

  useEffect(() => { setText(Number.isFinite(value) ? value.toFixed(dp) : String(value)); }, [value, dp]);

  // The native `change` event fires once on release (mouse/touch) and per key press — exactly the commit semantics we need.
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const handler = () => latest.current.onCommit(Number(el.value));
    el.addEventListener("change", handler);
    return () => el.removeEventListener("change", handler);
  }, []);

  const spoken = `${value.toFixed(dp)}${unit ? ` ${unit}` : ""}`;
  const applyText = (raw: string) => {
    setText(raw);
    const n = Number(raw);
    if (raw.trim() === "" || !Number.isFinite(n)) return;
    const v = Number(clamp(n, min, max).toFixed(dp));
    if (v !== value) {
      onChange(v);
      onCommit(v);
    }
  };

  return (
    <div className={styles.field}>
      <div className={styles.head}>
        <label htmlFor={id} className={styles.label}>{label}</label>
        <div className={styles.stepper}>
          <FormControls.Stepper
            size="small"
            value={text}
            min={min}
            max={max}
            step={step}
            isDisabled={disabled}
            dataTestId={dataTestId ? `${dataTestId}-number` : undefined}
            onChange={(e) => applyText(e.target.value)}
          />
        </div>
      </div>
      <input
        ref={ref}
        id={id}
        type="range"
        className={styles.range}
        min={min}
        max={max}
        step={step}
        value={value}
        disabled={disabled}
        aria-valuetext={spoken}
        data-testid={dataTestId ? `${dataTestId}-range` : undefined}
        onChange={(e) => onChange(Number(e.target.value))}
      />
      {helpText ? <p className={styles.help}>{helpText}</p> : null}
    </div>
  );
}
