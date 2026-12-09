import { fitWithin, fromNormalized, type Size } from "../geometry/quad";
import { canvasFromPixels, MAX_SIDE, readPixels } from "../photo/photoInput";
import { warp } from "../vision/visionClient";
import { croppedPixelSize, type Crop } from "./cropSize";

export type StoredBytes = { bytes: ArrayBuffer; type: string };

const THUMBNAIL_SIDE = 300;

export async function toStoredBytes(blob: Blob): Promise<StoredBytes> {
  return { bytes: await blob.arrayBuffer(), type: blob.type };
}

export function fromStoredBytes(stored: StoredBytes): Blob {
  return new Blob([stored.bytes], { type: stored.type });
}

export function thumbnailSize(width: number, height: number): Size {
  return fitWithin(width, height, THUMBNAIL_SIDE);
}

export async function renderCropped(original: HTMLCanvasElement, crop: Crop | null): Promise<HTMLCanvasElement> {
  if (!crop) return original;
  const corners = fromNormalized(crop.corners, original.width, original.height);
  const { width, height } = croppedPixelSize(corners, crop.size, MAX_SIDE);
  return canvasFromPixels(await warp(readPixels(original), corners, width, height));
}

export type RenderedImage = {
  canvas: HTMLCanvasElement;
  width: number;
  height: number;
  thumbnail: StoredBytes;
  cropped: StoredBytes | null;
};

// With no crop, `canvas` is the original itself and no cropped JPEG is stored.
export async function renderImage(original: HTMLCanvasElement, crop: Crop | null): Promise<RenderedImage> {
  const canvas = await renderCropped(original, crop);
  const [thumbnail, cropped] = await Promise.all([renderThumbnail(canvas), crop ? encodeCanvas(canvas) : null]);
  return { canvas, width: canvas.width, height: canvas.height, thumbnail, cropped };
}

export async function renderThumbnail(source: HTMLCanvasElement): Promise<StoredBytes> {
  const { width, height } = thumbnailSize(source.width, source.height);
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  canvas.getContext("2d")!.drawImage(source, 0, 0, width, height);
  return encodeCanvas(canvas, 0.8);
}

export function encodeCanvas(canvas: HTMLCanvasElement, quality = 0.92): Promise<StoredBytes> {
  return new Promise((resolve, reject) => {
    canvas.toBlob(
      (blob) => (blob ? resolve(toStoredBytes(blob)) : reject(new Error("Encoding failed."))),
      "image/jpeg",
      quality,
    );
  });
}
