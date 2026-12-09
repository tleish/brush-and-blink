import { exportFileName, photoFileName, shareFile, shareFiles } from "./saveImage";

const file = new File(["jpeg"], "brush-and-blink-20261207-0905.jpg", { type: "image/jpeg" });

afterEach(() => {
  vi.restoreAllMocks();
  Reflect.deleteProperty(navigator, "share");
  Reflect.deleteProperty(navigator, "canShare");
});

describe("photoFileName", () => {
  it("names the file with the local date and time", () => {
    expect(photoFileName(new Date(2026, 11, 7, 9, 5))).toBe("brush-and-blink-20261207-0905.jpg");
  });
});

describe("shareFile", () => {
  it("calls share synchronously so Safari keeps the tap activation", () => {
    const share = vi.fn().mockResolvedValue(undefined);
    Object.assign(navigator, { share, canShare: () => true });
    shareFile(file);
    expect(share).toHaveBeenCalledWith({ files: [file] });
  });

  it("falls back to a download link when files cannot be shared", () => {
    const click = vi.spyOn(HTMLAnchorElement.prototype, "click").mockImplementation(() => {});
    shareFile(file);
    expect(click).toHaveBeenCalledOnce();
    const link = click.mock.contexts[0] as HTMLAnchorElement;
    expect(link.download).toBe(file.name);
  });
});

describe("exportFileName", () => {
  it("adds the position to the import time", () => {
    expect(exportFileName(new Date(2026, 11, 8, 9, 5), 3)).toBe("brush-and-blink-20261208-0905-3.jpg");
  });
});

describe("shareFiles", () => {
  const files = [file, new File(["jpeg"], "b.jpg", { type: "image/jpeg" })];

  it("shares all files in one call", () => {
    const share = vi.fn().mockResolvedValue(undefined);
    Object.assign(navigator, { share, canShare: () => true });
    shareFiles(files, () => {});
    expect(share).toHaveBeenCalledOnce();
    expect(share).toHaveBeenCalledWith({ files });
  });

  it("downloads each file when files cannot be shared", () => {
    const click = vi.spyOn(HTMLAnchorElement.prototype, "click").mockImplementation(() => {});
    shareFiles(files, () => {});
    expect(click).toHaveBeenCalledTimes(2);
  });

  it("ignores a closed share sheet but reports other failures", async () => {
    const onError = vi.fn();
    Object.assign(navigator, { share: vi.fn().mockRejectedValue(new DOMException("closed", "AbortError")), canShare: () => true });
    shareFiles(files, onError);
    await Promise.resolve();
    await Promise.resolve();
    expect(onError).not.toHaveBeenCalled();
    Object.assign(navigator, { share: vi.fn().mockRejectedValue(new DOMException("too big", "DataError")) });
    shareFiles(files, onError);
    await vi.waitFor(() => expect(onError).toHaveBeenCalledOnce());
  });
});
