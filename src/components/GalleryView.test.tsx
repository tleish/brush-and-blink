import { act, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { StrictMode } from "react";
import type { ImageMeta, Slots } from "../gallery/galleryStore";
import { GalleryView } from "./GalleryView";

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

  it("lists images oldest first, then the add tiles", () => {
    renderGallery({ images: [images[2], images[0], images[1]] });
    expect(thumbnails().map((t) => t.getAttribute("data-id"))).toEqual(["a", "b", "c"]);
    const grid = screen.getByRole("list");
    const items = within(grid).getAllByRole("listitem");
    expect(within(items.at(-2)!).getByRole("button", { name: "Add from library" })).toBeInTheDocument();
    expect(within(items.at(-1)!).getByRole("button", { name: "Add from camera" })).toBeInTheDocument();
  });

  it("shows the add tiles and a hint when empty", () => {
    renderGallery({ images: [] });
    expect(screen.getByText("Add a photo to start.")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Add from camera" })).toBeInTheDocument();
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

  it("imports a file from an add tile", () => {
    const { onImport } = renderGallery();
    const input = screen.getByRole("button", { name: "Add from library" }).nextElementSibling as HTMLInputElement;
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
    expect(screen.queryByRole("button", { name: "Add from camera" })).not.toBeInTheDocument();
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
});
