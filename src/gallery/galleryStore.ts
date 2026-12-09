import type { Quad } from "../geometry/quad";
import type { Crop } from "./cropSize";
import type { StoredBytes } from "./imageRender";

export type ImageMeta = {
  id: string;
  createdAt: number;
  // Fingerprint of the original bytes, for finding duplicate imports.
  hash?: string;
  crop: Crop | null;
  width: number;
  height: number;
  thumbnail: StoredBytes;
};
export type ImageBytes = { original: StoredBytes; cropped: StoredBytes | null };
export type Slots = { slot1: string | null; slot2: string | null };

const DATABASE = "brush-and-blink";
const VERSION = 1;
const IMAGES = "images";
const BYTES = "imageBytes";
const SESSION = "session";
const EMPTY_SLOTS: Slots = { slot1: null, slot2: null };

function open(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(DATABASE, VERSION);
    request.onupgradeneeded = () => {
      const database = request.result;
      if (!database.objectStoreNames.contains(IMAGES)) database.createObjectStore(IMAGES, { keyPath: "id" });
      if (!database.objectStoreNames.contains(BYTES)) database.createObjectStore(BYTES);
      if (!database.objectStoreNames.contains(SESSION)) database.createObjectStore(SESSION);
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}

type Stores = Record<string, IDBObjectStore>;

async function transact<T>(names: string[], mode: IDBTransactionMode, work: (stores: Stores) => Promise<T> | T): Promise<T> {
  const database = await open();
  try {
    const transaction = database.transaction(names, mode);
    const done = new Promise<void>((resolve, reject) => {
      transaction.oncomplete = () => resolve();
      transaction.onerror = () => reject(transaction.error);
      transaction.onabort = () => reject(transaction.error ?? new DOMException("Transaction aborted.", "AbortError"));
    });
    const stores = Object.fromEntries(names.map((name) => [name, transaction.objectStore(name)]));
    let result: T;
    try {
      result = await work(stores);
    } catch (error) {
      done.catch(() => {});
      if (!transaction.error) transaction.abort();
      throw error;
    }
    await done;
    return result;
  } finally {
    database.close();
  }
}

function request<T>(req: IDBRequest): Promise<T> {
  return new Promise((resolve, reject) => {
    req.onsuccess = () => resolve(req.result as T);
    req.onerror = () => reject(req.error);
  });
}

export async function listImages(): Promise<ImageMeta[]> {
  const images = await transact([IMAGES], "readonly", (s) => request<ImageMeta[]>(s[IMAGES].getAll()));
  return images.sort((a, b) => a.createdAt - b.createdAt);
}

export function getImageBytes(id: string): Promise<ImageBytes | null> {
  return transact([BYTES], "readonly", async (s) => (await request<ImageBytes | undefined>(s[BYTES].get(id))) ?? null);
}

export function addImage(meta: ImageMeta, bytes: ImageBytes): Promise<void> {
  return transact([IMAGES, BYTES], "readwrite", async (s) => {
    await request(s[IMAGES].add(meta));
    await request(s[BYTES].put(bytes, meta.id));
  });
}

export function updateImage(meta: ImageMeta, cropped: StoredBytes | null): Promise<void> {
  return transact([IMAGES, BYTES], "readwrite", async (s) => {
    const stored = await request<ImageBytes | undefined>(s[BYTES].get(meta.id));
    if (!stored) throw new Error("The image no longer exists.");
    await request(s[IMAGES].put(meta));
    await request(s[BYTES].put({ ...stored, cropped }, meta.id));
  });
}

export function deleteImages(ids: string[]): Promise<Slots> {
  return transact([IMAGES, BYTES, SESSION], "readwrite", async (s) => {
    for (const id of ids) {
      await request(s[IMAGES].delete(id));
      await request(s[BYTES].delete(id));
    }
    const slots = (await request<Slots | undefined>(s[SESSION].get("slots"))) ?? EMPTY_SLOTS;
    const next = {
      slot1: slots.slot1 && ids.includes(slots.slot1) ? null : slots.slot1,
      slot2: slots.slot2 && ids.includes(slots.slot2) ? null : slots.slot2,
    };
    await request(s[SESSION].put(next, "slots"));
    return next;
  });
}

export function deleteAllImages(): Promise<void> {
  return transact([IMAGES, BYTES, SESSION], "readwrite", async (s) => {
    await request(s[IMAGES].clear());
    await request(s[BYTES].clear());
    await request(s[SESSION].put(EMPTY_SLOTS, "slots"));
  });
}

export async function loadSlots(): Promise<Slots> {
  return (await transact([SESSION], "readonly", (s) => request<Slots | undefined>(s[SESSION].get("slots")))) ?? EMPTY_SLOTS;
}

export function saveSlots(slots: Slots): Promise<void> {
  return transact([SESSION], "readwrite", async (s) => {
    await request(s[SESSION].put(slots, "slots"));
  });
}

export async function loadLastCorners(): Promise<Quad | null> {
  return (await transact([SESSION], "readonly", (s) => request<Quad | undefined>(s[SESSION].get("lastCorners")))) ?? null;
}

export function saveLastCorners(corners: Quad): Promise<void> {
  return transact([SESSION], "readwrite", async (s) => {
    await request(s[SESSION].put(corners, "lastCorners"));
  });
}

// crypto.randomUUID needs HTTPS (or localhost) and iOS 15.4, but getRandomValues works everywhere.
export function newImageId(): string {
  return Array.from(crypto.getRandomValues(new Uint8Array(16)), (byte) => byte.toString(16).padStart(2, "0")).join("");
}

// Safari often reports a full disk as UnknownError or a plain abort instead of QuotaExceededError.
export function isStorageFull(error: unknown): boolean {
  return error instanceof DOMException && ["QuotaExceededError", "UnknownError", "AbortError"].includes(error.name);
}

export function requestPersistence(): void {
  navigator.storage?.persist?.().catch(() => {});
}
