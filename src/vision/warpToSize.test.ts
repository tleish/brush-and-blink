// @vitest-environment node
import type { Point, Quad } from "../geometry/quad";
import { scene } from "../../test/syntheticImage";
import { loadTestCv } from "../../test/testCv";
import type { CV } from "./opencvRuntime";
import type { Pixels } from "./pixels";
import { warpToSize } from "./warpToSize";

const quad: Quad = [
  { x: 70, y: 40 },
  { x: 330, y: 70 },
  { x: 300, y: 270 },
  { x: 90, y: 250 },
];

function cornerMark(index: number): Point[] {
  const corner = quad[index];
  const toward = (p: Point) => ({ x: corner.x + (p.x - corner.x) * 0.15, y: corner.y + (p.y - corner.y) * 0.15 });
  return [corner, toward(quad[(index + 1) % 4]), toward(quad[(index + 2) % 4]), toward(quad[(index + 3) % 4])];
}

function levelAt(pixels: Pixels, x: number, y: number): number {
  return pixels.data[(y * pixels.width + x) * 4];
}

let cv: CV;
beforeAll(async () => {
  cv = await loadTestCv();
});

describe("warpToSize", () => {
  const source = scene({
    width: 400,
    height: 300,
    background: 50,
    shapes: [
      { points: quad, level: 150 },
      { points: cornerMark(0), level: 255 },
      { points: cornerMark(2), level: 0 },
    ],
  });

  it("returns pixels of the target size", () => {
    const result = warpToSize(cv, source, quad, 200, 100);
    expect(result.width).toBe(200);
    expect(result.height).toBe(100);
    expect(result.data.length).toBe(200 * 100 * 4);
  });

  it("maps the quad corners to the output corners", () => {
    const result = warpToSize(cv, source, quad, 200, 100);
    expect(levelAt(result, 4, 4)).toBeGreaterThan(240);
    expect(levelAt(result, 195, 95)).toBeLessThan(15);
    expect(levelAt(result, 100, 50)).toBeCloseTo(150, -1);
    expect(levelAt(result, 195, 4)).toBeCloseTo(150, -1);
  });
});
