export type Point = { x: number; y: number };
// Top-left, top-right, bottom-right, bottom-left.
export type Quad = [Point, Point, Point, Point];
export type Size = { width: number; height: number };
export type View = { scale: number; offsetX: number; offsetY: number };

export function orderCorners(points: Point[]): Quad {
  const cx = points.reduce((sum, p) => sum + p.x, 0) / points.length;
  const cy = points.reduce((sum, p) => sum + p.y, 0) / points.length;
  // With y pointing down, ascending angle is clockwise on screen.
  const clockwise = [...points].sort(
    (a, b) => Math.atan2(a.y - cy, a.x - cx) - Math.atan2(b.y - cy, b.x - cx),
  );
  const start = clockwise.reduce(
    (best, p, i) => (p.x + p.y < clockwise[best].x + clockwise[best].y ? i : best),
    0,
  );
  return [0, 1, 2, 3].map((i) => clockwise[(start + i) % 4]) as Quad;
}

export function isConvex(quad: Quad): boolean {
  const crosses = quad.map((p, i) => {
    const q = quad[(i + 1) % 4];
    const r = quad[(i + 2) % 4];
    return (q.x - p.x) * (r.y - q.y) - (q.y - p.y) * (r.x - q.x);
  });
  return crosses.every((c) => c > 0) || crosses.every((c) => c < 0);
}

export function clampPoint(point: Point, width: number, height: number): Point {
  return {
    x: Math.min(Math.max(point.x, 0), width),
    y: Math.min(Math.max(point.y, 0), height),
  };
}

export function toNormalized(quad: Quad, width: number, height: number): Quad {
  return quad.map((p) => ({ x: p.x / width, y: p.y / height })) as Quad;
}

export function fromNormalized(quad: Quad, width: number, height: number): Quad {
  return quad.map((p) => ({ x: p.x * width, y: p.y * height })) as Quad;
}

export function fitWithin(width: number, height: number, maxSide: number): Size {
  const scale = Math.min(1, maxSide / Math.max(width, height));
  return { width: Math.round(width * scale), height: Math.round(height * scale) };
}

export function insetCorners(width: number, height: number, fraction: number): Quad {
  const dx = width * fraction;
  const dy = height * fraction;
  return [
    { x: dx, y: dy },
    { x: width - dx, y: dy },
    { x: width - dx, y: height - dy },
    { x: dx, y: height - dy },
  ];
}

export function nextCornerIndex(index: number): number {
  return (index + 1) % 4;
}

export function toScreenPoint(point: Point, view: View): Point {
  return { x: point.x * view.scale + view.offsetX, y: point.y * view.scale + view.offsetY };
}

export function toImagePoint(point: Point, view: View): Point {
  return { x: (point.x - view.offsetX) / view.scale, y: (point.y - view.offsetY) / view.scale };
}
