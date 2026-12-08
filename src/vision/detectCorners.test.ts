// @vitest-environment node
import type { Point, Quad } from "../geometry/quad";
import { offset, scene } from "../../test/syntheticImage";
import { detectCorners } from "./detectCorners";
import type { CV } from "./opencvRuntime";
import { loadTestCv } from "../../test/testCv";

const width = 400;
const height = 300;
const tolerance = Math.hypot(width, height) * 0.02;

const canvas: Quad = [
  { x: 120, y: 70 },
  { x: 285, y: 80 },
  { x: 275, y: 235 },
  { x: 125, y: 228 },
];

let cv: CV;
beforeAll(async () => {
  cv = await loadTestCv();
});

function expectNear(actual: Quad | null, expected: Point[]) {
  expect(actual).not.toBeNull();
  actual!.forEach((p, i) => {
    expect(Math.hypot(p.x - expected[i].x, p.y - expected[i].y)).toBeLessThan(tolerance);
  });
}

describe("detectCorners", () => {
  it("finds a skewed light canvas on a dark background", () => {
    const skewed: Quad = [
      { x: 70, y: 40 },
      { x: 330, y: 70 },
      { x: 300, y: 270 },
      { x: 90, y: 250 },
    ];
    const pixels = scene({ width, height, background: 60, noise: 8, shapes: [{ points: skewed, level: 200 }] });
    expectNear(detectCorners(cv, pixels), skewed);
  });

  it("finds a white canvas on a near-white background with a soft shadow", () => {
    const pixels = scene({
      width,
      height,
      background: 215,
      noise: 5,
      shapes: [
        { points: offset(canvas, 6, 6), level: 200 },
        { points: offset(canvas, 3, 3), level: 190 },
        { points: canvas, level: 235 },
      ],
    });
    expectNear(detectCorners(cv, pixels), canvas);
  });

  it("picks the inner canvas over a larger light board behind it", () => {
    const board: Quad = [
      { x: 40, y: 20 },
      { x: 365, y: 25 },
      { x: 360, y: 285 },
      { x: 45, y: 280 },
    ];
    const pixels = scene({
      width,
      height,
      background: 90,
      noise: 5,
      shapes: [
        { points: board, level: 225 },
        { points: offset(canvas, 4, 4), level: 195 },
        { points: canvas, level: 245 },
      ],
    });
    expectNear(detectCorners(cv, pixels), canvas);
  });

  it("returns null when there is no quadrilateral", () => {
    const pixels = scene({ width, height, background: 128, noise: 10, shapes: [] });
    expect(detectCorners(cv, pixels)).toBeNull();
  });
});
