import type cvModule from "@techstark/opencv-js";

export type CV = typeof cvModule;

export function waitForRuntime(module: CV): Promise<CV> {
  return new Promise<CV>((resolve) => {
    // The Emscripten module is a thenable, so resolving with it as-is never settles.
    const settle = () => {
      delete (module as { then?: unknown }).then;
      resolve(module);
    };
    if (module.Mat) settle();
    else module.onRuntimeInitialized = settle;
  });
}
