import "fake-indexeddb/auto";
import type { Quad } from "../geometry/quad";
import {
  addImage,
  deleteAllImages,
  deleteImages,
  getImageBytes,
  isStorageFull,
  listImages,
  loadLastCorners,
  loadSlots,
  newImageId,
  saveLastCorners,
  saveSlots,
  updateImage,
  type ImageMeta,
} from "./galleryStore";

const corners: Quad = [
  { x: 0.1, y: 0.1 },
  { x: 0.9, y: 0.1 },
  { x: 0.9, y: 0.9 },
  { x: 0.1, y: 0.9 },
];

function bytes(text: string) {
  return { bytes: new TextEncoder().encode(text).buffer as ArrayBuffer, type: "image/jpeg" };
}

function text(stored: { bytes: ArrayBuffer } | null | undefined) {
  return stored ? new TextDecoder().decode(stored.bytes) : null;
}

function meta(id: string, createdAt: number): ImageMeta {
  return { id, createdAt, crop: null, width: 400, height: 300, thumbnail: bytes(`thumb ${id}`) };
}

function deleteDatabase() {
  return new Promise<void>((resolve) => {
    const request = indexedDB.deleteDatabase("brush-and-blink");
    request.onsuccess = request.onerror = request.onblocked = () => resolve();
  });
}

beforeEach(deleteDatabase);

describe("galleryStore", () => {
  it("starts empty", async () => {
    expect(await listImages()).toEqual([]);
    expect(await loadSlots()).toEqual({ slot1: null, slot2: null });
    expect(await loadLastCorners()).toBeNull();
  });

  it("lists images oldest first, without their bytes", async () => {
    await addImage(meta("b", 2), { original: bytes("b"), cropped: null });
    await addImage(meta("a", 1), { original: bytes("a"), cropped: null });
    const list = await listImages();
    expect(list.map((image) => image.id)).toEqual(["a", "b"]);
    expect(list[0]).not.toHaveProperty("original");
    expect(text(list[0].thumbnail)).toBe("thumb a");
  });

  it("returns the bytes of one image", async () => {
    await addImage(meta("a", 1), { original: bytes("original"), cropped: bytes("cropped") });
    const stored = await getImageBytes("a");
    expect(text(stored!.original)).toBe("original");
    expect(text(stored!.cropped)).toBe("cropped");
    expect(await getImageBytes("missing")).toBeNull();
  });

  it("updates the crop and keeps the original", async () => {
    await addImage(meta("a", 1), { original: bytes("original"), cropped: null });
    await updateImage({ ...meta("a", 1), crop: { corners, size: "auto" }, width: 100 }, bytes("cropped"));
    const [image] = await listImages();
    expect(image.crop).toEqual({ corners, size: "auto" });
    expect(image.width).toBe(100);
    const stored = await getImageBytes("a");
    expect(text(stored!.original)).toBe("original");
    expect(text(stored!.cropped)).toBe("cropped");
  });

  it("deletes images and clears the slots that held them", async () => {
    await addImage(meta("a", 1), { original: bytes("a"), cropped: null });
    await addImage(meta("b", 2), { original: bytes("b"), cropped: null });
    await saveSlots({ slot1: "a", slot2: "b" });
    expect(await deleteImages(["a"])).toEqual({ slot1: null, slot2: "b" });
    expect((await listImages()).map((image) => image.id)).toEqual(["b"]);
    expect(await getImageBytes("a")).toBeNull();
    expect(await loadSlots()).toEqual({ slot1: null, slot2: "b" });
  });

  it("deletes all images and empties both slots", async () => {
    await addImage(meta("a", 1), { original: bytes("a"), cropped: null });
    await saveSlots({ slot1: "a", slot2: "a" });
    await saveLastCorners(corners);
    await deleteAllImages();
    expect(await listImages()).toEqual([]);
    expect(await loadSlots()).toEqual({ slot1: null, slot2: null });
    expect(await loadLastCorners()).toEqual(corners);
  });

  it("stores the last corners", async () => {
    await saveLastCorners(corners);
    expect(await loadLastCorners()).toEqual(corners);
  });

  it("rejects a failed write", async () => {
    await expect(addImage({ ...meta("a", 1), id: undefined as never }, { original: bytes("a"), cropped: null })).rejects.toThrow();
  });

  it("treats quota, unknown, and abort errors as full storage", () => {
    expect(isStorageFull(new DOMException("full", "QuotaExceededError"))).toBe(true);
    expect(isStorageFull(new DOMException("?", "UnknownError"))).toBe(true);
    expect(isStorageFull(new DOMException("aborted", "AbortError"))).toBe(true);
    expect(isStorageFull(new DOMException("bad", "DataError"))).toBe(false);
    expect(isStorageFull(new Error("other"))).toBe(false);
  });

  it("makes unique ids without crypto.randomUUID", () => {
    vi.stubGlobal("crypto", { getRandomValues: globalThis.crypto.getRandomValues.bind(globalThis.crypto) });
    try {
      const ids = new Set(Array.from({ length: 100 }, newImageId));
      expect(ids.size).toBe(100);
      expect([...ids][0]).toMatch(/^[0-9a-f]{32}$/);
    } finally {
      vi.unstubAllGlobals();
    }
  });
});
