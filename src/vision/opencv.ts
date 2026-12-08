import cvModule from "@techstark/opencv-js";
import { waitForRuntime, type CV } from "./opencvRuntime";

let ready: Promise<CV> | undefined;

export function loadCv(): Promise<CV> {
  ready ??= waitForRuntime(cvModule);
  return ready;
}
