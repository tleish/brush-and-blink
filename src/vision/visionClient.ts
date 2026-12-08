import type { Quad } from "../geometry/quad";
import type { Pixels } from "./pixels";
import type { VisionRequest, VisionResponse } from "./visionWorker";

type Pending = { resolve: (value: never) => void; reject: (error: Error) => void };

let worker: Worker | undefined;
let nextId = 0;
const pending = new Map<number, Pending>();

function getWorker(): Worker {
  if (worker) return worker;
  worker = new Worker(new URL("./visionWorker.ts", import.meta.url), { type: "module" });
  worker.onmessage = (event: MessageEvent<VisionResponse>) => {
    const { id, result, error } = event.data;
    const request = pending.get(id);
    pending.delete(id);
    if (error) request?.reject(new Error(error));
    else request?.resolve(result as never);
  };
  worker.onerror = () => {
    pending.forEach((request) => request.reject(new Error("Image processing failed to load.")));
    pending.clear();
    worker = undefined;
  };
  return worker;
}

type RequestBody = VisionRequest extends infer R ? (R extends VisionRequest ? Omit<R, "id"> : never) : never;

// Transfers body.pixels.data, so the caller must not reuse those pixels.
function send<T>(body: RequestBody): Promise<T> {
  const id = nextId++;
  return new Promise<T>((resolve, reject) => {
    pending.set(id, { resolve: resolve as (value: never) => void, reject });
    getWorker().postMessage({ id, ...body }, [body.pixels.data.buffer]);
  });
}

export function detect(pixels: Pixels): Promise<Quad | null> {
  return send({ type: "detect", pixels });
}

export function warp(pixels: Pixels, corners: Quad, width: number, height: number): Promise<Pixels> {
  return send({ type: "warp", pixels, corners, width, height });
}
