import { useEffect, useMemo, useState } from "react";
import { useAppSelector } from "../../state/hooks";
import { assetRegistry } from "../../state/assetRegistry";
import { removeLayers, toOutlines } from "../../engine/svgBuilder";

/** SVG text for the current result with hidden layers removed (what export uses; `outlines` is preview-only). */
export function useTracedSvgText(outlines: boolean): string | null {
  const resultKey = useAppSelector((s) => s.trace.resultKey);
  const hidden = useAppSelector((s) => s.document.present.hiddenLayerIds);
  const status = useAppSelector((s) => s.trace.status);
  return useMemo(() => {
    void status;
    if (!resultKey) return null;
    const cached = assetRegistry.traces.get(resultKey);
    if (!cached) return null;
    const svg = removeLayers(cached.svg, hidden);
    return outlines ? toOutlines(svg) : svg;
  }, [resultKey, hidden, outlines, status]);
}

export function useBlobUrl(text: string | null, type = "image/svg+xml"): string | null {
  const [url, setUrl] = useState<string | null>(null);
  useEffect(() => {
    if (text === null) { setUrl(null); return; }
    const u = URL.createObjectURL(new Blob([text], { type }));
    setUrl(u);
    return () => URL.revokeObjectURL(u);
  }, [text, type]);
  return url;
}

export function useOriginalUrl(): string | null {
  const imageId = useAppSelector((s) => s.image.imageId);
  return imageId && assetRegistry.image?.imageId === imageId ? assetRegistry.image.url : null;
}
