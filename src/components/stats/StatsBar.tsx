import { useAppSelector } from "../../state/hooks";
import styles from "./StatsBar.module.css";

function Stat({ label, value, unit, loading, testId }: { label: string; value: string | number; unit?: string; loading: boolean; testId: string }) {
  return (
    <div className={styles.stat} data-testid={testId}>
      <span className={styles.label}>{label}</span>
      <span className={`${styles.value} ${loading ? styles.loading : ""}`}>
        {value}{unit ? <small>{unit}</small> : null}
      </span>
    </div>
  );
}

export function StatsBar() {
  const stats = useAppSelector((s) => s.trace.stats);
  const loading = useAppSelector((s) => s.trace.status === "tracing" && !s.trace.stats);
  return (
    <div className={styles.bar} data-testid="stats-bar">
      <Stat label="Paths" value={stats?.paths ?? "–"} loading={loading} testId="stat-paths" />
      <Stat label="Nodes" value={stats?.nodes ?? "–"} loading={loading} testId="stat-nodes" />
      <Stat label="SVG size" value={stats ? (stats.bytes / 1024).toFixed(1) : "–"} unit={stats ? "KB" : undefined} loading={loading} testId="stat-size" />
      <Stat label="Trace time" value={stats ? stats.ms : "–"} unit={stats ? "ms" : undefined} loading={loading} testId="stat-time" />
    </div>
  );
}
