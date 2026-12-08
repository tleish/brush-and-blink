import type { Point } from "../src/geometry/quad";
import type { Pixels } from "../src/vision/pixels";

type Shape = { points: Point[]; level: number };

export function scene(options: {
  width: number;
  height: number;
  background: number;
  shapes: Shape[];
  noise?: number;
}): Pixels {
  const { width, height, background, shapes, noise = 0 } = options;
  const data = new Uint8ClampedArray(width * height * 4);
  let seed = 42;
  const random = () => ((seed = (seed * 1664525 + 1013904223) % 4294967296) / 4294967296);
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      let level = background;
      for (const shape of shapes) {
        if (contains(shape.points, x + 0.5, y + 0.5)) level = shape.level;
      }
      level += (random() * 2 - 1) * noise;
      const i = (y * width + x) * 4;
      data[i] = data[i + 1] = data[i + 2] = level;
      data[i + 3] = 255;
    }
  }
  return { data, width, height };
}

export function offset(points: Point[], dx: number, dy: number): Point[] {
  return points.map((p) => ({ x: p.x + dx, y: p.y + dy }));
}

function contains(points: Point[], x: number, y: number): boolean {
  let inside = false;
  for (let i = 0, j = points.length - 1; i < points.length; j = i++) {
    const a = points[i];
    const b = points[j];
    if (a.y > y !== b.y > y && x < ((b.x - a.x) * (y - a.y)) / (b.y - a.y) + a.x) {
      inside = !inside;
    }
  }
  return inside;
}
