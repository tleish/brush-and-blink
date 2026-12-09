// navigator.clipboard.read needs HTTPS (or localhost).
export function canReadClipboard(): boolean {
  return typeof navigator.clipboard?.read === "function";
}

export async function readClipboardImage(): Promise<File | null> {
  for (const item of await navigator.clipboard.read()) {
    const type = item.types.find((t) => t.startsWith("image/"));
    if (type) return new File([await item.getType(type)], `pasted.${type.split("/")[1]}`, { type });
  }
  return null;
}

// Safari has no clipboard-read permission and shows its own Paste button on every read,
// so this only looks when the browser already allows it. null means unknown.
export async function clipboardHasImage(): Promise<boolean | null> {
  if (!canReadClipboard() || !navigator.permissions) return null;
  try {
    const { state } = await navigator.permissions.query({ name: "clipboard-read" as PermissionName });
    if (state !== "granted") return null;
    return (await readClipboardImage()) !== null;
  } catch {
    return null;
  }
}

export function imageFromPaste(data: DataTransfer | null): File | null {
  return [...(data?.files ?? [])].find((file) => file.type.startsWith("image/")) ?? null;
}
