import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import App from "./App";
import { trackResumes } from "./analytics/analytics";
import "./App.css";

// iOS Safari skips :active styles unless the page listens for touches.
document.addEventListener("touchstart", () => {}, { passive: true });
trackResumes();

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
