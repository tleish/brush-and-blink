import type { Quad } from "../geometry/quad";
import type { CV } from "./opencvRuntime";
import type { Pixels } from "./pixels";

export function warpToSize(cv: CV, pixels: Pixels, corners: Quad, width: number, height: number): Pixels {
  const source = cv.matFromImageData(pixels as ImageData);
  const output = new cv.Mat();
  const from = cv.matFromArray(4, 1, cv.CV_32FC2, corners.flatMap((p) => [p.x, p.y]));
  const to = cv.matFromArray(4, 1, cv.CV_32FC2, [0, 0, width, 0, width, height, 0, height]);
  const transform = cv.getPerspectiveTransform(from, to);
  try {
    cv.warpPerspective(source, output, transform, new cv.Size(width, height), cv.INTER_LINEAR);
    return { data: new Uint8ClampedArray(output.data), width, height };
  } finally {
    [source, output, from, to, transform].forEach((m) => m.delete());
  }
}
