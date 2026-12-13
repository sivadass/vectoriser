/** Brightness cutoff: Y < threshold → foreground (1). `invert` flips the mask. */
export function brightnessMask(gray: Float32Array, threshold: number, invert: boolean): Uint8Array {
  const m = new Uint8Array(gray.length);
  for (let i = 0; i < gray.length; i++) {
    const fg = gray[i] < threshold;
    m[i] = fg !== invert ? 1 : 0;
  }
  return m;
}
