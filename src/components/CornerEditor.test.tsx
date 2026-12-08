import { act, fireEvent, render, screen } from "@testing-library/react";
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
    <CornerEditor image={image()} initialCorners={corners} detecting={false} onDone={onDone} onCancel={() => {}} {...props} />,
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

  it("uses detected corners only while no handle has moved", () => {
    const detected: Quad = [
      { x: 50, y: 40 },
      { x: 350, y: 40 },
      { x: 350, y: 260 },
      { x: 50, y: 260 },
    ];
    const { rerender } = renderEditor({ detecting: true });
    rerender(
      <CornerEditor image={image()} initialCorners={corners} detecting={false} detectedCorners={detected} onDone={() => {}} onCancel={() => {}} />,
    );
    expect(handleCenter("top-left")).toEqual({ x: 100, y: 80 });

    drag({ x: 400, y: 300 }, { x: 402, y: 300 });
    const later: Quad = [
      { x: 10, y: 10 },
      { x: 390, y: 10 },
      { x: 390, y: 290 },
      { x: 10, y: 290 },
    ];
    rerender(
      <CornerEditor image={image()} initialCorners={corners} detecting={false} detectedCorners={later} onDone={() => {}} onCancel={() => {}} />,
    );
    expect(handleCenter("top-left")).toEqual({ x: 102, y: 80 });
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
    expect(onDone).toHaveBeenCalledWith(corners);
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
