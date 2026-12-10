import { Check, Image, ImageOff, Plus, X } from "lucide-react";
import { useEffect, useLayoutEffect, useMemo, useRef, useState, type ReactNode } from "react";
import type { ImageMeta, Slots } from "../gallery/galleryStore";
import { fromStoredBytes } from "../gallery/imageRender";
import type { Slot } from "./CompareView";
import { imageFromPaste } from "../photo/clipboardImage";
import { AddMenu } from "./AddMenu";

type Props = {
  images: ImageMeta[];
  slots: Slots;
  target: Slot;
  message?: string;
  onPick: (id: string) => void;
  onImport: (file: File) => void;
  onClose: () => void;
  onDelete: (ids: string[]) => void;
  onDeleteAll: () => void;
  loadExport: (ids: string[]) => Promise<File[]>;
  onExport: (files: File[]) => void;
};

export function GalleryView({ images, slots, target, message, onPick, onImport, onClose, onDelete, onDeleteAll, loadExport, onExport }: Props) {
  const sorted = useMemo(() => [...images].sort((a, b) => a.createdAt - b.createdAt), [images]);
  const urls = useThumbnailUrls(sorted);
  const [selecting, setSelecting] = useState(false);
  const [selected, setSelected] = useState<string[]>([]);
  const exportFiles = useExportFiles(selected, loadExport);
  const [broken, setBroken] = useState<Set<string>>(new Set());
  const [adding, setAdding] = useState(false);
  const importRef = useRef(onImport);
  importRef.current = onImport;

  useEffect(() => {
    if (selecting) return;
    const onPaste = (event: ClipboardEvent) => {
      const file = imageFromPaste(event.clipboardData);
      if (file) importRef.current(file);
    };
    document.addEventListener("paste", onPaste);
    return () => document.removeEventListener("paste", onPaste);
  }, [selecting]);
  const grid = useRef<HTMLUListElement>(null);
  const allSelected = sorted.length > 0 && selected.length === sorted.length;

  useLayoutEffect(() => {
    grid.current?.scrollTo?.(0, grid.current.scrollHeight);
  }, []);

  const endSelecting = () => {
    setSelecting(false);
    setSelected([]);
  };

  const tap = (id: string) => {
    if (!selecting) return onPick(id);
    setSelected((current) => (current.includes(id) ? current.filter((s) => s !== id) : [...current, id]));
  };

  const deleteSelected = () => {
    if (!window.confirm(`Delete ${selected.length} images?`)) return;
    onDelete(sorted.filter((image) => selected.includes(image.id)).map((image) => image.id));
    endSelecting();
  };

  const deleteAll = () => {
    if (window.confirm(`Delete all ${images.length} images?`)) onDeleteAll();
  };

  return (
    <div className="gallery">
      <div className="toolbar gallery-header">
        {selecting ? (
          <button onClick={() => setSelected(allSelected ? [] : sorted.map((image) => image.id))}>
            {allSelected ? "Select none" : "Select all"}
          </button>
        ) : (
          <button disabled={!images.length} onClick={() => setSelecting(true)}>
            Select
          </button>
        )}
        <h1>{selecting ? `${selected.length} selected` : `Choose photo ${target}`}</h1>
        {selecting ? (
          <button onClick={endSelecting}>Cancel</button>
        ) : (
          <button className="icon" aria-label="Close" onClick={onClose}>
            <X />
          </button>
        )}
      </div>
      <ul className="gallery-grid" ref={grid}>
        {sorted.map((image, index) => (
          <li key={image.id}>
            <button
              className="thumbnail"
              aria-label={`Image ${index + 1}`}
              aria-pressed={selecting ? selected.includes(image.id) : undefined}
              data-id={image.id}
              onClick={() => tap(image.id)}
            >
              {broken.has(image.id) ? (
                <ImageOff data-testid="broken" />
              ) : (
                urls.has(image.id) && (
                  <img src={urls.get(image.id)} alt="" onError={() => setBroken((b) => new Set(b).add(image.id))} />
                )
              )}
              <span className="badges">
                {slots.slot1 === image.id && <span className="badge">1</span>}
                {slots.slot2 === image.id && <span className="badge">2</span>}
              </span>
              {selecting && selected.includes(image.id) && <Check className="checkmark" />}
            </button>
          </li>
        ))}
        {!selecting && (
          <li>
            <button className="add-tile" aria-label="Add photo" onClick={() => setAdding(true)}>
              <AddIcon>
                <Image />
              </AddIcon>
            </button>
          </li>
        )}
      </ul>
      {!images.length && <p className="hint gallery-hint">Add a photo to start.</p>}
      {adding && (
        <AddMenu
          onFile={(file) => {
            setAdding(false);
            onImport(file);
          }}
          onClose={() => setAdding(false)}
        />
      )}
      {message && <p className="gallery-message">{message}</p>}
      <div className="toolbar gallery-actions">
        {selecting ? (
          <>
            <button disabled={!selected.length || !exportFiles} onClick={() => exportFiles && onExport(exportFiles)}>
              Export {selected.length}
            </button>
            <button className="danger" disabled={!selected.length} onClick={deleteSelected}>
              Delete {selected.length}
            </button>
          </>
        ) : (
          <button className="danger" disabled={!images.length} onClick={deleteAll}>
            Delete all
          </button>
        )}
      </div>
    </div>
  );
}

function AddIcon({ children }: { children: ReactNode }) {
  return (
    <span className="add-icon">
      {children}
      <Plus className="add-plus" strokeWidth={3} />
    </span>
  );
}

function useThumbnailUrls(images: ImageMeta[]): Map<string, string> {
  const [urls, setUrls] = useState(new Map<string, string>());
  useEffect(() => {
    const created = new Map(images.map((image) => [image.id, URL.createObjectURL(fromStoredBytes(image.thumbnail))]));
    setUrls(created);
    return () => created.forEach((url) => URL.revokeObjectURL(url));
  }, [images]);
  return urls;
}

// iOS only shares from inside the tap, so the files are read ahead each time the selection changes.
function useExportFiles(selected: string[], loadExport: (ids: string[]) => Promise<File[]>): File[] | null {
  const [files, setFiles] = useState<File[] | null>(null);
  useEffect(() => {
    setFiles(null);
    if (!selected.length) return;
    let current = true;
    loadExport(selected).then(
      (loaded) => current && setFiles(loaded),
      () => {},
    );
    return () => {
      current = false;
    };
  }, [selected, loadExport]);
  return files;
}
