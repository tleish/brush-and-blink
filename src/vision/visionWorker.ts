import type { Quad } from "../geometry/quad";
import { detectCorners } from "./detectCorners";
import { loadCv } from "./opencv";
import type { Pixels } from "./pixels";
import { warpToSize } from "./warpToSize";

export type VisionRequest =
  | { id: number; type: "detect"; pixels: Pixels }
  | { id: number; type: "warp"; pixels: Pixels; corners: Quad; width: number; height: number };

export type VisionResponse = { id: number; result?: Quad | Pixels | null; error?: string };

self.onmessage = async (event: MessageEvent<VisionRequest>) => {
  const request = event.data;
  try {
    const cv = await loadCv();
    if (request.type === "detect") {
      post({ id: request.id, result: detectCorners(cv, request.pixels) });
    } else {
      const result = warpToSize(cv, request.pixels, request.corners, request.width, request.height);
      post({ id: request.id, result }, [result.data.buffer]);
    }
  } catch (error) {
    post({ id: request.id, error: String(error) });
  }
};

function post(response: VisionResponse, transfer: Transferable[] = []) {
  (self as unknown as Worker).postMessage(response, transfer);
}
