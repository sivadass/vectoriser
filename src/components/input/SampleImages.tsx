import { Button, Container } from "cleanplate";
import { useApp } from "../AppContext";

export const SAMPLES = [
  { file: "logo.png", label: "Logo", icon: "workspaces" },
  { file: "line-art.png", label: "Line art scan", icon: "draw" },
  { file: "illustration.png", label: "Colour illustration", icon: "palette" },
] as const;

export function SampleImages() {
  const { openSample } = useApp();
  return (
    <Container display="flex" gap="2" padding="0" className="samples" data-testid="samples">
      {SAMPLES.map((s) => (
        <Button key={s.file} variant="outline" size="small" prefixIcon={s.icon} onClick={() => void openSample(s.file)} data-testid={`sample-${s.file.replace(".png", "")}`}>
          {s.label}
        </Button>
      ))}
    </Container>
  );
}
