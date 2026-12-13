import { useStore } from "react-redux";
import { Button, Container, Dropdown, MenuList } from "cleanplate";
import { useAppSelector } from "../../state/hooks";
import { baseName, downloadBlob } from "../../utils/download";
import { toast } from "../../state/notifier";
import { currentExportSvg, svgToPngBlob } from "./exporters";
import type { AppStore } from "../../state/store";

export function ExportMenu() {
  const store = useStore() as AppStore;
  const ready = useAppSelector((s) => s.trace.resultKey !== null && s.trace.status !== "idle");
  const fileName = useAppSelector((s) => s.image.fileName);

  const svgOrWarn = () => {
    const svg = currentExportSvg(store.getState());
    if (!svg) toast("warning", "Nothing to export yet.");
    return svg;
  };
  const downloadSvg = () => {
    const svg = svgOrWarn();
    if (svg) downloadBlob(new Blob([svg], { type: "image/svg+xml" }), `${baseName(fileName)}-traced.svg`);
  };
  const copySvg = async () => {
    const svg = svgOrWarn();
    if (!svg) return;
    try {
      await navigator.clipboard.writeText(svg);
      toast("success", "SVG copied");
    } catch {
      toast("error", "Couldn't copy to the clipboard. Check browser permissions.");
    }
  };
  const downloadPng = async (scale: number) => {
    const svg = svgOrWarn();
    if (!svg) return;
    try {
      const { originalWidth, originalHeight } = store.getState().image;
      const blob = await svgToPngBlob(svg, originalWidth, originalHeight, scale);
      downloadBlob(blob, `${baseName(fileName)}-traced${scale > 1 ? `@${scale}x` : ""}.png`);
    } catch (e) {
      toast("error", e instanceof Error ? e.message : "PNG export failed.");
    }
  };

  return (
    <Container display="flex" align="center" gap="2" padding="0">
      <Button size="small" prefixIcon="download" isDisabled={!ready} onClick={downloadSvg} data-testid="download-svg">Download SVG</Button>
      <Dropdown
        placement="top-start"
        trigger={<Button size="small" variant="outline" suffixIcon="arrow_drop_down" isDisabled={!ready} data-testid="export-menu">Export</Button>}
        content={
          <MenuList
            direction="vertical"
            size="small"
            variant="light"
            items={[
              { label: "Download SVG", value: "svg", icon: "download" },
              { label: "Copy SVG", value: "copy", icon: "content_copy" },
              { label: "Download PNG 1×", value: "png1", icon: "image" },
              { label: "Download PNG 2×", value: "png2", icon: "image" },
              { label: "Download PNG 4×", value: "png4", icon: "image" },
            ]}
            onMenuClick={(i) => {
              if (i.value === "svg") downloadSvg();
              else if (i.value === "copy") void copySvg();
              else void downloadPng(Number(i.value.replace("png", "")));
            }}
          />
        }
      />
    </Container>
  );
}
