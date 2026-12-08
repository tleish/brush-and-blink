import { photoFileName, shareFile } from "./saveImage";

const file = new File(["jpeg"], "sightsize-20261207-0905.jpg", { type: "image/jpeg" });

afterEach(() => {
  vi.restoreAllMocks();
  Reflect.deleteProperty(navigator, "share");
  Reflect.deleteProperty(navigator, "canShare");
});

describe("photoFileName", () => {
  it("names the file with the local date and time", () => {
    expect(photoFileName(new Date(2026, 11, 7, 9, 5))).toBe("sightsize-20261207-0905.jpg");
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
