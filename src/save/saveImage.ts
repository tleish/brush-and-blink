const JPEG_QUALITY = 0.92;

export function photoFileName(date: Date): string {
  const pad = (n: number) => String(n).padStart(2, "0");
  const day = `${date.getFullYear()}${pad(date.getMonth() + 1)}${pad(date.getDate())}`;
  return `sightsize-${day}-${pad(date.getHours())}${pad(date.getMinutes())}.jpg`;
}

export function encodeJpeg(canvas: HTMLCanvasElement, date = new Date()): Promise<File> {
  return new Promise((resolve, reject) => {
    canvas.toBlob(
      (blob) => (blob ? resolve(new File([blob], photoFileName(date), { type: "image/jpeg" })) : reject(new Error("Encoding failed."))),
      "image/jpeg",
      JPEG_QUALITY,
    );
  });
}

// Safari refuses navigator.share() unless it runs right after the tap, so nothing here may await first.
export function shareFile(file: File): void {
  if (navigator.canShare?.({ files: [file] })) {
    navigator.share({ files: [file] }).catch(() => {});
    return;
  }
  const link = document.createElement("a");
  link.href = URL.createObjectURL(file);
  link.download = file.name;
  link.click();
  setTimeout(() => URL.revokeObjectURL(link.href), 60_000);
}
