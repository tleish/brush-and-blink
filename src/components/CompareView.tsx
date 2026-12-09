import { Crop, Crosshair, Images, Share } from "lucide-react";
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
  const { zoom, reset, handlers } = usePinchZoom(stageRef);
  const [crosshairs, setCrosshairs] = useState(false);
  const [outlineColor] = useOutlineColor();

  useEffect(reset, [slot1, slot2]);

  const current = showing === 2 ? slot2 : slot1;
  const hint = message ?? (current ? undefined : HINTS[showing]);
  const view = current && applyZoom(fitView(current, stage), zoom);

  return (
    <div className="compare">
      <div className="toolbar compare-toolbar">
        {([1, 2] as const).map((slot) => (
          <div className="group" key={slot}>
            <span className={slotLabelClass(!!(slot === 1 ? slot1 : slot2), showing === slot)}>{slot}</span>
            <button className="icon" aria-label={`Photo ${slot} gallery`} onClick={() => onGallery(slot)}>
              <Images />
            </button>
          </div>
        ))}
        <div className="group">
          <button className="icon" aria-label="Crop" disabled={!current} onClick={onCrop}>
            <Crop />
          </button>
          <button className="icon" aria-label="Save" disabled={!current || !canSave} onClick={onSave}>
            <Share />
          </button>
        </div>
      </div>
      <div ref={stageRef} className="stage" data-testid="compare-stage" data-zoom={zoom.k} {...handlers}>
        {current && view && <CanvasView source={current} view={view} stage={stage} />}
        {current && view && crosshairs && <Crosshairs image={current} view={view} stage={stage} color={outlineColor} />}
        {hint && <p className="hint">{hint}</p>}
      </div>
      <button className="toggle" aria-label={`Showing photo ${showing}`} onClick={() => onShow(showing === 1 ? 2 : 1)}>
        {showing}
      </button>
      <button
        className="icon crosshair-toggle"
        aria-label="Crosshairs"
        aria-pressed={crosshairs}
        onClick={() => setCrosshairs((c) => !c)}
      >
        <Crosshair />
      </button>
    </div>
  );
}

const HINTS: Record<Slot, string> = {
  1: "Tap the gallery button next to 1 to choose a reference.",
  2: "Tap the gallery button next to 2 to add a photo of your work.",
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

function slotLabelClass(filled: boolean, active: boolean): string {
  return ["group-label", filled && "filled", active && "active"].filter(Boolean).join(" ");
}
