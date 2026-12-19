import { Crop, Crosshair, Plus, RotateCw, Share } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import type { Size, View } from "../geometry/quad";
import { useOutlineColor, type OutlineColor } from "./outlineColor";
import { CanvasView, fitView, useStageSize } from "./stage";
import { usePinchZoom } from "./usePinchZoom";
import { applyZoom } from "./zoom";

export type Slot = 1 | 2;

type Props = {
  slot1: HTMLCanvasElement | null;
  slot2: HTMLCanvasElement | null;
  showing: Slot;
  canSave: boolean;
  message?: string;
  onShow: (slot: Slot) => void;
  onGallery: (slot: Slot) => void;
  onCrop: () => void;
  onSave: () => void;
};

export function CompareView({ slot1, slot2, showing, canSave, message, onShow, onGallery, onCrop, onSave }: Props) {
  const stageRef = useRef<HTMLDivElement>(null);
  const stage = useStageSize(stageRef);
  const [upsideDown, setUpsideDown] = useState(false);
  const { zoom, reset, handlers } = usePinchZoom(stageRef, upsideDown);
  const [crosshairs, setCrosshairs] = useState(false);
  const [grayscale, setGrayscale] = useState(false);
  const [outlineColor] = useOutlineColor();
  const [opacity, setOpacity] = useState(fullOpacity(showing));
  const [syncedShowing, setSyncedShowing] = useState(showing);
  const [fade, setFade] = useState(false);

  if (showing !== syncedShowing) {
    setSyncedShowing(showing);
    if (sideOf(opacity) !== showing) {
      setOpacity(fullOpacity(showing));
      setFade(true);
    }
  }

  const show = (slot: Slot) => {
    const target = opacity === fullOpacity(slot) ? otherSlot(slot) : slot;
    setOpacity(fullOpacity(target));
    setFade(true);
    onShow(target);
  };

  const slide = (value: number) => {
    setOpacity(value);
    setFade(false);
    if (sideOf(value) !== showing) onShow(sideOf(value));
  };

  useEffect(reset, [slot1, slot2]);

  const current = showing === 2 ? slot2 : slot1;
  const viewOf = (image: HTMLCanvasElement) => applyZoom(fitView(image, stage), zoom);
  const view = current && viewOf(current);

  const slotButton = (slot: Slot) => (
    <button
      className="slot-button"
      aria-label={`Show photo ${slot}`}
      aria-pressed={showing === slot}
      onClick={() => show(slot)}
    >
      {slot}
    </button>
  );

  return (
    <div className="compare">
      <div className="toolbar compare-toolbar">
        <button className="icon" aria-label={`Photo ${showing} gallery`} onClick={() => onGallery(showing)}>
          <Plus />
        </button>
        <span className="spacer" />
        <div className="group">
          <button className="icon" aria-label="Black and white" aria-pressed={grayscale} onClick={() => setGrayscale((g) => !g)}>
            <HalfCircle />
          </button>
          <button className="icon" aria-label="Upside down" aria-pressed={upsideDown} onClick={() => setUpsideDown((u) => !u)}>
            <RotateCw />
          </button>
          <button className="icon" aria-label="Crosshairs" aria-pressed={crosshairs} onClick={() => setCrosshairs((c) => !c)}>
            <Crosshair />
          </button>
          <button className="icon" aria-label="Crop" disabled={!current} onClick={onCrop}>
            <Crop />
          </button>
          <button className="icon" aria-label="Save" disabled={!current || !canSave} onClick={onSave}>
            <Share />
          </button>
        </div>
      </div>
      <div ref={stageRef} className={stageClass(grayscale, fade, upsideDown)} data-testid="compare-stage" data-zoom={zoom.k} {...handlers}>
        {slot1 && <CanvasView source={slot1} view={viewOf(slot1)} stage={stage} opacity={slot2 ? 1 : 1 - opacity / 100} />}
        {slot2 && <CanvasView source={slot2} view={viewOf(slot2)} stage={stage} opacity={opacity / 100} />}
        {current && view && crosshairs && <Crosshairs image={current} view={view} stage={stage} color={outlineColor} />}
        {current ? (
          message && <p className="hint">{message}</p>
        ) : (
          <div className="empty-slot">
            {/* Stops the stage's pointer capture, which would steal the click. */}
            <button
              className="add-photo"
              aria-label={`Add photo ${showing}`}
              onPointerDown={(event) => event.stopPropagation()}
              onClick={() => onGallery(showing)}
            >
              <Plus />
            </button>
            <p>{message ?? HINTS[showing]}</p>
          </div>
        )}
      </div>
      <div className="toolbar compare-footer">
        {slotButton(1)}
        <input
          type="range"
          className="opacity-slider"
          aria-label="Photo 2 opacity"
          min={0}
          max={100}
          value={opacity}
          onChange={(e) => slide(Number(e.target.value))}
        />
        {slotButton(2)}
      </div>
    </div>
  );
}

const HINTS: Record<Slot, string> = {
  1: "Choose a reference photo.",
  2: "Add a photo of your work.",
};

function Crosshairs({ image, view, stage, color }: { image: Size; view: View; stage: Size; color: OutlineColor }) {
  const left = view.offsetX;
  const top = view.offsetY;
  const right = left + image.width * view.scale;
  const bottom = top + image.height * view.scale;
  const centerX = (left + right) / 2;
  const centerY = (top + bottom) / 2;
  return (
    <svg className="overlay" data-testid="crosshairs" width={stage.width} height={stage.height}>
      <line x1={centerX} y1={top} x2={centerX} y2={bottom} className={`outline outline-${color}`} />
      <line x1={left} y1={centerY} x2={right} y2={centerY} className={`outline outline-${color}`} />
    </svg>
  );
}

function HalfCircle() {
  return (
    <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
      <circle cx="12" cy="12" r="10" />
      <path d="M12 2a10 10 0 0 1 0 20z" fill="currentColor" />
    </svg>
  );
}

function stageClass(grayscale: boolean, fade: boolean, upsideDown: boolean): string {
  return ["stage", grayscale && "grayscale", fade && "fade", upsideDown && "upside-down"].filter(Boolean).join(" ");
}

function fullOpacity(slot: Slot): number {
  return slot === 2 ? 100 : 0;
}

function otherSlot(slot: Slot): Slot {
  return slot === 1 ? 2 : 1;
}

function sideOf(opacity: number): Slot {
  return opacity >= 50 ? 2 : 1;
}
