import { useCallback, useEffect, useRef, useState } from "react";
import { track } from "./analytics/analytics";
import { CompareView, type Slot } from "./components/CompareView";
import { CornerEditor } from "./components/CornerEditor";
import { GalleryView } from "./components/GalleryView";
import { loadCanvasSize, saveCanvasSize } from "./components/SizeChip";
import { fromNormalized, insetCorners, toNormalized, type Quad } from "./geometry/quad";
import type { CanvasSize, Crop } from "./gallery/cropSize";
import {
  addImage,
  deleteAllImages,
  deleteImages,
  getImageBytes,
  isStorageFull,
  listImages,
  loadLastCorners,
  loadSlots,
  newImageId,
  requestPersistence,
  saveLastCorners,
  saveSlots,
  updateImage,
  type ImageMeta,
  type Slots,
} from "./gallery/galleryStore";
import { hashBytes, sameBytes } from "./gallery/fileHash";
import { fromStoredBytes, renderImage, toStoredBytes } from "./gallery/imageRender";
import { canvasFromPixels, loadPhoto, readPixels, releaseCanvas } from "./photo/photoInput";
import { encodeJpeg, exportFileName, shareFile, shareFiles } from "./save/saveImage";
import { detect, warp } from "./vision/visionClient";

type Screen =
  | { kind: "compare" }
  | { kind: "gallery"; target: Slot }
  | { kind: "crop"; image: ImageMeta; original: HTMLCanvasElement; fromImport: boolean; target: Slot };

type Display = { slot1: HTMLCanvasElement | null; slot2: HTMLCanvasElement | null; save1: File | null; save2: File | null };

const INSET = 0.1;
const EMPTY_DISPLAY: Display = { slot1: null, slot2: null, save1: null, save2: null };

export default function App() {
  const [images, setImages] = useState<ImageMeta[]>([]);
  const [slots, setSlots] = useState<Slots>({ slot1: null, slot2: null });
  const [showing, setShowing] = useState<Slot>(1);
  const [screen, setScreen] = useState<Screen>({ kind: "compare" });
  const [display, setDisplay] = useState<Display>(EMPTY_DISPLAY);
  const [revision, setRevision] = useState(0);
  const [lastCorners, setLastCorners] = useState<Quad | null>(null);
  const [message, setMessage] = useState<string>();
  const persisted = useRef(false);
  const importing = useRef(false);

  const report = (error: unknown) =>
    setMessage(isStorageFull(error) ? "Storage is full. Export and delete some images." : error instanceof Error ? error.message : String(error));

  useEffect(() => {
    restore().catch(report);
  }, []);

  async function restore() {
    const [list, stored, corners] = await Promise.all([listImages(), loadSlots(), loadLastCorners()]);
    setImages(list);
    setSlots(stored);
    setShowing(stored.slot2 ? 2 : 1);
    setLastCorners(corners);
  }

  useSlotDisplay(slots, images, revision, setDisplay, report);

  useEffect(() => track("app_screen", { screen_name: screen.kind }), [screen.kind]);

  const findImage = (id: string) => images.find((image) => image.id === id)!;

  const assign = async (target: Slot, id: string) => {
    const next = { ...slots, [`slot${target}`]: id };
    setSlots(next);
    setShowing(target);
    setScreen({ kind: "compare" });
    await saveSlots(next);
  };

  async function openCrop(image: ImageMeta, fromImport: boolean, target: Slot) {
    const bytes = await getImageBytes(image.id);
    if (!bytes) throw new Error("The image no longer exists.");
    const original = await loadPhoto(fromStoredBytes(bytes.original));
    setScreen({ kind: "crop", image, original, fromImport, target });
  }

  async function onImport(target: Slot, file: File) {
    // A second paste can arrive before the first one is saved, so it would miss the duplicate check.
    if (importing.current) return;
    importing.current = true;
    try {
      await importFile(target, file);
    } finally {
      importing.current = false;
    }
  }

  async function importFile(target: Slot, file: File) {
    setMessage(undefined);
    if (!persisted.current) {
      persisted.current = true;
      requestPersistence();
    }
    const stored = await toStoredBytes(file);
    const hash = hashBytes(stored.bytes);
    const duplicate = await findDuplicate(hash, stored.bytes);
    if (duplicate) {
      await assign(target, duplicate.id).catch(report);
      return;
    }
    let original: HTMLCanvasElement;
    try {
      original = await loadPhoto(file);
    } catch {
      setMessage("The app cannot open this photo.");
      return;
    }
    try {
      const { width, height, thumbnail } = await renderImage(original, null);
      const image: ImageMeta = { id: newImageId(), createdAt: Date.now(), hash, crop: null, width, height, thumbnail };
      await addImage(image, { original: stored, cropped: null });
      setImages((list) => [...list, image]);
      setScreen({ kind: "crop", image, original, fromImport: true, target });
    } catch (error) {
      releaseCanvas(original);
      report(error);
    }
  }

  async function findDuplicate(hash: string, bytes: ArrayBuffer): Promise<ImageMeta | null> {
    for (const image of images.filter((item) => item.hash === hash)) {
      const existing = await getImageBytes(image.id);
      if (existing && sameBytes(existing.original.bytes, bytes)) return image;
    }
    return null;
  }

  async function saveCrop(crop: Crop | null) {
    if (screen.kind !== "crop") return;
    const { image, original, fromImport, target } = screen;
    try {
      const rendered = await renderImage(original, crop);
      const updated: ImageMeta = { ...image, crop, width: rendered.width, height: rendered.height, thumbnail: rendered.thumbnail };
      await updateImage(updated, rendered.cropped);
      if (rendered.canvas !== original) releaseCanvas(rendered.canvas);
      releaseCanvas(original);
      setImages((list) => list.map((item) => (item.id === image.id ? updated : item)));
      setRevision((r) => r + 1);
      if (fromImport) await assign(target, image.id);
      else setScreen({ kind: "compare" });
    } catch (error) {
      report(error);
    }
  }

  function onDone(corners: Quad, size: CanvasSize) {
    if (screen.kind !== "crop") return;
    const normalized = toNormalized(corners, screen.original.width, screen.original.height);
    setLastCorners(normalized);
    saveLastCorners(normalized).catch(report);
    saveCanvasSize(size);
    saveCrop({ corners: normalized, size });
  }

  function onCancelCrop() {
    if (screen.kind !== "crop") return;
    releaseCanvas(screen.original);
    setScreen(screen.fromImport ? { kind: "gallery", target: screen.target } : { kind: "compare" });
  }

  async function onDelete(ids: string[]) {
    try {
      const next = await deleteImages(ids);
      setImages((list) => list.filter((image) => !ids.includes(image.id)));
      setSlots(next);
    } catch (error) {
      report(error);
    }
  }

  async function onDeleteAll() {
    try {
      await deleteAllImages();
      setImages([]);
      setSlots({ slot1: null, slot2: null });
    } catch (error) {
      report(error);
    }
  }

  const loadExport = useCallback(
    async (ids: string[]) =>
      Promise.all(
        ids.map(async (id, index) => {
          const image = images.find((item) => item.id === id)!;
          const bytes = await getImageBytes(id);
          const stored = bytes!.cropped ?? bytes!.original;
          return new File([fromStoredBytes(stored)], exportFileName(new Date(image.createdAt), index + 1), { type: stored.type });
        }),
      ),
    [images],
  );

  if (screen.kind === "crop") {
    const { image, original, fromImport } = screen;
    const initialCorners = image.crop
      ? fromNormalized(image.crop.corners, original.width, original.height)
      : fromImport && lastCorners
        ? fromNormalized(lastCorners, original.width, original.height)
        : insetCorners(original.width, original.height, INSET);
    return (
      <CornerEditor
        key={image.id}
        image={original}
        initialCorners={initialCorners}
        initialSize={image.crop?.size ?? loadCanvasSize()}
        canSkip={fromImport || !!image.crop}
        autoDetect={!image.crop}
        detect={() => detect(readPixels(original))}
        onDone={onDone}
        onSkip={() => saveCrop(null)}
        onCancel={onCancelCrop}
      />
    );
  }

  if (screen.kind === "gallery") {
    const { target } = screen;
    return (
      <GalleryView
        images={images}
        slots={slots}
        target={target}
        message={message}
        onPick={(id) => assign(target, id).catch(report)}
        onImport={(file) => onImport(target, file)}
        onClose={() => setScreen({ kind: "compare" })}
        onDelete={onDelete}
        onDeleteAll={onDeleteAll}
        loadExport={loadExport}
        onExport={(files) => shareFiles(files, () => setMessage(`The app cannot share ${files.length} images. Select fewer and try again.`))}
      />
    );
  }

  const save = showing === 1 ? display.save1 : display.save2;
  return (
    <CompareView
      slot1={display.slot1}
      slot2={display.slot2}
      showing={showing}
      canSave={!!save}
      message={message}
      onShow={setShowing}
      onGallery={(target) => {
        setMessage(undefined);
        setScreen({ kind: "gallery", target });
      }}
      onCrop={() => {
        const id = showing === 1 ? slots.slot1 : slots.slot2;
        if (id) openCrop(findImage(id), false, showing).catch(report);
      }}
      onSave={() => save && shareFile(save)}
    />
  );
}

function useSlotDisplay(
  slots: Slots,
  images: ImageMeta[],
  revision: number,
  setDisplay: (display: Display) => void,
  report: (error: unknown) => void,
) {
  const shown = useRef<Display>(EMPTY_DISPLAY);
  const known = (id: string | null) => (id && images.some((image) => image.id === id) ? id : null);
  const slot1 = known(slots.slot1);
  const slot2 = known(slots.slot2);

  useEffect(() => {
    let current = true;
    buildDisplay(slot1, slot2, images).then(
      (next) => {
        if (!current) return release(next, EMPTY_DISPLAY);
        release(shown.current, next);
        shown.current = next;
        setDisplay(next);
      },
      (error) => current && report(error),
    );
    return () => {
      current = false;
    };
  }, [slot1, slot2, revision]);
}

async function buildDisplay(slot1: string | null, slot2: string | null, images: ImageMeta[]): Promise<Display> {
  const first = slot1 ? await croppedCanvas(slot1) : null;
  let second: HTMLCanvasElement | null = null;
  if (slot2 && first) {
    const bytes = (await getImageBytes(slot2))!;
    const original = await loadPhoto(fromStoredBytes(bytes.original));
    const crop = images.find((image) => image.id === slot2)?.crop;
    const corners = crop
      ? fromNormalized(crop.corners, original.width, original.height)
      : insetCorners(original.width, original.height, 0);
    second = canvasFromPixels(await warp(readPixels(original), corners, first.width, first.height));
    releaseCanvas(original);
  } else if (slot2) {
    second = await croppedCanvas(slot2);
  }
  const [save1, save2] = await Promise.all([first && encodeJpeg(first), second && encodeJpeg(second)]);
  return { slot1: first, slot2: second, save1, save2 };
}

async function croppedCanvas(id: string): Promise<HTMLCanvasElement> {
  const bytes = await getImageBytes(id);
  if (!bytes) throw new Error("The image no longer exists.");
  return loadPhoto(fromStoredBytes(bytes.cropped ?? bytes.original));
}

function release(previous: Display, next: Display) {
  for (const canvas of [previous.slot1, previous.slot2]) {
    if (canvas && canvas !== next.slot1 && canvas !== next.slot2) releaseCanvas(canvas);
  }
}
