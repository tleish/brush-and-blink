import { track, trackResumes } from "./analytics";

function setVisibility(state: DocumentVisibilityState) {
  Object.defineProperty(document, "visibilityState", { value: state, configurable: true });
  document.dispatchEvent(new Event("visibilitychange"));
}

beforeEach(() => {
  window.dataLayer = [];
});

describe("analytics", () => {
  it("pushes an event with its parameters to the data layer", () => {
    track("app_screen", { screen_name: "gallery" });
    expect(window.dataLayer).toEqual([{ event: "app_screen", screen_name: "gallery" }]);
  });

  it("creates the data layer when Tag Manager has not loaded", () => {
    delete window.dataLayer;
    track("app_resume");
    expect(window.dataLayer).toEqual([{ event: "app_resume" }]);
  });

  it("tracks a resume each time the app comes back into view", () => {
    const stop = trackResumes();
    setVisibility("hidden");
    expect(window.dataLayer).toEqual([]);
    setVisibility("visible");
    expect(window.dataLayer).toEqual([{ event: "app_resume" }]);
    stop();
    setVisibility("hidden");
    setVisibility("visible");
    expect(window.dataLayer).toHaveLength(1);
  });
});
