import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { loadCanvasSize, saveCanvasSize, SizeChip } from "./SizeChip";

afterEach(() => localStorage.clear());

function renderChip(value: Parameters<typeof SizeChip>[0]["value"] = "auto") {
  const onChange = vi.fn();
  render(<SizeChip value={value} onChange={onChange} />);
  return onChange;
}

describe("SizeChip", () => {
  it("shows the current size, or Size before one is chosen", () => {
    renderChip({ width: 9, height: 12 });
    expect(screen.getByRole("button", { name: "Canvas size: 9 × 12" })).toHaveTextContent("9 × 12");
    cleanup();
    renderChip();
    expect(screen.getByRole("button", { name: "Canvas size: From photo" })).toHaveTextContent("Size");
  });

  it("lists Auto, the presets, and Custom", () => {
    renderChip();
    fireEvent.click(screen.getByRole("button", { name: "Canvas size: From photo" }));
    const sheet = screen.getByRole("dialog", { name: "Canvas or paper size" });
    expect(sheet).toHaveTextContent("Canvas or paper size");
    for (const label of ["From photo", "8 × 10", "16 × 20", "A4", "A3", "Custom"]) {
      expect(sheet).toContainElement(screen.getByRole("button", { name: label }));
    }
  });

  it("closes without a change when you tap outside", () => {
    const onChange = renderChip();
    fireEvent.click(screen.getByRole("button", { name: "Canvas size: From photo" }));
    fireEvent.click(screen.getByTestId("size-backdrop"));
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    expect(onChange).not.toHaveBeenCalled();
  });

  it("picks a preset and closes", () => {
    const onChange = renderChip();
    fireEvent.click(screen.getByRole("button", { name: "Canvas size: From photo" }));
    fireEvent.click(screen.getByRole("button", { name: "11 × 14" }));
    expect(onChange).toHaveBeenCalledWith({ width: 11, height: 14 });
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
  });

  it("takes a custom size", () => {
    const onChange = renderChip();
    fireEvent.click(screen.getByRole("button", { name: "Canvas size: From photo" }));
    fireEvent.click(screen.getByRole("button", { name: "Custom" }));
    const ok = screen.getByRole("button", { name: "OK" });
    expect(ok).toBeDisabled();
    fireEvent.change(screen.getByRole("spinbutton", { name: "Width" }), { target: { value: "5" } });
    fireEvent.change(screen.getByRole("spinbutton", { name: "Height" }), { target: { value: "0" } });
    expect(ok).toBeDisabled();
    fireEvent.change(screen.getByRole("spinbutton", { name: "Height" }), { target: { value: "7" } });
    fireEvent.click(ok);
    expect(onChange).toHaveBeenCalledWith({ width: 5, height: 7 });
  });
});

describe("canvas size storage", () => {
  it("starts with Auto and round-trips a size", () => {
    expect(loadCanvasSize()).toBe("auto");
    saveCanvasSize({ width: 9, height: 12 });
    expect(loadCanvasSize()).toEqual({ width: 9, height: 12 });
  });

  it("falls back to Auto for bad data", () => {
    localStorage.setItem("brush-and-blink.canvasSize", "{nope");
    expect(loadCanvasSize()).toBe("auto");
    localStorage.setItem("brush-and-blink.canvasSize", JSON.stringify({ width: -1, height: 2 }));
    expect(loadCanvasSize()).toBe("auto");
  });
});
