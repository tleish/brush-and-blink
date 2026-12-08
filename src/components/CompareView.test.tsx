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

  it("disables the toggle and Save without photo 2", () => {
    renderCompare({ reference: canvas() });
    expect(toggle()).toBeDisabled();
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

  it("disables Adjust corners without an original photo 2", () => {
    renderCompare({ reference: canvas(), photo: canvas(), canAdjust: false });
    expect(screen.getByRole("button", { name: "Adjust corners" })).toBeDisabled();
  });
});
