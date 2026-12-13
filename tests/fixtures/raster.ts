/** Minimal test rasteriser for Potrace output (M m L l H h V v C c z, even-odd, optional matrix transform). */
type Pt = [number, number];

export function parseSubpaths(d: string): Pt[][] {
  const tokens = d.match(/[a-zA-Z]|-?(?:\d*\.\d+|\d+\.?)(?:e[-+]?\d+)?/g) ?? [];
  const subs: Pt[][] = [];
  let cur: Pt[] = [];
  let x = 0, y = 0, sx = 0, sy = 0, i = 0, cmd = "";
  const num = () => Number(tokens[i++]);
  const isNum = () => i < tokens.length && !/^[a-zA-Z]$/.test(tokens[i]);
  while (i < tokens.length) {
    if (/^[a-zA-Z]$/.test(tokens[i])) cmd = tokens[i++];
    const rel = cmd === cmd.toLowerCase();
    const C = cmd.toUpperCase();
    if (C === "Z") {
      if (cur.length) subs.push(cur);
      cur = []; x = sx; y = sy;
      continue;
    }
    do {
      if (C === "M") {
        if (cur.length) subs.push(cur);
        const nx = num(), ny = num();
        x = rel ? x + nx : nx; y = rel ? y + ny : ny; sx = x; sy = y; cur = [[x, y]];
        cmd = rel ? "l" : "L";
        break;
      } else if (C === "L") {
        const nx = num(), ny = num();
        x = rel ? x + nx : nx; y = rel ? y + ny : ny; cur.push([x, y]);
      } else if (C === "H") { const nx = num(); x = rel ? x + nx : nx; cur.push([x, y]); }
      else if (C === "V") { const ny = num(); y = rel ? y + ny : ny; cur.push([x, y]); }
      else if (C === "C") {
        const v = [num(), num(), num(), num(), num(), num()];
        const p: number[] = rel ? [x + v[0], y + v[1], x + v[2], y + v[3], x + v[4], y + v[5]] : v;
        for (let t = 1; t <= 12; t++) {
          const u = t / 12, a = (1 - u) ** 3, b = 3 * (1 - u) ** 2 * u, c = 3 * (1 - u) * u * u, e = u ** 3;
          cur.push([a * x + b * p[0] + c * p[2] + e * p[4], a * y + b * p[1] + c * p[3] + e * p[5]]);
        }
        x = p[4]; y = p[5];
      } else { throw new Error(`unsupported command ${cmd}`); }
    } while (isNum());
  }
  if (cur.length) subs.push(cur);
  return subs;
}

function inside(subs: Pt[][], px: number, py: number): boolean {
  let c = false;
  for (const poly of subs) {
    for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
      const [xi, yi] = poly[i], [xj, yj] = poly[j];
      if (yi > py !== yj > py && px < ((xj - xi) * (py - yi)) / (yj - yi) + xi) c = !c;
    }
  }
  return c;
}

/** Rasterises the first <path> of an SVG with a `matrix(a 0 0 d e f)` transform to a w×h mask. */
export function rasterizeFirstPath(svg: string, w: number, h: number): Uint8Array {
  const d = /\sd="([^"]+)"/.exec(svg)![1];
  const m = /matrix\(([^)]+)\)/.exec(svg)![1].split(/[ ,]+/).map(Number);
  const subs = parseSubpaths(d).map((p) => p.map(([x, y]) => [m[0] * x + m[4], m[3] * y + m[5]] as Pt));
  const out = new Uint8Array(w * h);
  for (let py = 0; py < h; py++) for (let px = 0; px < w; px++) out[py * w + px] = inside(subs, px + 0.5, py + 0.5) ? 1 : 0;
  return out;
}
