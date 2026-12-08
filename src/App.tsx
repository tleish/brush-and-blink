import { useEffect, useState } from "react";
import { CompareView } from "./components/CompareView";
import { CornerEditor } from "./components/CornerEditor";
import { fitWithin, fromNormalized, insetCorners, toNormalized, type Quad } from "./geometry/quad";
import { canvasFromPixels, loadPhoto, MAX_SIDE, readPixels, releaseCanvas } from "./photo/photoInput";
import { encodeJpeg, shareFile } from "./save/saveImage";
import {
  clearPhotos,
  loadCorners,
  loadOriginal,
  loadReference,
  saveCorners,
  saveOriginal,
  saveReference,
} from "./session/sessionStore";
import { detect, warp } from "./vision/visionClient";

type Editing = { image: HTMLCanvasElement; file?: File; initialCorners: Quad; detectedCorners?: Quad | null; detecting: boolean };
type Straightened = { original: HTMLCanvasElement; corners: Quad; photo: HTMLCanvasElement; jpeg: File };

const INSET = 0.1;

export default function App() {
  const [reference, setReference] = useState<HTMLCanvasElement | null>(null);
  const [straightened, setStraightened] = useState<Straightened | null>(null);
  const [editing, setEditing] = useState<Editing | null>(null);
  const [savedCorners, setSavedCorners] = useState<Quad | null>(null);
  const [message, setMessage] = useState<string>();

  const report = (error: unknown) => setMessage(error instanceof Error ? error.message : String(error));

  useEffect(() => {
    restore().catch(report);
  }, []);

  async function restore() {
    const [referenceFile, originalFile, corners] = await Promise.all([loadReference(), loadOriginal(), loadCorners()]);
    setSavedCorners(corners);
    if (!referenceFile) return;
    const restoredReference = await loadPhoto(referenceFile);
    setReference(restoredReference);
    if (!originalFile || !corners) return;
    const original = await loadPhoto(originalFile);
    await straighten(original, fromNormalized(corners, original.width, original.height), restoredReference);
  }

  async function straighten(original: HTMLCanvasElement, corners: Quad, target: HTMLCanvasElement) {
    setMessage("Straightening…");
    const { width, height } = fitWithin(target.width, target.height, MAX_SIDE);
    const photo = canvasFromPixels(await warp(readPixels(original), corners, width, height));
    const jpeg = await encodeJpeg(photo);
    setStraightened((previous) => {
      if (previous && previous.photo !== photo) releaseCanvas(previous.photo);
      if (previous && previous.original !== original) releaseCanvas(previous.original);
      return { original, corners, photo, jpeg };
    });
    setMessage(undefined);
  }

  async function onReference(file: File) {
    try {
      const canvas = await loadPhoto(file);
      saveReference(file);
      setReference(canvas);
      if (straightened) await straighten(straightened.original, straightened.corners, canvas);
    } catch (error) {
      report(error);
    }
  }

  async function onPhoto(file: File) {
    try {
      const image = await loadPhoto(file);
      const initialCorners = savedCorners
        ? fromNormalized(savedCorners, image.width, image.height)
        : insetCorners(image.width, image.height, INSET);
      setEditing({ image, file, initialCorners, detecting: true });
      const finish = (detectedCorners: Quad | null) =>
        setEditing((e) => (e?.image === image ? { ...e, detectedCorners, detecting: false } : e));
      detect(readPixels(image)).then(finish, () => finish(null));
    } catch (error) {
      report(error);
    }
  }

  async function onDone(corners: Quad) {
    const { image, file } = editing!;
    setEditing(null);
    if (file) saveOriginal(file);
    const normalized = toNormalized(corners, image.width, image.height);
    setSavedCorners(normalized);
    saveCorners(normalized);
    try {
      await straighten(image, corners, reference!);
    } catch (error) {
      report(error);
    }
  }

  function onCancel() {
    if (editing!.image !== straightened?.original) releaseCanvas(editing!.image);
    setEditing(null);
  }

  function onClear() {
    if (!window.confirm("Remove photo 1 and photo 2?")) return;
    if (reference) releaseCanvas(reference);
    if (straightened) {
      releaseCanvas(straightened.photo);
      releaseCanvas(straightened.original);
    }
    setReference(null);
    setStraightened(null);
    setMessage(undefined);
    clearPhotos();
  }

  if (editing) {
    return (
      <CornerEditor
        image={editing.image}
        initialCorners={editing.initialCorners}
        detectedCorners={editing.detectedCorners}
        detecting={editing.detecting}
        onDone={onDone}
        onCancel={onCancel}
      />
    );
  }

  return (
    <CompareView
      reference={reference}
      photo={straightened?.photo ?? null}
      canAdjust={!!straightened}
      message={message}
      onReference={onReference}
      onPhoto={onPhoto}
      onAdjust={() => setEditing({ image: straightened!.original, initialCorners: straightened!.corners, detecting: false })}
      onSave={() => shareFile(straightened!.jpeg)}
      onClear={onClear}
    />
  );
}
