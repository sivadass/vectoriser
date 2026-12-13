import { useEffect, useRef, useState } from "react";
import { Toast } from "cleanplate";
import type { ToastRefHandle } from "cleanplate";
import { subscribe } from "../../state/notifier";
import styles from "./ToastHost.module.css";

/** Hosts the imperative CleanPlate Toast plus the polite aria-live region (NFR-22). */
export function ToastHost() {
  const ref = useRef<ToastRefHandle>(null);
  const [live, setLive] = useState("");
  useEffect(
    () =>
      subscribe((e) => {
        if (e.kind === "toast") ref.current?.addMessage({ mode: e.mode, message: e.message });
        else setLive(e.message);
      }),
    [],
  );
  return (
    <>
      <Toast ref={ref} autoClose autoCloseTime={5000} />
      <div className={styles.live} role="status" aria-live="polite" aria-atomic="true" data-testid="live-region">{live}</div>
    </>
  );
}
