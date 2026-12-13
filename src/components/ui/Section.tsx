import type { ReactNode } from "react";
import styles from "./Section.module.css";

/** Titled group in the settings panel, separated from its neighbours by a hairline (Figma-style property section). */
export function Section({ title, action, children, testId }: { title: string; action?: ReactNode; children: ReactNode; testId?: string }) {
  return (
    <section className={styles.section} data-testid={testId}>
      <header className={styles.head}>
        <h3 className={styles.title}>{title}</h3>
        {action}
      </header>
      <div className={styles.body}>{children}</div>
    </section>
  );
}
