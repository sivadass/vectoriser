/** Synthetic 64×64 fixtures used by unit and integration tests. */
export const W = 64;
export const H = 64;

export function makeImage(fn: (x: number, y: number) => [number, number, number, number], w = W, h = H): Uint8ClampedArray {
  const d = new Uint8ClampedArray(w * h * 4);
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++) {
      const [r, g, b, a] = fn(x, y);
      const i = (y * w + x) * 4;
      d[i] = r; d[i + 1] = g; d[i + 2] = b; d[i + 3] = a;
    }
  return d;
}

/** Black ring-shaped square (with a hole) on white. */
export const blackSquareWithHole = () =>
  makeImage((x, y) => {
    const inSq = x >= 8 && x < 56 && y >= 8 && y < 56;
    const hole = x >= 24 && x < 40 && y >= 24 && y < 40;
    return inSq && !hole ? [0, 0, 0, 255] : [255, 255, 255, 255];
  });

/** Four-colour image: red, green, blue, yellow quadrants plus a dark circle. */
export const quadrants = () =>
  makeImage((x, y) => {
    if ((x - 32) ** 2 + (y - 32) ** 2 < 100) return [20, 20, 20, 255];
    if (x < 32) return y < 32 ? [220, 30, 30, 255] : [30, 200, 60, 255];
    return y < 32 ? [40, 60, 220, 255] : [240, 220, 40, 255];
  });

export const gradient = () => makeImage((x) => [x * 4, x * 4, x * 4, 255]);
export const transparent = () => makeImage(() => [0, 0, 0, 0]);
export const singleColour = () => makeImage(() => [90, 140, 200, 255]);
