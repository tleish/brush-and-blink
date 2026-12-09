import { fireEvent, render, screen } from "@testing-library/react";
import { useState } from "react";
import { CompareView } from "./CompareView";
import { stubStageSize } from "../../test/stage";

function canvas() {
  const c = document.createElement("canvas");
  c.width = 40;
  c.height = 30;
  return c;
}

type Props = Parameters<typeof CompareView>[0];

function Harness({ initial, ...props }: Partial<Props> & { initial?: 1 | 2 }) {
  const [showing, setShowing] = useState<1 | 2>(initial ?? (props.slot2 ? 2 : 1));
  return (
    <CompareView
      slot1={null}
      slot2={null}
      canSave={false}
      onGallery={() => {}}
      onCrop={() => {}}
      onSave={() => {}}
      {...props}
      showing={showing}
      onShow={setShowing}
    />
  );
}

function renderCompare(props: Partial<Props> & { initial?: 1 | 2 } = {}) {
  return render(<Harness {...props} />);
}

const toggle = () => screen.getByRole("button", { name: /^Showing photo/ });
const label = (slot: string) => screen.getByText(slot, { selector: ".group-label" });

beforeEach(() => stubStageSize(800, 600));
afterEach(() => vi.restoreAllMocks());

describe("CompareView", () => {
  it("has gallery, Crop, and Save buttons and no camera, library, or Clear buttons", () => {
    renderCompare();
    for (const name of ["Photo 1 gallery", "Photo 2 gallery", "Crop", "Save"]) {
      expect(screen.getByRole("button", { name })).toBeInTheDocument();
    }
    for (const name of [/camera/i, /library/i, "Clear"]) {
      expect(screen.queryByRole("button", { name })).not.toBeInTheDocument();
    }
  });

  it("opens the gallery for the slot you tap", () => {
    const onGallery = vi.fn();
    renderCompare({ onGallery });
    fireEvent.click(screen.getByRole("button", { name: "Photo 2 gallery" }));
    expect(onGallery).toHaveBeenCalledWith(2);
  });

  it("shows a hint for each empty slot", () => {
    renderCompare();
    expect(screen.getByText("Tap the gallery button next to 1 to choose a reference.")).toBeInTheDocument();
    fireEvent.click(toggle());
    expect(screen.getByText("Tap the gallery button next to 2 to add a photo of your work.")).toBeInTheDocument();
  });

  it("disables Crop when the slot that shows is empty", () => {
    const onCrop = vi.fn();
    renderCompare({ slot1: canvas(), onCrop, initial: 1 });
    fireEvent.click(screen.getByRole("button", { name: "Crop" }));
    expect(onCrop).toHaveBeenCalledOnce();
    fireEvent.click(toggle());
    expect(screen.getByRole("button", { name: "Crop" })).toBeDisabled();
  });

  it("enables Save from canSave", () => {
    const onSave = vi.fn();
    const { unmount } = renderCompare({ slot1: canvas(), canSave: false });
    expect(screen.getByRole("button", { name: "Save" })).toBeDisabled();
    unmount();
    renderCompare({ slot1: canvas(), canSave: true, onSave });
    fireEvent.click(screen.getByRole("button", { name: "Save" }));
    expect(onSave).toHaveBeenCalledOnce();
  });

  it("marks the slot labels blue only when filled", () => {
    renderCompare({ slot1: canvas() });
    expect(label("1")).toHaveClass("filled");
    expect(label("2")).not.toHaveClass("filled");
  });

  it("highlights the slot label that is showing", () => {
    renderCompare({ slot1: canvas(), slot2: canvas() });
    expect(label("2")).toHaveClass("active");
    expect(label("1")).not.toHaveClass("active");
    fireEvent.click(toggle());
    expect(label("1")).toHaveClass("active");
    expect(label("2")).not.toHaveClass("active");
  });

  it("zooms with a pinch, keeps the zoom across the toggle, and snaps back when zoomed out", () => {
    renderCompare({ slot1: canvas(), slot2: canvas() });
    const stage = screen.getByTestId("compare-stage");
    const pinchTo = (from: number, to: number) => {
      fireEvent.pointerDown(stage, { pointerId: 1, clientX: 400 - from, clientY: 300 });
      fireEvent.pointerDown(stage, { pointerId: 2, clientX: 400 + from, clientY: 300 });
      fireEvent.pointerMove(stage, { pointerId: 1, clientX: 400 - to, clientY: 300 });
      fireEvent.pointerMove(stage, { pointerId: 2, clientX: 400 + to, clientY: 300 });
    };
    const release = () => {
      fireEvent.pointerUp(stage, { pointerId: 1 });
      fireEvent.pointerUp(stage, { pointerId: 2 });
    };

    pinchTo(50, 150);
    release();
    expect(stage).toHaveAttribute("data-zoom", "3");
    fireEvent.click(toggle());
    expect(stage).toHaveAttribute("data-zoom", "3");

    pinchTo(150, 25);
    expect(Number(stage.getAttribute("data-zoom"))).toBeLessThan(1);
    release();
    expect(stage).toHaveAttribute("data-zoom", "1");
  });

  it("shows and hides crosshairs through the exact middle of the photo", () => {
    renderCompare({ slot1: canvas(), slot2: canvas() });
    const button = screen.getByRole("button", { name: "Crosshairs" });
    expect(screen.queryByTestId("crosshairs")).not.toBeInTheDocument();
    fireEvent.click(button);
    expect(button).toHaveAttribute("aria-pressed", "true");
    const [vertical, horizontal] = screen.getByTestId("crosshairs").querySelectorAll("line");
    expect([vertical.getAttribute("x1"), vertical.getAttribute("y1"), vertical.getAttribute("x2"), vertical.getAttribute("y2")]).toEqual(["400", "0", "400", "600"]);
    expect([horizontal.getAttribute("x1"), horizontal.getAttribute("y1"), horizontal.getAttribute("x2"), horizontal.getAttribute("y2")]).toEqual(["0", "300", "800", "300"]);
    fireEvent.click(button);
    expect(screen.queryByTestId("crosshairs")).not.toBeInTheDocument();
  });

  it("toggles between 1 and 2", () => {
    renderCompare({ slot1: canvas(), slot2: canvas() });
    expect(toggle()).toHaveTextContent("2");
    fireEvent.click(toggle());
    expect(toggle()).toHaveTextContent("1");
    fireEvent.click(toggle());
    expect(toggle()).toHaveTextContent("2");
  });
});
