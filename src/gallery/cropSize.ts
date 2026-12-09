import { fitWithin, type Point, type Quad, type Size } from "../geometry/quad";

export type CanvasSize = "auto" | { width: number; height: number; name?: string };
// Corners are normalized to the original's size.
export type Crop = { corners: Quad; size: CanvasSize };

export const CANVAS_PRESETS: CanvasSize[] = [
  { width: 8, height: 10 },
  { width: 9, height: 12 },
  { width: 11, height: 14 },
  { width: 12, height: 16 },
  { width: 16, height: 20 },
  { width: 18, height: 24 },
  { width: 210, height: 297, name: "A4" },
  { width: 297, height: 420, name: "A3" },
];

export function measureCorners([topLeft, topRight, bottomRight, bottomLeft]: Quad): Size {
  return {
    width: (distance(topLeft, topRight) + distance(bottomLeft, bottomRight)) / 2,
    height: (distance(topLeft, bottomLeft) + distance(topRight, bottomRight)) / 2,
  };
}

export function orientSize(size: Size, measured: Size): Size {
  const long = Math.max(size.width, size.height);
  const short = Math.min(size.width, size.height);
  return measured.width > measured.height ? { width: long, height: short } : { width: short, height: long };
}

export function croppedPixelSize(corners: Quad, size: CanvasSize, maxSide: number): Size {
  const measured = measureCorners(corners);
  const shape = size === "auto" ? measured : orientSize(size, measured);
  const ratio = shape.width / shape.height;
  const area = measured.width * measured.height;
  const height = Math.sqrt(area / ratio);
  return fitWithin(height * ratio, height, maxSide);
}

export function sizeLabel(size: CanvasSize): string {
  if (size === "auto") return "From photo";
  return size.name ?? `${size.width} × ${size.height}`;
}

function distance(a: Point, b: Point): number {
  return Math.hypot(a.x - b.x, a.y - b.y);
}
