import { act, fireEvent, render, screen, waitFor } from "@testing-library/react";
import App from "./App";
import { stubStageSize } from "../test/stage";
import { warp } from "./vision/visionClient";
import { clearReference } from "./session/sessionStore";

function canvas(width: number, height: number) {
  const c = document.createElement("canvas");
  c.width = width;
  c.height = height;
  return c;
}

vi.mock("./photo/photoInput", () => ({
  MAX_SIDE: 4096,
  loadPhoto: vi.fn(async (file: File) => (file.name === "reference.jpg" ? canvas(300, 200) : canvas(400, 300))),
  readPixels: (c: HTMLCanvasElement) => ({ data: new Uint8ClampedArray(4), width: c.width, height: c.height }),
  canvasFromPixels: (p: { width: number; height: number }) => canvas(p.width, p.height),
  releaseCanvas: () => {},
}));
vi.mock("./vision/visionClient", () => ({
  detect: vi.fn(async () => null),
  warp: vi.fn(async (_p: unknown, _c: unknown, width: number, height: number) => ({ data: new Uint8ClampedArray(4), width, height })),
}));
vi.mock("./session/sessionStore", () => ({
  loadReference: async () => null,
  loadCorners: async () => null,
  saveReference: async () => {},
  saveCorners: async () => {},
  clearReference: vi.fn(async () => {}),
}));
vi.mock("./save/saveImage", () => ({
  encodeJpeg: async () => new File(["x"], "x.jpg"),
  shareFile: () => {},
}));

function pick(label: string, name: string) {
  const input = screen.getByRole("button", { name: label }).nextElementSibling as HTMLInputElement;
  act(() => {
    fireEvent.change(input, { target: { files: [new File(["x"], name)] } });
  });
}

beforeEach(() => stubStageSize(800, 600));
afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
  vi.mocked(warp).mockClear();
});

async function straightenPhoto() {
  pick("Reference library", "reference.jpg");
  await waitFor(() => expect(screen.getByRole("button", { name: "Photo 2 camera" })).toBeEnabled());
  pick("Photo 2 camera", "photo.jpg");
  fireEvent.click(await screen.findByRole("button", { name: "Done" }));
  await waitFor(() => expect(screen.getByRole("button", { name: "Showing photo 2" })).toBeEnabled());
}

describe("App", () => {
  it("warps photo 2 to the reference size", async () => {
    render(<App />);
    await straightenPhoto();
    expect(vi.mocked(warp).mock.calls[0].slice(2)).toEqual([300, 200]);
  });

  it("warps photo 2 again when the reference changes", async () => {
    render(<App />);
    await straightenPhoto();
    pick("Reference library", "reference.jpg");
    await waitFor(() => expect(warp).toHaveBeenCalledTimes(2));
  });

  it("clears both photos and the stored reference after you confirm", async () => {
    vi.stubGlobal("confirm", () => true);
    render(<App />);
    await straightenPhoto();
    fireEvent.click(screen.getByRole("button", { name: "Clear" }));
    expect(clearReference).toHaveBeenCalled();
    expect(screen.getByRole("button", { name: "Photo 2 camera" })).toBeDisabled();
    expect(screen.getByRole("button", { name: "Showing photo 1" })).toBeDisabled();
  });

  it("keeps everything when you decline the confirmation", async () => {
    vi.stubGlobal("confirm", () => false);
    render(<App />);
    await straightenPhoto();
    fireEvent.click(screen.getByRole("button", { name: "Clear" }));
    expect(screen.getByRole("button", { name: "Showing photo 2" })).toBeEnabled();
  });

  it("keeps the previous photo 2 when you cancel a new one", async () => {
    render(<App />);
    await straightenPhoto();
    pick("Photo 2 camera", "photo.jpg");
    fireEvent.click(await screen.findByRole("button", { name: "Cancel" }));
    expect(screen.getByRole("button", { name: "Showing photo 2" })).toBeEnabled();
    expect(screen.getByRole("button", { name: "Adjust corners" })).toBeEnabled();
    expect(warp).toHaveBeenCalledTimes(1);
  });
});
