import { act, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { StrictMode } from "react";
import type { ImageMeta, Slots } from "../gallery/galleryStore";
import { GalleryView } from "./GalleryView";
import { canReadClipboard, clipboardHasImage, readClipboardImage } from "../photo/clipboardImage";

vi.mock("../photo/clipboardImage", async (importOriginal) => ({
  ...(await importOriginal<typeof import("../photo/clipboardImage")>()),
  canReadClipboard: vi.fn(() => true),
  clipboardHasImage: vi.fn(async () => null),
  readClipboardImage: vi.fn(async () => null),
}));

function image(id: string, createdAt: number): ImageMeta {
  return { id, createdAt, crop: null, width: 40, height: 30, thumbnail: { bytes: new ArrayBuffer(1), type: "image/jpeg" } };
}

const images = [image("a", 1), image("b", 2), image("c", 3)];

type Props = Parameters<typeof GalleryView>[0];

function renderGallery(props: Partial<Props> = {}) {
  const handlers = {
    onPick: vi.fn(),
    onImport: vi.fn(),
    onClose: vi.fn(),
    onDelete: vi.fn(),
    onDeleteAll: vi.fn(),
    onExport: vi.fn(),
    loadExport: vi.fn(async (ids: string[]) => ids.map((id) => new File([id], `${id}.jpg`))),
  };
  const slots: Slots = { slot1: null, slot2: null };
  render(<GalleryView images={images} slots={slots} target={1} {...handlers} {...props} />);
  return handlers;
}

const thumbnails = () => screen.getAllByRole("button", { name: /^Image \d/ });

let urlCount = 0;
beforeAll(() => {
  URL.createObjectURL = vi.fn(() => `blob:thumb-${urlCount++}`);
  URL.revokeObjectURL = vi.fn();
});
afterEach(() => {
  vi.unstubAllGlobals();
  vi.clearAllMocks();
});

describe("GalleryView", () => {
  it("titles the screen with the target slot", () => {
    renderGallery({ target: 2 });
    expect(screen.getByRole("heading", { name: "Choose photo 2" })).toBeInTheDocument();
  });

  it("lists images oldest first, then the add tile", () => {
    renderGallery({ images: [images[2], images[0], images[1]] });
    expect(thumbnails().map((t) => t.getAttribute("data-id"))).toEqual(["a", "b", "c"]);
    const grid = screen.getByRole("list");
    const items = within(grid).getAllByRole("listitem");
    expect(within(items.at(-1)!).getByRole("button", { name: "Add photo" })).toBeInTheDocument();
    expect(items).toHaveLength(4);
  });

  it("shows the add tile and a hint when empty", () => {
    renderGallery({ images: [] });
    expect(screen.getByText("Add a photo to start.")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Add photo" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Delete all" })).toBeDisabled();
  });

  it("badges the images in slots", () => {
    renderGallery({ slots: { slot1: "a", slot2: "a" } });
    const first = thumbnails()[0];
    expect(within(first).getByText("1")).toHaveClass("badge");
    expect(within(first).getByText("2")).toHaveClass("badge");
    expect(within(thumbnails()[1]).queryByText("1")).not.toBeInTheDocument();
  });

  it("picks an image with a tap", () => {
    const { onPick } = renderGallery();
    fireEvent.click(thumbnails()[1]);
    expect(onPick).toHaveBeenCalledWith("b");
  });

  it("offers photo library, camera, and paste after you tap Add", () => {
    renderGallery();
    fireEvent.click(screen.getByRole("button", { name: "Add photo" }));
    const menu = screen.getByRole("dialog", { name: "Add photo" });
    for (const name of ["Photo library", "Camera", "Paste", "Cancel"]) {
      expect(within(menu).getByRole("button", { name })).toBeInTheDocument();
    }
    fireEvent.click(within(menu).getByRole("button", { name: "Cancel" }));
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
  });

  it("imports a file from the photo library", () => {
    const { onImport } = renderGallery();
    fireEvent.click(screen.getByRole("button", { name: "Add photo" }));
    const input = screen.getByRole("button", { name: "Photo library" }).nextElementSibling as HTMLInputElement;
    const file = new File(["x"], "new.jpg");
    fireEvent.change(input, { target: { files: [file] } });
    expect(onImport).toHaveBeenCalledWith(file);
  });

  it("closes with the close button", () => {
    const { onClose } = renderGallery();
    fireEvent.click(screen.getByRole("button", { name: "Close" }));
    expect(onClose).toHaveBeenCalledOnce();
  });

  it("selects images in select mode", () => {
    const { onPick } = renderGallery();
    fireEvent.click(screen.getByRole("button", { name: "Select" }));
    expect(screen.getByRole("heading", { name: "0 selected" })).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Add photo" })).not.toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Delete 0" })).toBeDisabled();
    fireEvent.click(thumbnails()[0]);
    fireEvent.click(thumbnails()[2]);
    expect(onPick).not.toHaveBeenCalled();
    expect(thumbnails()[0]).toHaveAttribute("aria-pressed", "true");
    expect(screen.getByRole("heading", { name: "2 selected" })).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Cancel" }));
    expect(screen.getByRole("heading", { name: "Choose photo 1" })).toBeInTheDocument();
  });

  it("selects all images, then none", () => {
    renderGallery();
    fireEvent.click(screen.getByRole("button", { name: "Select" }));
    fireEvent.click(screen.getByRole("button", { name: "Select all" }));
    expect(screen.getByRole("heading", { name: "3 selected" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Delete 3" })).toBeEnabled();
    fireEvent.click(screen.getByRole("button", { name: "Select none" }));
    expect(screen.getByRole("heading", { name: "0 selected" })).toBeInTheDocument();
  });

  it("exports only after the files are ready, in one synchronous call", async () => {
    let finish!: (files: File[]) => void;
    const loadExport = vi.fn(() => new Promise<File[]>((resolve) => (finish = resolve)));
    const { onExport } = renderGallery({ loadExport });
    fireEvent.click(screen.getByRole("button", { name: "Select" }));
    fireEvent.click(thumbnails()[1]);
    const exportButton = screen.getByRole("button", { name: "Export 1" });
    expect(exportButton).toBeDisabled();
    const files = [new File(["b"], "b.jpg")];
    await act(async () => finish(files));
    await waitFor(() => expect(exportButton).toBeEnabled());
    fireEvent.click(exportButton);
    expect(onExport).toHaveBeenCalledWith(files);
    expect(loadExport).toHaveBeenCalledWith(["b"]);
  });

  it("deletes the selected images after you confirm", () => {
    const confirm = vi.fn(() => true);
    vi.stubGlobal("confirm", confirm);
    const { onDelete } = renderGallery();
    fireEvent.click(screen.getByRole("button", { name: "Select" }));
    fireEvent.click(thumbnails()[0]);
    fireEvent.click(thumbnails()[1]);
    fireEvent.click(screen.getByRole("button", { name: "Delete 2" }));
    expect(confirm).toHaveBeenCalledWith("Delete 2 images?");
    expect(onDelete).toHaveBeenCalledWith(["a", "b"]);
    expect(screen.getByRole("heading", { name: "Choose photo 1" })).toBeInTheDocument();
  });

  it("deletes all images after you confirm", () => {
    vi.stubGlobal("confirm", vi.fn(() => false));
    const { onDeleteAll } = renderGallery();
    fireEvent.click(screen.getByRole("button", { name: "Delete all" }));
    expect(window.confirm).toHaveBeenCalledWith("Delete all 3 images?");
    expect(onDeleteAll).not.toHaveBeenCalled();
    vi.stubGlobal("confirm", vi.fn(() => true));
    fireEvent.click(screen.getByRole("button", { name: "Delete all" }));
    expect(onDeleteAll).toHaveBeenCalledOnce();
  });

  it("shows a broken-image mark when a thumbnail fails to load", () => {
    renderGallery();
    fireEvent.error(thumbnails()[0].querySelector("img")!);
    expect(within(thumbnails()[0]).getByTestId("broken")).toBeInTheDocument();
  });

  it("keeps thumbnail URLs alive under StrictMode", async () => {
    const props = { images, slots: { slot1: null, slot2: null }, target: 1 as const, onPick() {}, onImport() {}, onClose() {}, onDelete() {}, onDeleteAll() {}, onExport() {}, loadExport: async () => [] };
    render(
      <StrictMode>
        <GalleryView {...props} />
      </StrictMode>,
    );
    const revoked = new Set(vi.mocked(URL.revokeObjectURL).mock.calls.map(([url]) => url));
    await waitFor(() => expect(thumbnails()[0].querySelector("img")?.getAttribute("src")).toBeTruthy());
    for (const thumbnail of thumbnails()) {
      expect(revoked.has(thumbnail.querySelector("img")!.getAttribute("src")!)).toBe(false);
    }
  });

  it("pastes an image from the clipboard", async () => {
    const image = new File(["png"], "pasted.png", { type: "image/png" });
    vi.mocked(readClipboardImage).mockResolvedValueOnce(image);
    const { onImport } = renderGallery();
    fireEvent.click(screen.getByRole("button", { name: "Add photo" }));
    fireEvent.click(screen.getByRole("button", { name: "Paste" }));
    await waitFor(() => expect(onImport).toHaveBeenCalledWith(image));
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
  });

  it("grays out Paste after it finds no image", async () => {
    const { onImport } = renderGallery();
    fireEvent.click(screen.getByRole("button", { name: "Add photo" }));
    fireEvent.click(screen.getByRole("button", { name: "Paste" }));
    expect(await screen.findByText("No image on the clipboard")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Paste" })).toBeDisabled();
    expect(onImport).not.toHaveBeenCalled();
  });

  it("grays out Paste when the clipboard cannot be read or has no image", async () => {
    vi.mocked(canReadClipboard).mockReturnValueOnce(false);
    renderGallery();
    fireEvent.click(screen.getByRole("button", { name: "Add photo" }));
    expect(screen.getByRole("button", { name: "Paste" })).toBeDisabled();
    fireEvent.click(screen.getByRole("button", { name: "Cancel" }));
    vi.mocked(clipboardHasImage).mockResolvedValueOnce(false);
    fireEvent.click(screen.getByRole("button", { name: "Add photo" }));
    await waitFor(() => expect(screen.getByRole("button", { name: "Paste" })).toBeDisabled());
  });

  it("imports an image pasted with the keyboard", () => {
    const { onImport } = renderGallery();
    const image = new File(["png"], "image.png", { type: "image/png" });
    const event = new Event("paste") as ClipboardEvent;
    Object.defineProperty(event, "clipboardData", { value: { files: [image] } });
    act(() => {
      document.dispatchEvent(event);
    });
    expect(onImport).toHaveBeenCalledWith(image);
  });
});
