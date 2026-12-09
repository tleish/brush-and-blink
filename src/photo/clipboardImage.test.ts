import { canReadClipboard, clipboardHasImage, imageFromPaste, readClipboardImage } from "./clipboardImage";

function item(types: Record<string, Blob>) {
  return { types: Object.keys(types), getType: async (type: string) => types[type] };
}

function stubClipboard(items: ReturnType<typeof item>[], permission?: PermissionState) {
  vi.stubGlobal("navigator", {
    clipboard: { read: vi.fn(async () => items) },
    permissions: permission && { query: vi.fn(async () => ({ state: permission })) },
  });
}

afterEach(() => vi.unstubAllGlobals());

describe("clipboardImage", () => {
  it("knows when the browser cannot read the clipboard", () => {
    vi.stubGlobal("navigator", {});
    expect(canReadClipboard()).toBe(false);
    stubClipboard([]);
    expect(canReadClipboard()).toBe(true);
  });

  it("reads the first image on the clipboard as a file", async () => {
    stubClipboard([item({ "text/plain": new Blob(["hi"]) }), item({ "image/png": new Blob(["png"], { type: "image/png" }) })]);
    const file = await readClipboardImage();
    expect(file!.type).toBe("image/png");
    expect(file!.name).toBe("pasted.png");
    expect(await file!.text()).toBe("png");
  });

  it("returns null without an image", async () => {
    stubClipboard([item({ "text/plain": new Blob(["hi"]) })]);
    expect(await readClipboardImage()).toBeNull();
  });

  it("checks for an image only when reading is already allowed", async () => {
    stubClipboard([item({ "text/plain": new Blob(["hi"]) })], "granted");
    expect(await clipboardHasImage()).toBe(false);
    stubClipboard([item({ "text/plain": new Blob(["hi"]) })], "prompt");
    expect(await clipboardHasImage()).toBeNull();
    expect(navigator.clipboard.read).not.toHaveBeenCalled();
    stubClipboard([]);
    expect(await clipboardHasImage()).toBeNull();
  });

  it("finds an image in a paste event", () => {
    const image = new File(["png"], "image.png", { type: "image/png" });
    const text = new File(["hi"], "note.txt", { type: "text/plain" });
    expect(imageFromPaste({ files: [text, image] } as unknown as DataTransfer)).toBe(image);
    expect(imageFromPaste({ files: [text] } as unknown as DataTransfer)).toBeNull();
    expect(imageFromPaste(null)).toBeNull();
  });
});
