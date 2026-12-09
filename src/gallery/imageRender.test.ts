import { fromStoredBytes, thumbnailSize, toStoredBytes } from "./imageRender";

describe("imageRender", () => {
  it("round-trips bytes and type", async () => {
    const stored = await toStoredBytes(new Blob(["photo"], { type: "image/jpeg" }));
    expect(stored.type).toBe("image/jpeg");
    const blob = fromStoredBytes(stored);
    expect(blob.type).toBe("image/jpeg");
    expect(await blob.text()).toBe("photo");
  });

  it("fits thumbnails within 300 px", () => {
    expect(thumbnailSize(4000, 3000)).toEqual({ width: 300, height: 225 });
    expect(thumbnailSize(200, 100)).toEqual({ width: 200, height: 100 });
  });
});
