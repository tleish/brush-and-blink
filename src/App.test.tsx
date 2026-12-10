import "fake-indexeddb/auto";
import { act, fireEvent, render, screen, waitFor } from "@testing-library/react";
import App from "./App";
import { stubStageSize } from "../test/stage";
import { addImage, listImages, loadSlots, saveSlots } from "./gallery/galleryStore";
import { renderImage } from "./gallery/imageRender";
import { detect, warp } from "./vision/visionClient";
import { shareFile } from "./save/saveImage";

function canvas(width: number, height: number) {
  const c = document.createElement("canvas");
  c.width = width;
  c.height = height;
  return c;
}

function stored(text: string) {
  return { bytes: new TextEncoder().encode(text).buffer as ArrayBuffer, type: "image/jpeg" };
}

// Test photos carry their pixel size as text, for example "300x200".
vi.mock("./photo/photoInput", () => ({
  MAX_SIDE: 4096,
  loadPhoto: vi.fn(async (blob: Blob) => {
    const text = await blob.text();
    if (text === "bad") throw new Error("decode failed");
    const [width, height] = text.split("x").map(Number);
    return canvas(width, height);
  }),
  readPixels: (c: HTMLCanvasElement) => ({ data: new Uint8ClampedArray(4), width: c.width, height: c.height }),
  canvasFromPixels: (p: { width: number; height: number }) => canvas(p.width, p.height),
  releaseCanvas: () => {},
}));
vi.mock("./vision/visionClient", () => ({
  detect: vi.fn(async () => null),
  warp: vi.fn(async (_p: unknown, _c: unknown, width: number, height: number) => ({ data: new Uint8ClampedArray(4), width, height })),
}));
vi.mock("./gallery/imageRender", async (importOriginal) => ({
  ...(await importOriginal<typeof import("./gallery/imageRender")>()),
  renderImage: vi.fn(async (original: HTMLCanvasElement, crop: unknown) =>
    crop
      ? { canvas: canvas(100, 80), width: 100, height: 80, thumbnail: stored("thumb"), cropped: stored("100x80") }
      : { canvas: original, width: original.width, height: original.height, thumbnail: stored("thumb"), cropped: null },
  ),
}));
vi.mock("./save/saveImage", async (importOriginal) => ({
  ...(await importOriginal<typeof import("./save/saveImage")>()),
  encodeJpeg: vi.fn(async () => new File(["x"], "x.jpg")),
  shareFile: vi.fn(),
  shareFiles: vi.fn(),
}));

function deleteDatabase() {
  return new Promise<void>((resolve) => {
    const request = indexedDB.deleteDatabase("brush-and-blink");
    request.onsuccess = request.onerror = request.onblocked = () => resolve();
  });
}

async function openGallery(slot: 1 | 2) {
  const number = await screen.findByRole("button", { name: `Show photo ${slot}` });
  if (number.getAttribute("aria-pressed") !== "true") fireEvent.click(number);
  fireEvent.click(screen.getByRole("button", { name: `Photo ${slot} gallery` }));
  await screen.findByRole("heading", { name: `Choose photo ${slot}` });
}

function addFromLibrary(content: string) {
  fireEvent.click(screen.getByRole("button", { name: "Add photo" }));
  const input = screen.getByRole("button", { name: "Photo library" }).nextElementSibling as HTMLInputElement;
  act(() => {
    fireEvent.change(input, { target: { files: [new File([content], "photo.jpg", { type: "image/jpeg" })] } });
  });
}

async function importInto(slot: 1 | 2, content: string, finish: "Done" | "Skip" = "Done") {
  await openGallery(slot);
  addFromLibrary(content);
  fireEvent.click(await screen.findByRole("button", { name: finish }));
  await screen.findByRole("button", { name: `Show photo ${slot}`, pressed: true });
}

async function tapCrop() {
  await waitFor(() => expect(screen.getByRole("button", { name: "Crop" })).toBeEnabled());
  fireEvent.click(screen.getByRole("button", { name: "Crop" }));
}


beforeEach(async () => {
  await deleteDatabase();
  localStorage.clear();
  stubStageSize(800, 600);
  URL.createObjectURL = vi.fn(() => "blob:thumb");
  URL.revokeObjectURL = vi.fn();
});
afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
  vi.clearAllMocks();
});

describe("App", () => {
  it("imports into slot 1 through the crop screen with auto-detect", async () => {
    render(<App />);
    await importInto(1, "300x200");
    expect(detect).toHaveBeenCalledOnce();
    const [image] = await listImages();
    expect(image.crop).not.toBeNull();
    expect(await loadSlots()).toEqual({ slot1: image.id, slot2: null });
    await waitFor(() => expect(screen.getByRole("button", { name: "Save" })).toBeEnabled());
  });

  it("warps slot 2 to the size of the cropped slot 1 image", async () => {
    render(<App />);
    await importInto(1, "300x200", "Skip");
    await importInto(2, "400x300");
    await waitFor(() => expect(warp).toHaveBeenCalled());
    expect(vi.mocked(warp).mock.calls.at(-1)!.slice(2)).toEqual([300, 200]);
  });

  it("keeps a cancelled import in the gallery without changing the slot", async () => {
    render(<App />);
    await openGallery(1);
    addFromLibrary("300x200");
    fireEvent.click(await screen.findByRole("button", { name: "Cancel" }));
    await screen.findByRole("heading", { name: "Choose photo 1" });
    expect(screen.getAllByRole("button", { name: /^Image \d/ })).toHaveLength(1);
    expect(await loadSlots()).toEqual({ slot1: null, slot2: null });
  });

  it("adds one image when the same file arrives twice before the first import ends", async () => {
    render(<App />);
    await openGallery(1);
    addFromLibrary("300x200");
    addFromLibrary("300x200");
    await screen.findByRole("button", { name: "Done" });
    expect(await listImages()).toHaveLength(1);
  });

  it("uses the existing image when you import the same file again", async () => {
    render(<App />);
    await importInto(1, "300x200");
    vi.mocked(detect).mockClear();
    await openGallery(2);
    addFromLibrary("300x200");
    await screen.findByRole("button", { name: "Show photo 2", pressed: true });
    const images = await listImages();
    expect(images).toHaveLength(1);
    expect(await loadSlots()).toEqual({ slot1: images[0].id, slot2: images[0].id });
    expect(detect).not.toHaveBeenCalled();
  });

  it("adds a file with different bytes as a new image", async () => {
    render(<App />);
    await importInto(1, "300x200");
    await importInto(2, "300x201");
    expect(await listImages()).toHaveLength(2);
  });

  it("puts a skipped import in the slot with no crop", async () => {
    render(<App />);
    await importInto(2, "400x300", "Skip");
    const [image] = await listImages();
    expect(image.crop).toBeNull();
    expect((await loadSlots()).slot2).toBe(image.id);
  });

  it("tracks each screen that opens", async () => {
    window.dataLayer = [];
    render(<App />);
    await importInto(1, "300x200");
    const screens = window.dataLayer.filter((entry) => (entry as { event?: string }).event === "app_screen");
    expect(screens).toEqual([
      { event: "app_screen", screen_name: "compare" },
      { event: "app_screen", screen_name: "gallery" },
      { event: "app_screen", screen_name: "crop" },
      { event: "app_screen", screen_name: "compare" },
    ]);
  });

  it("picks an existing image without the crop screen", async () => {
    render(<App />);
    await importInto(1, "300x200");
    await openGallery(2);
    fireEvent.click(screen.getByRole("button", { name: "Image 1" }));
    await screen.findByRole("button", { name: "Show photo 2", pressed: true });
    const [image] = await listImages();
    expect(await loadSlots()).toEqual({ slot1: image.id, slot2: image.id });
    expect(detect).toHaveBeenCalledOnce();
  });

  it("re-crops the image that shows and warps slot 2 again", async () => {
    render(<App />);
    await importInto(1, "300x200", "Skip");
    await importInto(2, "400x300");
    await waitFor(() => expect(warp).toHaveBeenCalledTimes(1));
    fireEvent.click(screen.getByRole("button", { name: "Show photo 1" }));
    await tapCrop();
    expect(await screen.findByRole("button", { name: "Done" })).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Done" }));
    await screen.findByRole("button", { name: "Show photo 1", pressed: true });
    await waitFor(() => expect(vi.mocked(warp).mock.calls.at(-1)!.slice(2)).toEqual([100, 80]));
  });

  it("starts a re-crop from the image's own corners without auto-detect", async () => {
    render(<App />);
    await importInto(1, "300x200");
    vi.mocked(detect).mockClear();
    await tapCrop();
    await screen.findByRole("button", { name: "Done" });
    expect(detect).not.toHaveBeenCalled();
    expect(screen.getByRole("button", { name: "Skip" })).toBeInTheDocument();
  });

  it("updates both slots when one image in both is cropped", async () => {
    render(<App />);
    await importInto(1, "300x200", "Skip");
    await openGallery(2);
    fireEvent.click(screen.getByRole("button", { name: "Image 1" }));
    await screen.findByRole("button", { name: "Show photo 2", pressed: true });
    await waitFor(() => expect(warp).toHaveBeenCalledTimes(1));
    await tapCrop();
    fireEvent.click(await screen.findByRole("button", { name: "Done" }));
    await waitFor(() => expect(vi.mocked(warp).mock.calls.at(-1)!.slice(2)).toEqual([100, 80]));
  });

  it("shows the hint after the image that shows is deleted", async () => {
    vi.stubGlobal("confirm", () => true);
    render(<App />);
    await importInto(1, "300x200");
    await openGallery(1);
    fireEvent.click(screen.getByRole("button", { name: "Select" }));
    fireEvent.click(screen.getByRole("button", { name: "Image 1" }));
    fireEvent.click(screen.getByRole("button", { name: "Delete 1" }));
    fireEvent.click(screen.getByRole("button", { name: "Close" }));
    expect(await screen.findByText("Choose a reference photo.")).toBeInTheDocument();
    expect(await listImages()).toEqual([]);
  });

  it("empties both slots with Delete all", async () => {
    vi.stubGlobal("confirm", () => true);
    render(<App />);
    await importInto(1, "300x200");
    await openGallery(2);
    fireEvent.click(screen.getByRole("button", { name: "Delete all" }));
    await waitFor(async () => expect(await loadSlots()).toEqual({ slot1: null, slot2: null }));
    fireEvent.click(screen.getByRole("button", { name: "Close" }));
    expect(screen.getByRole("button", { name: "Crop" })).toBeDisabled();
  });

  it("restores the slots after a reload and shows slot 2", async () => {
    await addImage(
      { id: "a", createdAt: 1, crop: null, width: 300, height: 200, thumbnail: stored("thumb") },
      { original: stored("300x200"), cropped: null },
    );
    await addImage(
      { id: "b", createdAt: 2, crop: null, width: 400, height: 300, thumbnail: stored("thumb") },
      { original: stored("400x300"), cropped: null },
    );
    await saveSlots({ slot1: "a", slot2: "b" });
    render(<App />);
    expect(await screen.findByRole("button", { name: "Show photo 2", pressed: true })).toBeInTheDocument();
    await waitFor(() => expect(screen.getByRole("button", { name: "Save" })).toBeEnabled());
    expect(vi.mocked(warp).mock.calls[0].slice(2)).toEqual([300, 200]);
    fireEvent.click(screen.getByRole("button", { name: "Save" }));
    expect(shareFile).toHaveBeenCalledOnce();
  });

  it("says so when a photo cannot be opened", async () => {
    render(<App />);
    await openGallery(1);
    addFromLibrary("bad");
    expect(await screen.findByText("The app cannot open this photo.")).toBeInTheDocument();
    expect(renderImage).not.toHaveBeenCalled();
  });

  it("says so when storage is full", async () => {
    vi.spyOn(IDBObjectStore.prototype, "add").mockImplementation(() => {
      throw new DOMException("full", "QuotaExceededError");
    });
    render(<App />);
    await openGallery(1);
    addFromLibrary("300x200");
    expect(await screen.findByText("Storage is full. Export and delete some images.")).toBeInTheDocument();
  });
});
