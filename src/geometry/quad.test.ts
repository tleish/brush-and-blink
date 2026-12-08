import {
  clampPoint,
  fitWithin,
  fromNormalized,
  insetCorners,
  isConvex,
  nextCornerIndex,
  orderCorners,
  toImagePoint,
  toNormalized,
  toScreenPoint,
  type Quad,
} from "./quad";

const rectangle: Quad = [
  { x: 10, y: 10 },
  { x: 90, y: 10 },
  { x: 90, y: 60 },
  { x: 10, y: 60 },
];

describe("orderCorners", () => {
  it("orders shuffled points top-left, top-right, bottom-right, bottom-left", () => {
    const [tl, tr, br, bl] = rectangle;
    expect(orderCorners([br, tl, bl, tr])).toEqual(rectangle);
  });

  it("orders a skewed quad", () => {
    const skewed: Quad = [
      { x: 30, y: 5 },
      { x: 95, y: 20 },
      { x: 80, y: 90 },
      { x: 5, y: 70 },
    ];
    expect(orderCorners([skewed[2], skewed[0], skewed[3], skewed[1]])).toEqual(skewed);
  });
});

describe("isConvex", () => {
  it("is true for a rectangle", () => {
    expect(isConvex(rectangle)).toBe(true);
  });

  it("is true for a skewed quad", () => {
    expect(
      isConvex([
        { x: 30, y: 5 },
        { x: 95, y: 20 },
        { x: 80, y: 90 },
        { x: 5, y: 70 },
      ]),
    ).toBe(true);
  });

  it("is false when two corners cross", () => {
    const [tl, tr, br, bl] = rectangle;
    expect(isConvex([tr, tl, br, bl])).toBe(false);
  });
});

describe("clampPoint", () => {
  it("keeps a point inside the bounds", () => {
    expect(clampPoint({ x: -5, y: 120 }, 100, 80)).toEqual({ x: 0, y: 80 });
    expect(clampPoint({ x: 40, y: 30 }, 100, 80)).toEqual({ x: 40, y: 30 });
  });
});

describe("normalized coordinates", () => {
  it("round-trips through normalized coordinates", () => {
    const normalized = toNormalized(rectangle, 100, 200);
    expect(normalized[1]).toEqual({ x: 0.9, y: 0.05 });
    expect(fromNormalized(normalized, 100, 200)).toEqual(rectangle);
  });
});

describe("fitWithin", () => {
  it("scales down so the longest side is the limit", () => {
    expect(fitWithin(8000, 6000, 4096)).toEqual({ width: 4096, height: 3072 });
    expect(fitWithin(3000, 6000, 4096)).toEqual({ width: 2048, height: 4096 });
  });

  it("keeps sizes that are already inside the limit", () => {
    expect(fitWithin(1000, 800, 4096)).toEqual({ width: 1000, height: 800 });
  });
});

describe("insetCorners", () => {
  it("returns a rectangle inset by the fraction of each side", () => {
    expect(insetCorners(100, 200, 0.1)).toEqual([
      { x: 10, y: 20 },
      { x: 90, y: 20 },
      { x: 90, y: 180 },
      { x: 10, y: 180 },
    ]);
  });
});

describe("nextCornerIndex", () => {
  it("moves clockwise and wraps around", () => {
    expect(nextCornerIndex(0)).toBe(1);
    expect(nextCornerIndex(3)).toBe(0);
  });
});

describe("screen mapping", () => {
  const view = { scale: 2, offsetX: 10, offsetY: 20 };

  it("maps image points to screen points and back", () => {
    expect(toScreenPoint({ x: 5, y: 5 }, view)).toEqual({ x: 20, y: 30 });
    expect(toImagePoint({ x: 20, y: 30 }, view)).toEqual({ x: 5, y: 5 });
  });
});
