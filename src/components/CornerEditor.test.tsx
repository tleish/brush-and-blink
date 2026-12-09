import { act, cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import type { Quad } from "../geometry/quad";
import { CornerEditor } from "./CornerEditor";
import { stubStageSize } from "../../test/stage";

const corners: Quad = [
  { x: 40, y: 30 },
  { x: 360, y: 30 },
  { x: 360, y: 270 },
  { x: 40, y: 270 },
];

function image(width = 400, height = 300) {
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  return canvas;
}

function renderEditor(props: Partial<Parameters<typeof CornerEditor>[0]> = {}) {
  const onDone = vi.fn();
  const result = render(
    <CornerEditor
      image={image()}
      initialCorners={corners}
      initialSize="auto"
      canSkip={false}
      autoDetect={false}
      detect={async () => null}
      onDone={onDone}
      onSkip={() => {}}
      onCancel={() => {}}
      {...props}
    />,
  );
  return { ...result, onDone };
}

function handle(name: string) {
  return screen.getByRole("button", { name: `${name} corner` });
}

function handleCenter(name: string) {
  const el = handle(name);
  return { x: Number(el.getAttribute("data-x")), y: Number(el.getAttribute("data-y")) };
}

function drag(from: { x: number; y: number }, to: { x: number; y: number }) {
  const stage = screen.getByTestId("stage");
  fireEvent.pointerDown(stage, { pointerId: 1, clientX: from.x, clientY: from.y });
  fireEvent.pointerMove(stage, { pointerId: 1, clientX: to.x, clientY: to.y });
  fireEvent.pointerUp(stage, { pointerId: 1, clientX: to.x, clientY: to.y });
}

beforeEach(() => stubStageSize(800, 600));
afterEach(() => vi.restoreAllMocks());

describe("CornerEditor", () => {
  it("selects the top-left handle at start", () => {
    renderEditor();
    expect(handle("top-left")).toHaveAttribute("aria-pressed", "true");
  });

  it("selects a handle when you tap it", () => {
    renderEditor();
    fireEvent.pointerDown(handle("bottom-right"), { pointerId: 1, clientX: 720, clientY: 540 });
    expect(handle("bottom-right")).toHaveAttribute("aria-pressed", "true");
    expect(handle("top-left")).toHaveAttribute("aria-pressed", "false");
  });

  it("cycles the selection clockwise with Next and Tab", () => {
    renderEditor();
    fireEvent.click(screen.getByRole("button", { name: "Next" }));
    expect(handle("top-right")).toHaveAttribute("aria-pressed", "true");
    const tab = new KeyboardEvent("keydown", { key: "Tab", cancelable: true });
    act(() => {
      window.dispatchEvent(tab);
    });
    expect(handle("bottom-right")).toHaveAttribute("aria-pressed", "true");
    expect(tab.defaultPrevented).toBe(true);
  });

  it("moves the selected handle by a drag that starts anywhere", () => {
    renderEditor();
    drag({ x: 400, y: 300 }, { x: 420, y: 310 });
    expect(handleCenter("top-left")).toEqual({ x: 100, y: 70 });
  });

  const detected: Quad = [
    { x: 50, y: 40 },
    { x: 350, y: 40 },
    { x: 350, y: 260 },
    { x: 50, y: 260 },
  ];

  function deferred() {
    let resolve!: (value: Quad | null) => void;
    const promise = new Promise<Quad | null>((r) => (resolve = r));
    return { promise, resolve };
  }

  it("auto-detects on open and uses the result while no handle has moved", async () => {
    const pending = deferred();
    renderEditor({ autoDetect: true, detect: () => pending.promise });
    expect(screen.getByText("Detecting…")).toBeInTheDocument();
    await act(async () => pending.resolve(detected));
    expect(handleCenter("top-left")).toEqual({ x: 100, y: 80 });
    expect(screen.queryByText("Detecting…")).not.toBeInTheDocument();
  });

  it("keeps your corners when auto-detect finishes after you moved a handle", async () => {
    const pending = deferred();
    renderEditor({ autoDetect: true, detect: () => pending.promise });
    drag({ x: 400, y: 300 }, { x: 402, y: 300 });
    await act(async () => pending.resolve(detected));
    expect(handleCenter("top-left")).toEqual({ x: 82, y: 60 });
  });

  it("does not detect on open without autoDetect", () => {
    const detect = vi.fn(async () => detected);
    renderEditor({ detect });
    expect(detect).not.toHaveBeenCalled();
  });

  it("replaces moved corners when you tap Detect", async () => {
    renderEditor({ detect: async () => detected });
    drag({ x: 400, y: 300 }, { x: 402, y: 300 });
    fireEvent.click(screen.getByRole("button", { name: "Detect corners" }));
    await waitFor(() => expect(handleCenter("top-left")).toEqual({ x: 100, y: 80 }));
  });

  it("says so when detection finds no corners", async () => {
    renderEditor({ detect: async () => null });
    fireEvent.click(screen.getByRole("button", { name: "Detect corners" }));
    expect(await screen.findByText("No corners found")).toBeInTheDocument();
    expect(handleCenter("top-left")).toEqual({ x: 80, y: 60 });
  });

  it("disables Done when corners cross", () => {
    const { onDone } = renderEditor();
    drag({ x: 400, y: 300 }, { x: 1200, y: 300 });
    expect(screen.getByRole("button", { name: "Done" })).toBeDisabled();
    fireEvent.click(screen.getByRole("button", { name: "Done" }));
    expect(onDone).not.toHaveBeenCalled();
  });

  it("reports the corners when you tap Done", () => {
    const { onDone } = renderEditor();
    fireEvent.click(screen.getByRole("button", { name: "Done" }));
    expect(onDone).toHaveBeenCalledWith(corners, "auto");
  });

  it("reports the canvas size you pick", () => {
    const { onDone } = renderEditor({ initialSize: { width: 9, height: 12 } });
    fireEvent.click(screen.getByRole("button", { name: "Canvas size: 9 × 12" }));
    fireEvent.click(screen.getByRole("button", { name: "16 × 20" }));
    fireEvent.click(screen.getByRole("button", { name: "Done" }));
    expect(onDone).toHaveBeenCalledWith(corners, { width: 16, height: 20 });
  });

  it("shows Skip only when the crop can be skipped", () => {
    renderEditor();
    expect(screen.queryByRole("button", { name: "Skip" })).not.toBeInTheDocument();
    cleanup();
    const onSkip = vi.fn();
    renderEditor({ canSkip: true, onSkip });
    fireEvent.click(screen.getByRole("button", { name: "Skip" }));
    expect(onSkip).toHaveBeenCalledOnce();
  });

  it("cancels with the close button", () => {
    const onCancel = vi.fn();
    renderEditor({ onCancel });
    fireEvent.click(screen.getByRole("button", { name: "Cancel" }));
    expect(onCancel).toHaveBeenCalledOnce();
  });

  it("draws a black outline that toggles to white", () => {
    const { container } = renderEditor();
    const outline = () => container.querySelectorAll("polygon");
    expect(outline()).toHaveLength(1);
    expect(outline()[0]).toHaveClass("outline-black");
    fireEvent.click(screen.getByRole("button", { name: "Outline color: black" }));
    expect(outline()[0]).toHaveClass("outline-white");
    fireEvent.click(screen.getByRole("button", { name: "Outline color: white" }));
    expect(outline()[0]).toHaveClass("outline-black");
  });

  it("centers the selected handle when zoomed", () => {
    renderEditor();
    fireEvent.click(screen.getByRole("button", { name: "Zoom" }));
    expect(handleCenter("top-left")).toEqual({ x: 400, y: 300 });
    fireEvent.click(screen.getByRole("button", { name: "Next" }));
    expect(handleCenter("top-right")).toEqual({ x: 400, y: 300 });
  });
});
