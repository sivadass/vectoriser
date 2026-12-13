const ARITY: Record<string, number> = { m: 2, l: 2, h: 1, v: 1, c: 6, s: 4, q: 4, t: 2, a: 7, z: 0 };
const NUM = /-?(?:\d*\.\d+|\d+\.?)(?:e[-+]?\d+)?/gi;

/** Counts path segments (nodes) in SVG path data. */
export function countNodes(d: string): number {
  let nodes = 0;
  const re = /([a-zA-Z])([^a-zA-Z]*)/g;
  let m: RegExpExecArray | null;
  while ((m = re.exec(d))) {
    const cmd = m[1].toLowerCase();
    const arity = ARITY[cmd];
    if (arity === undefined) continue;
    if (arity === 0) continue;
    const nums = (m[2].match(NUM) ?? []).length;
    nodes += Math.max(1, Math.floor(nums / arity));
  }
  return nodes;
}

export function svgPathStats(svg: string): { paths: number; nodes: number } {
  let paths = 0, nodes = 0;
  const re = /<path\b[^>]*?\sd="([^"]*)"/g;
  let m: RegExpExecArray | null;
  while ((m = re.exec(svg))) {
    paths++;
    nodes += countNodes(m[1]);
  }
  return { paths, nodes };
}
