const JPEG_QUALITY = 0.92;

export function photoFileName(date: Date): string {
  return `${fileStem(date)}.jpg`;
}

export function exportFileName(date: Date, position: number): string {
  return `${fileStem(date)}-${position}.jpg`;
}

function fileStem(date: Date): string {
  const pad = (n: number) => String(n).padStart(2, "0");
  const day = `${date.getFullYear()}${pad(date.getMonth() + 1)}${pad(date.getDate())}`;
  return `brush-and-blink-${day}-${pad(date.getHours())}${pad(date.getMinutes())}`;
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
  shareFiles([file], () => {});
}

export function shareFiles(files: File[], onError: (error: unknown) => void): void {
  if (navigator.canShare?.({ files })) {
    navigator.share({ files }).catch((error) => {
      if (!(error instanceof DOMException && error.name === "AbortError")) onError(error);
    });
    return;
  }
  files.forEach(download);
}

function download(file: File) {
  const link = document.createElement("a");
  link.href = URL.createObjectURL(file);
  link.download = file.name;
  link.click();
  setTimeout(() => URL.revokeObjectURL(link.href), 60_000);
}
