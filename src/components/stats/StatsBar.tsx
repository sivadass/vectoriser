import { Container, Statistic } from "cleanplate";
import { useAppSelector } from "../../state/hooks";

export function StatsBar() {
  const stats = useAppSelector((s) => s.trace.stats);
  const loading = useAppSelector((s) => s.trace.status === "tracing" && !s.trace.stats);
  return (
    <Container display="flex" gap="6" padding="0" justify="flex-start" data-testid="stats-bar">
      <Statistic title="Paths" value={stats?.paths ?? "–"} loading={loading} dataTestId="stat-paths" />
      <Statistic title="Nodes" value={stats?.nodes ?? "–"} loading={loading} dataTestId="stat-nodes" />
      <Statistic title="SVG size" value={stats ? (stats.bytes / 1024).toFixed(1) : "–"} suffix={stats ? " KB" : undefined} loading={loading} dataTestId="stat-size" />
      <Statistic title="Trace time" value={stats ? stats.ms : "–"} suffix={stats ? " ms" : undefined} loading={loading} dataTestId="stat-time" />
    </Container>
  );
}
