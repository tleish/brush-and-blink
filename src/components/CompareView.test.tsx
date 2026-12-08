import { fireEvent, render, screen } from "@testing-library/react";
import { CompareView } from "./CompareView";
import { stubStageSize } from "../../test/stage";

function canvas() {
  const c = document.createElement("canvas");
  c.width = 40;
  c.height = 30;
  return c;
}

function renderCompare(props: Partial<Parameters<typeof CompareView>[0]> = {}) {
  return render(
    <CompareView
      reference={null}
      photo={null}
      canAdjust={false}
      onReference={() => {}}
      onPhoto={() => {}}
      onAdjust={() => {}}
      onSave={() => {}}
      onClear={() => {}}
      {...props}
    />,
  );
}

const toggle = () => screen.getByRole("button", { name: /^Showing photo/ });

beforeEach(() => stubStageSize(800, 600));
afterEach(() => vi.restoreAllMocks());

describe("CompareView", () => {
  it("disables photo 2 buttons and shows a hint without a reference", () => {
    renderCompare();
    expect(screen.getByRole("button", { name: "Photo 2 camera" })).toBeDisabled();
    expect(screen.getByRole("button", { name: "Photo 2 library" })).toBeDisabled();
    expect(screen.getByText(/pick a reference/i)).toBeInTheDocument();
  });

  it("toggles to an empty photo 2 slot and shows a hint", () => {
    renderCompare({ reference: canvas() });
    expect(toggle()).toHaveTextContent("1");
    fireEvent.click(toggle());
    expect(toggle()).toHaveTextContent("2");
    expect(screen.getByText(/no photo 2 yet/i)).toBeInTheDocument();
  });

  it("marks the slot labels blue only when filled", () => {
    renderCompare({ reference: canvas() });
    expect(screen.getByText("1", { selector: ".group-label" })).toHaveClass("filled");
    expect(screen.getByText("2", { selector: ".group-label" })).not.toHaveClass("filled");
  });

  it("highlights the slot label that is showing", () => {
    renderCompare({ reference: canvas(), photo: canvas() });
    const label = (slot: string) => screen.getByText(slot, { selector: ".group-label" });
    expect(label("2")).toHaveClass("active");
    expect(label("1")).not.toHaveClass("active");
    fireEvent.click(toggle());
    expect(label("1")).toHaveClass("active");
    expect(label("2")).not.toHaveClass("active");
  });

  it("disables Save without photo 2", () => {
    renderCompare({ reference: canvas() });
    expect(screen.getByRole("button", { name: "Save" })).toBeDisabled();
    expect(screen.getByRole("button", { name: "Photo 2 camera" })).toBeEnabled();
  });

  it("shows photo 2 first and toggles between 1 and 2", () => {
    renderCompare({ reference: canvas(), photo: canvas() });
    expect(toggle()).toHaveTextContent("2");
    fireEvent.click(toggle());
    expect(toggle()).toHaveTextContent("1");
    fireEvent.click(toggle());
    expect(toggle()).toHaveTextContent("2");
  });

  it("disables Clear without a reference and calls onClear with one", () => {
    const onClear = vi.fn();
    const { rerender } = renderCompare({ onClear });
    expect(screen.getByRole("button", { name: "Clear" })).toBeDisabled();
    rerender(
      <CompareView reference={canvas()} photo={null} canAdjust={false} onReference={() => {}} onPhoto={() => {}} onAdjust={() => {}} onSave={() => {}} onClear={onClear} />,
    );
    fireEvent.click(screen.getByRole("button", { name: "Clear" }));
    expect(onClear).toHaveBeenCalledOnce();
  });

  it("disables Adjust corners without an original photo 2", () => {
    renderCompare({ reference: canvas(), photo: canvas(), canAdjust: false });
    expect(screen.getByRole("button", { name: "Adjust corners" })).toBeDisabled();
  });
});
