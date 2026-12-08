import { applyZoom, IDENTITY, pinch, settle } from "./zoom";

describe("pinch", () => {
  it("scales by the change in finger distance", () => {
    const result = pinch(IDENTITY, [{ x: 100, y: 100 }, { x: 200, y: 100 }], [{ x: 50, y: 100 }, { x: 250, y: 100 }]);
    expect(result.k).toBe(2);
  });

  it("keeps the point under the fingers fixed", () => {
    const result = pinch(IDENTITY, [{ x: 100, y: 100 }, { x: 200, y: 100 }], [{ x: 50, y: 100 }, { x: 250, y: 100 }]);
    expect(result.k * 150 + result.tx).toBe(150);
    expect(result.k * 100 + result.ty).toBe(100);
  });

  it("pans with the midpoint", () => {
    const result = pinch(IDENTITY, [{ x: 100, y: 100 }, { x: 200, y: 100 }], [{ x: 130, y: 120 }, { x: 230, y: 120 }]);
    expect(result).toEqual({ k: 1, tx: 30, ty: 20 });
  });

  it("limits how far you can zoom", () => {
    const outward = pinch(IDENTITY, [{ x: 0, y: 0 }, { x: 10, y: 0 }], [{ x: 0, y: 0 }, { x: 1000, y: 0 }]);
    const inward = pinch(IDENTITY, [{ x: 0, y: 0 }, { x: 1000, y: 0 }], [{ x: 0, y: 0 }, { x: 10, y: 0 }]);
    expect(outward.k).toBe(8);
    expect(inward.k).toBe(0.5);
  });
});

describe("settle", () => {
  it("snaps back to the default size when zoomed out past it", () => {
    expect(settle({ k: 0.7, tx: 40, ty: 10 })).toEqual(IDENTITY);
  });

  it("keeps a zoomed-in view", () => {
    expect(settle({ k: 2, tx: -100, ty: -50 })).toEqual({ k: 2, tx: -100, ty: -50 });
  });
});

describe("applyZoom", () => {
  it("applies the zoom on top of the fit view", () => {
    expect(applyZoom({ scale: 0.5, offsetX: 10, offsetY: 20 }, { k: 2, tx: 5, ty: 6 })).toEqual({
      scale: 1,
      offsetX: 25,
      offsetY: 46,
    });
  });
});
