import type { Point, View } from "../geometry/quad";

// A screen-space transform layered on top of the fit view.
export type Zoom = { k: number; tx: number; ty: number };

export const IDENTITY: Zoom = { k: 1, tx: 0, ty: 0 };

const MIN_K = 0.5;
const MAX_K = 8;

export function pinch(start: Zoom, from: [Point, Point], to: [Point, Point]): Zoom {
  const k = Math.min(MAX_K, Math.max(MIN_K, (start.k * distance(to)) / distance(from)));
  const before = midpoint(from);
  const after = midpoint(to);
  return {
    k,
    tx: after.x - ((before.x - start.tx) / start.k) * k,
    ty: after.y - ((before.y - start.ty) / start.k) * k,
  };
}

export function pan(start: Zoom, from: Point, to: Point): Zoom {
  return { k: start.k, tx: start.tx + to.x - from.x, ty: start.ty + to.y - from.y };
}

export function settle(zoom: Zoom): Zoom {
  return zoom.k <= 1 ? IDENTITY : zoom;
}

export function applyZoom(fit: View, zoom: Zoom): View {
  return {
    scale: fit.scale * zoom.k,
    offsetX: fit.offsetX * zoom.k + zoom.tx,
    offsetY: fit.offsetY * zoom.k + zoom.ty,
  };
}

function distance([a, b]: [Point, Point]): number {
  return Math.hypot(a.x - b.x, a.y - b.y);
}

function midpoint([a, b]: [Point, Point]): Point {
  return { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 };
}
