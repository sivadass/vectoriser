import { optimize } from "svgo/browser";

/** SVGO with safe defaults: keep viewBox and ids, 2-decimal precision, no merging of differently-filled paths. */
export function optimizeSvg(svg: string): string {
  const result = optimize(svg, {
    multipass: false,
    floatPrecision: 2,
    plugins: [
      {
        name: "preset-default",
        params: {
          overrides: {
            cleanupIds: false,
            mergePaths: false,
            convertPathData: { floatPrecision: 2, applyTransforms: true },
          },
        },
      },
    ],
  });
  return result.data;
}
