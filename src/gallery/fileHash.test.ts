import { hashBytes, sameBytes } from "./fileHash";

const bytes = (...values: number[]) => new Uint8Array(values).buffer;

describe("hashBytes", () => {
  it("gives the same hash for the same bytes", () => {
    expect(hashBytes(bytes(1, 2, 3))).toBe(hashBytes(bytes(1, 2, 3)));
  });

  it("gives different hashes for different bytes or lengths", () => {
    expect(hashBytes(bytes(1, 2, 3))).not.toBe(hashBytes(bytes(1, 2, 4)));
    expect(hashBytes(bytes(0))).not.toBe(hashBytes(bytes(0, 0)));
  });
});

describe("sameBytes", () => {
  it("compares every byte", () => {
    expect(sameBytes(bytes(1, 2, 3), bytes(1, 2, 3))).toBe(true);
    expect(sameBytes(bytes(1, 2, 3), bytes(1, 2, 4))).toBe(false);
    expect(sameBytes(bytes(1, 2), bytes(1, 2, 3))).toBe(false);
  });
});
