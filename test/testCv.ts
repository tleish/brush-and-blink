import { createRequire } from "node:module";
import { waitForRuntime, type CV } from "../src/vision/opencvRuntime";

// Vitest awaits an imported module's exports, and this module is a thenable that never settles.
export function loadTestCv(): Promise<CV> {
  return waitForRuntime(createRequire(import.meta.url)("@techstark/opencv-js"));
}
