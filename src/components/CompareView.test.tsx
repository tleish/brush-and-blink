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

const showing = () => screen.getByRole("button", { name: /^Show photo/, pressed: true });
const slider = () => screen.getByRole("slider", { name: "Photo 2 opacity" });
const label = (slot: string) => screen.getByRole("button", { name: `Show photo ${slot}` });

beforeEach(() => stubStageSize(800, 600));
afterEach(() => vi.restoreAllMocks());

describe("CompareView", () => {
  it("has gallery, Crop, and Save buttons and no camera, library, or Clear buttons", () => {
    renderCompare();
    for (const name of ["Photo 1 gallery", "Show photo 1", "Show photo 2", "Crop", "Save"]) {
      expect(screen.getByRole("button", { name })).toBeInTheDocument();
    }
    for (const name of [/camera/i, /library/i, "Clear"]) {
      expect(screen.queryByRole("button", { name })).not.toBeInTheDocument();
    }
  });

  it("opens the gallery for the photo that shows", () => {
    const onGallery = vi.fn();
    renderCompare({ slot1: canvas(), slot2: canvas(), onGallery });
    fireEvent.click(screen.getByRole("button", { name: "Photo 2 gallery" }));
    expect(onGallery).toHaveBeenLastCalledWith(2);
    fireEvent.click(label("1"));
    fireEvent.click(screen.getByRole("button", { name: "Photo 1 gallery" }));
    expect(onGallery).toHaveBeenLastCalledWith(1);
  });

  it("shows an add button and a hint for each empty slot", () => {
    const onGallery = vi.fn();
    renderCompare({ onGallery });
    expect(screen.getByText("Choose a reference photo.")).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Add photo 1" }));
    expect(onGallery).toHaveBeenLastCalledWith(1);
    fireEvent.click(label("2"));
    expect(screen.getByText("Add a photo of your work.")).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Add photo 2" }));
    expect(onGallery).toHaveBeenLastCalledWith(2);
  });

  it("hides the add button when the photo that shows exists", () => {
    renderCompare({ slot1: canvas() });
    expect(screen.queryByRole("button", { name: /^Add photo/ })).not.toBeInTheDocument();
  });

  it("jumps fully to a photo with the 1 and 2 buttons", () => {
    renderCompare({ slot1: canvas(), slot2: canvas() });
    fireEvent.change(slider(), { target: { value: "70" } });
    fireEvent.click(label("2"));
    expect(slider()).toHaveValue("100");
    fireEvent.click(label("1"));
    expect(showing()).toHaveAccessibleName("Show photo 1");
    expect(slider()).toHaveValue("0");
    fireEvent.click(label("2"));
    expect(showing()).toHaveAccessibleName("Show photo 2");
    expect(slider()).toHaveValue("100");
  });

  it("disables Crop when the slot that shows is empty", () => {
    const onCrop = vi.fn();
    renderCompare({ slot1: canvas(), onCrop, initial: 1 });
    fireEvent.click(screen.getByRole("button", { name: "Crop" }));
    expect(onCrop).toHaveBeenCalledOnce();
    fireEvent.click(label("2"));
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

  it("highlights the slot label that is showing", () => {
    renderCompare({ slot1: canvas(), slot2: canvas() });
    expect(label("2")).toHaveAttribute("aria-pressed", "true");
    expect(label("1")).toHaveAttribute("aria-pressed", "false");
    fireEvent.click(label("1"));
    expect(label("1")).toHaveAttribute("aria-pressed", "true");
    expect(label("2")).toHaveAttribute("aria-pressed", "false");
  });

  it("zooms with a pinch, keeps the zoom across a switch, and snaps back when zoomed out", () => {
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
    fireEvent.click(label("1"));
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

  it("draws photo 2 over photo 1 at the slider opacity", () => {
    renderCompare({ slot1: canvas(), slot2: canvas() });
    const layers = screen.getByTestId("compare-stage").querySelectorAll("canvas.canvas-view");
    expect(layers).toHaveLength(2);
    fireEvent.change(slider(), { target: { value: "30" } });
    expect(layers[1]).toHaveStyle({ opacity: "0.3" });
  });

  it("fades photo 1 out toward an empty photo 2", () => {
    renderCompare({ slot1: canvas(), initial: 2 });
    const [layer] = screen.getByTestId("compare-stage").querySelectorAll("canvas.canvas-view");
    expect(layer).toHaveStyle({ opacity: "0" });
    fireEvent.change(slider(), { target: { value: "30" } });
    expect(layer).toHaveStyle({ opacity: "0.7" });
  });

  it("switches the photo that shows when the slider crosses the middle", () => {
    renderCompare({ slot1: canvas(), slot2: canvas() });
    fireEvent.change(slider(), { target: { value: "60" } });
    expect(showing()).toHaveAccessibleName("Show photo 2");
    fireEvent.change(slider(), { target: { value: "40" } });
    expect(showing()).toHaveAccessibleName("Show photo 1");
    expect(slider()).toHaveValue("40");
  });

  it("blinks to the other photo when you tap the number that fully shows", () => {
    renderCompare({ slot1: canvas(), slot2: canvas() });
    expect(slider()).toHaveValue("100");
    fireEvent.click(label("2"));
    expect(showing()).toHaveAccessibleName("Show photo 1");
    expect(slider()).toHaveValue("0");
    fireEvent.click(label("2"));
    expect(slider()).toHaveValue("100");
    fireEvent.change(slider(), { target: { value: "30" } });
    fireEvent.click(label("1"));
    expect(slider()).toHaveValue("0");
    fireEvent.click(label("1"));
    expect(slider()).toHaveValue("100");
  });

  it("fades between photos on a tap but follows the slider instantly", () => {
    renderCompare({ slot1: canvas(), slot2: canvas() });
    const stage = screen.getByTestId("compare-stage");
    fireEvent.click(label("1"));
    expect(stage).toHaveClass("fade");
    fireEvent.change(slider(), { target: { value: "30" } });
    expect(stage).not.toHaveClass("fade");
  });

  it("turns both photos upside down together", () => {
    renderCompare({ slot1: canvas(), slot2: canvas() });
    const button = screen.getByRole("button", { name: "Upside down" });
    const stage = screen.getByTestId("compare-stage");
    expect(stage).not.toHaveClass("upside-down");
    fireEvent.click(button);
    expect(button).toHaveAttribute("aria-pressed", "true");
    expect(stage).toHaveClass("upside-down");
    fireEvent.click(button);
    expect(stage).not.toHaveClass("upside-down");
  });

  it("shows both photos in black and white", () => {
    renderCompare({ slot1: canvas(), slot2: canvas() });
    const button = screen.getByRole("button", { name: "Black and white" });
    const stage = screen.getByTestId("compare-stage");
    expect(stage).not.toHaveClass("grayscale");
    fireEvent.click(button);
    expect(button).toHaveAttribute("aria-pressed", "true");
    expect(stage).toHaveClass("grayscale");
    fireEvent.click(button);
    expect(stage).not.toHaveClass("grayscale");
  });
});
