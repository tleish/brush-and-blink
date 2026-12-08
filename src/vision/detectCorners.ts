import { orderCorners, type Point, type Quad } from "../geometry/quad";
import type { CV } from "./opencvRuntime";
import type { Pixels } from "./pixels";

const WORKING_SIDE = 800;
const BLUR_SIZE = 5;
const CANNY_LOW = 10;
const CANNY_HIGH = 30;
const APPROX_EPSILON = 0.02;
const MIN_AREA_FRACTION = 0.2;
const MAX_CENTER_DISTANCE = 0.25;
const DUPLICATE_DISTANCE = 0.02;

type Candidate = { corners: Quad; area: number };

export function detectCorners(cv: CV, pixels: Pixels): Quad | null {
  const scale = Math.min(1, WORKING_SIDE / Math.max(pixels.width, pixels.height));
  const candidates = findCandidates(cv, pixels, scale);
  if (candidates.length === 0) return null;

  const diagonal = Math.hypot(pixels.width, pixels.height) * scale;
  const merged = mergeDuplicates(candidates, diagonal * DUPLICATE_DISTANCE);
  const innermost = merged.reduce((best, c) => (c.area < best.area ? c : best));
  return innermost.corners.map((p) => ({ x: p.x / scale, y: p.y / scale })) as Quad;
}

function findCandidates(cv: CV, pixels: Pixels, scale: number): Candidate[] {
  const source = cv.matFromImageData(pixels as ImageData);
  const gray = new cv.Mat();
  const edges = new cv.Mat();
  const kernel = cv.Mat.ones(3, 3, cv.CV_8U);
  const contours = new cv.MatVector();
  const hierarchy = new cv.Mat();
  try {
    cv.resize(source, gray, new cv.Size(0, 0), scale, scale, cv.INTER_AREA);
    cv.cvtColor(gray, gray, cv.COLOR_RGBA2GRAY);
    cv.GaussianBlur(gray, gray, new cv.Size(BLUR_SIZE, BLUR_SIZE), 0);
    cv.Canny(gray, edges, CANNY_LOW, CANNY_HIGH);
    cv.dilate(edges, edges, kernel);
    cv.findContours(edges, contours, hierarchy, cv.RETR_LIST, cv.CHAIN_APPROX_SIMPLE);

    const width = gray.cols;
    const height = gray.rows;
    const center = { x: width / 2, y: height / 2 };
    const maxDistance = Math.hypot(width, height) * MAX_CENTER_DISTANCE;
    const candidates: Candidate[] = [];
    for (let i = 0; i < contours.size(); i++) {
      const contour = contours.get(i);
      const approx = new cv.Mat();
      cv.approxPolyDP(contour, approx, APPROX_EPSILON * cv.arcLength(contour, true), true);
      const area = cv.contourArea(approx);
      if (approx.rows === 4 && cv.isContourConvex(approx) && area >= MIN_AREA_FRACTION * width * height) {
        const corners = orderCorners(readPoints(approx));
        if (distance(centroid(corners), center) <= maxDistance) candidates.push({ corners, area });
      }
      approx.delete();
      contour.delete();
    }
    return candidates;
  } finally {
    [source, gray, edges, kernel, contours, hierarchy].forEach((m) => m.delete());
  }
}

// A dilated edge yields an inner and an outer contour, so averaging them lands on the edge.
function mergeDuplicates(candidates: Candidate[], maxDistance: number): Candidate[] {
  const groups: Candidate[][] = [];
  for (const candidate of candidates) {
    const group = groups.find((g) =>
      g[0].corners.every((p, i) => distance(p, candidate.corners[i]) <= maxDistance),
    );
    if (group) group.push(candidate);
    else groups.push([candidate]);
  }
  return groups.map((group) => ({
    corners: group[0].corners.map((_, i) => ({
      x: group.reduce((sum, c) => sum + c.corners[i].x, 0) / group.length,
      y: group.reduce((sum, c) => sum + c.corners[i].y, 0) / group.length,
    })) as Quad,
    area: group.reduce((sum, c) => sum + c.area, 0) / group.length,
  }));
}

function readPoints(approx: { data32S: Int32Array }): Point[] {
  const d = approx.data32S;
  return [0, 2, 4, 6].map((i) => ({ x: d[i], y: d[i + 1] }));
}

function centroid(quad: Quad): Point {
  return { x: quad.reduce((s, p) => s + p.x, 0) / 4, y: quad.reduce((s, p) => s + p.y, 0) / 4 };
}

function distance(a: Point, b: Point): number {
  return Math.hypot(a.x - b.x, a.y - b.y);
}
