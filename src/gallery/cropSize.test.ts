import type { Quad } from "../geometry/quad";
import { CANVAS_PRESETS, croppedPixelSize, measureCorners, orientSize, sizeLabel } from "./cropSize";

function rect(width: number, height: number): Quad {
  return [
    { x: 0, y: 0 },
    { x: width, y: 0 },
    { x: width, y: height },
    { x: 0, y: height },
  ];
}

describe("measureCorners", () => {
  it("measures a rectangle", () => {
    expect(measureCorners(rect(400, 300))).toEqual({ width: 400, height: 300 });
  });

  it("averages opposite edges of a trapezoid", () => {
    const trapezoid: Quad = [
      { x: 50, y: 0 },
      { x: 350, y: 0 },
      { x: 400, y: 300 },
      { x: 0, y: 300 },
    ];
    const { width, height } = measureCorners(trapezoid);
    expect(width).toBe(350);
    expect(height).toBeCloseTo(Math.hypot(50, 300));
  });
});

describe("orientSize", () => {
  it("makes the longer side the width for wide corners", () => {
    expect(orientSize({ width: 9, height: 12 }, { width: 400, height: 300 })).toEqual({ width: 12, height: 9 });
  });

  it("makes the longer side the height for tall corners", () => {
    expect(orientSize({ width: 12, height: 9 }, { width: 300, height: 400 })).toEqual({ width: 9, height: 12 });
  });

  it("keeps a square size", () => {
    expect(orientSize({ width: 10, height: 10 }, { width: 400, height: 300 })).toEqual({ width: 10, height: 10 });
  });
});

describe("croppedPixelSize", () => {
  it("uses the measured size for auto", () => {
    expect(croppedPixelSize(rect(400, 300), "auto", 4096)).toEqual({ width: 400, height: 300 });
  });

  it("uses the canvas ratio and keeps the measured area", () => {
    const { width, height } = croppedPixelSize(rect(400, 300), { width: 9, height: 12 }, 4096);
    expect(width / height).toBeCloseTo(12 / 9, 2);
    expect(width * height).toBeCloseTo(120_000, -3);
  });

  it("limits the longest side", () => {
    const size = croppedPixelSize(rect(8000, 6000), "auto", 4096);
    expect(size).toEqual({ width: 4096, height: 3072 });
  });
});

describe("sizeLabel", () => {
  it("labels auto, numbers, and named sizes", () => {
    expect(sizeLabel("auto")).toBe("From photo");
    expect(sizeLabel({ width: 9, height: 12 })).toBe("9 × 12");
    expect(sizeLabel(CANVAS_PRESETS.find((p) => p !== "auto" && p.name === "A4")!)).toBe("A4");
  });
});
