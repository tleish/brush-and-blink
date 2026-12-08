import "fake-indexeddb/auto";
import type { Quad } from "../geometry/quad";
import { clearPhotos, loadCorners, loadOriginal, loadReference, saveCorners, saveOriginal, saveReference } from "./sessionStore";

const corners: Quad = [
  { x: 0.1, y: 0.1 },
  { x: 0.9, y: 0.1 },
  { x: 0.9, y: 0.9 },
  { x: 0.1, y: 0.9 },
];

describe("sessionStore", () => {
  it("returns null before anything is saved", async () => {
    expect(await loadReference()).toBeNull();
    expect(await loadCorners()).toBeNull();
  });

  it("loads back the saved reference and corners", async () => {
    await saveReference(new Blob(["photo"], { type: "image/jpeg" }));
    await saveCorners(corners);
    const reference = await loadReference();
    expect(await reference!.text()).toBe("photo");
    expect(await loadCorners()).toEqual(corners);
  });

  it("loads back the saved original photo 2", async () => {
    await saveOriginal(new Blob(["photo 2"], { type: "image/jpeg" }));
    const original = await loadOriginal();
    expect(await original!.text()).toBe("photo 2");
  });

  it("clears both photos but keeps the corners", async () => {
    await saveReference(new Blob(["photo"], { type: "image/jpeg" }));
    await saveOriginal(new Blob(["photo 2"], { type: "image/jpeg" }));
    await saveCorners(corners);
    await clearPhotos();
    expect(await loadReference()).toBeNull();
    expect(await loadOriginal()).toBeNull();
    expect(await loadCorners()).toEqual(corners);
  });

  it("does not throw when IndexedDB is missing", async () => {
    const original = globalThis.indexedDB;
    // @ts-expect-error simulate a browser without IndexedDB
    delete globalThis.indexedDB;
    try {
      await expect(saveCorners(corners)).resolves.toBeUndefined();
      await expect(loadCorners()).resolves.toBeNull();
    } finally {
      globalThis.indexedDB = original;
    }
  });
});
