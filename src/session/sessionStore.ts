import type { Quad } from "../geometry/quad";

const DATABASE = "sightsize";
const STORE = "session";

function open(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(DATABASE, 1);
    request.onupgradeneeded = () => request.result.createObjectStore(STORE);
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}

async function run<T>(mode: IDBTransactionMode, action: (store: IDBObjectStore) => IDBRequest): Promise<T | null> {
  try {
    const database = await open();
    return await new Promise<T | null>((resolve, reject) => {
      const request = action(database.transaction(STORE, mode).objectStore(STORE));
      request.onsuccess = () => resolve((request.result as T) ?? null);
      request.onerror = () => reject(request.error);
    }).finally(() => database.close());
  } catch {
    return null;
  }
}

type StoredPhoto = { bytes: ArrayBuffer; type: string };

// Bytes instead of a Blob, because Safari has had bugs storing Blobs in IndexedDB.
async function savePhoto(key: string, photo: Blob): Promise<void> {
  const stored: StoredPhoto = { bytes: await photo.arrayBuffer(), type: photo.type };
  await run("readwrite", (store) => store.put(stored, key));
}

async function loadPhoto(key: string): Promise<Blob | null> {
  const stored = await run<StoredPhoto>("readonly", (store) => store.get(key));
  return stored && new Blob([stored.bytes], { type: stored.type });
}

export const saveReference = (photo: Blob) => savePhoto("reference", photo);
export const loadReference = () => loadPhoto("reference");
export const saveOriginal = (photo: Blob) => savePhoto("original", photo);
export const loadOriginal = () => loadPhoto("original");

export async function clearPhotos(): Promise<void> {
  await run("readwrite", (store) => store.delete("reference"));
  await run("readwrite", (store) => store.delete("original"));
}

export async function saveCorners(normalized: Quad): Promise<void> {
  await run("readwrite", (store) => store.put(normalized, "corners"));
}

export function loadCorners(): Promise<Quad | null> {
  return run<Quad>("readonly", (store) => store.get("corners"));
}
