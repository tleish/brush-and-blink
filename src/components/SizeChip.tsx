import { Ruler } from "lucide-react";
import { useState } from "react";
import { CANVAS_PRESETS, sizeLabel, type CanvasSize } from "../gallery/cropSize";

const SIZE_KEY = "brush-and-blink.canvasSize";

type Props = { value: CanvasSize; onChange: (size: CanvasSize) => void };

export function SizeChip({ value, onChange }: Props) {
  const [open, setOpen] = useState(false);
  const [custom, setCustom] = useState(false);
  const [width, setWidth] = useState("");
  const [height, setHeight] = useState("");
  const customSize = { width: Number(width), height: Number(height) };
  const customValid = customSize.width > 0 && customSize.height > 0;

  const close = () => {
    setOpen(false);
    setCustom(false);
  };

  const choose = (size: CanvasSize) => {
    onChange(size);
    close();
  };

  return (
    <>
      <button className="size-chip" aria-label={`Canvas size: ${sizeLabel(value)}`} onClick={() => setOpen((o) => !o)}>
        <Ruler />
        {value === "auto" ? "Size" : sizeLabel(value)}
      </button>
      {open && <div className="size-backdrop" data-testid="size-backdrop" onClick={close} />}
      {open && (
        <div className="size-sheet" role="dialog" aria-label="Canvas or paper size">
          <h2>Canvas or paper size</h2>
          {(["auto", ...CANVAS_PRESETS] as CanvasSize[]).map((size) => (
            <button key={sizeLabel(size)} onClick={() => choose(size)}>
              {sizeLabel(size)}
            </button>
          ))}
          <button aria-pressed={custom} onClick={() => setCustom((c) => !c)}>
            Custom
          </button>
          {custom && (
            <div className="size-custom">
              <input type="number" min="0" inputMode="decimal" aria-label="Width" value={width} onChange={(e) => setWidth(e.target.value)} />
              <span>×</span>
              <input type="number" min="0" inputMode="decimal" aria-label="Height" value={height} onChange={(e) => setHeight(e.target.value)} />
              <button className="primary" disabled={!customValid} onClick={() => choose(customSize)}>
                OK
              </button>
            </div>
          )}
        </div>
      )}
    </>
  );
}

export function loadCanvasSize(): CanvasSize {
  try {
    const stored = JSON.parse(localStorage.getItem(SIZE_KEY) ?? '"auto"');
    if (stored === "auto") return "auto";
    return stored.width > 0 && stored.height > 0 ? stored : "auto";
  } catch {
    return "auto";
  }
}

export function saveCanvasSize(size: CanvasSize): void {
  try {
    localStorage.setItem(SIZE_KEY, JSON.stringify(size));
  } catch {
    // Private browsing can block storage.
  }
}
