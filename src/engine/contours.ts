/**
 * Pure-JS fallback tracer (used only when WebAssembly is unavailable — "Compatibility mode").
 * Traces pixel-boundary polygons of a binary mask. Output uses the same coordinate system as the
 * Potrace adapter (units of 0.1 px, y pointing up), so the SVG builder treats both identically.
 */
export function traceContours(mask: Uint8Array, w: number, h: number, minArea: number): string {
  const fg = (x: number, y: number) => x >= 0 && y >= 0 && x < w && y < h && mask[y * w + x] === 1;
  // Directed boundary edges keeping the foreground on the left. Vertex key = y*(w+1)+x.
  const next = new Map<number, number[]>();
  const v = (x: number, y: number) => y * (w + 1) + x;
  const add = (a: number, b: number) => {
    const list = next.get(a);
    if (list) list.push(b);
    else next.set(a, [b]);
  };
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      if (!fg(x, y)) continue;
      if (!fg(x, y - 1)) add(v(x, y), v(x + 1, y)); // top edge, heading right
      if (!fg(x + 1, y)) add(v(x + 1, y), v(x + 1, y + 1)); // right edge, heading down
      if (!fg(x, y + 1)) add(v(x + 1, y + 1), v(x, y + 1)); // bottom edge, heading left
      if (!fg(x - 1, y)) add(v(x, y + 1), v(x, y)); // left edge, heading up
    }
  }
  const parts: string[] = [];
  const W = w + 1;
  for (const [start, list] of next) {
    while (list.length) {
      const loop: number[] = [start];
      let cur = start;
      let nxt = list.pop() as number;
      while (true) {
        loop.push(nxt);
        cur = nxt;
        if (cur === start) break;
        const options = next.get(cur);
        if (!options || !options.length) break;
        nxt = options.pop() as number;
      }
      loop.pop();
      if (loop.length < 4) continue;
      let area = 0;
      const pts = loop.map((k) => [k % W, Math.floor(k / W)] as const);
      for (let i = 0; i < pts.length; i++) {
        const [x1, y1] = pts[i];
        const [x2, y2] = pts[(i + 1) % pts.length];
        area += x1 * y2 - x2 * y1;
      }
      if (Math.abs(area) / 2 <= minArea) continue;
      // Drop collinear points, convert to potrace-like units (×10, y up).
      const keep = pts.filter((p, i) => {
        const a = pts[(i + pts.length - 1) % pts.length];
        const b = pts[(i + 1) % pts.length];
        return (p[0] - a[0]) * (b[1] - p[1]) - (p[1] - a[1]) * (b[0] - p[0]) !== 0;
      });
      parts.push(
        "M" + keep.map(([x, y]) => `${x * 10} ${(h - y) * 10}`).join("L") + "z",
      );
    }
  }
  return parts.join("");
}
