import { Camera, Crop, Crosshair, Image, Share, Trash2 } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { PhotoButton } from "./PhotoButton";
import type { Size, View } from "../geometry/quad";
import { useOutlineColor, type OutlineColor } from "./outlineColor";
import { CanvasView, fitView, useStageSize } from "./stage";
import { usePinchZoom } from "./usePinchZoom";
import { applyZoom } from "./zoom";

type Props = {
  reference: HTMLCanvasElement | null;
  photo: HTMLCanvasElement | null;
  canAdjust: boolean;
  message?: string;
  onReference: (file: File) => void;
  onPhoto: (file: File) => void;
  onAdjust: () => void;
  onSave: () => void;
  onClear: () => void;
};

export function CompareView({ reference, photo, canAdjust, message, onReference, onPhoto, onAdjust, onSave, onClear }: Props) {
  const stageRef = useRef<HTMLDivElement>(null);
  const stage = useStageSize(stageRef);
  const [showing, setShowing] = useState<1 | 2>(photo ? 2 : 1);

  const { zoom, reset, handlers } = usePinchZoom(stageRef);
  const [crosshairs, setCrosshairs] = useState(false);
  const [outlineColor] = useOutlineColor();

  useEffect(() => setShowing(photo ? 2 : 1), [photo]);
  useEffect(reset, [reference, photo]);

  const current = showing === 2 ? photo : reference;
  const hint = message ?? (current ? undefined : emptyHint(showing, !!reference));
  const view = current && applyZoom(fitView(current, stage), zoom);

  return (
    <div className="compare">
      <div className="toolbar compare-toolbar">
        <div className="group">
          <span className={slotLabelClass(!!reference, showing === 1)}>1</span>
          <PhotoButton ariaLabel="Reference library" onFile={onReference}>
            <Image />
          </PhotoButton>
          <PhotoButton ariaLabel="Reference camera" camera onFile={onReference}>
            <Camera />
          </PhotoButton>
        </div>
        <div className="group">
          <span className={slotLabelClass(!!photo, showing === 2)}>2</span>
          <PhotoButton ariaLabel="Photo 2 camera" camera disabled={!reference} onFile={onPhoto}>
            <Camera />
          </PhotoButton>
          <PhotoButton ariaLabel="Photo 2 library" disabled={!reference} onFile={onPhoto}>
            <Image />
          </PhotoButton>
        </div>
        <div className="group">
          <button className="icon" aria-label="Adjust corners" disabled={!canAdjust} onClick={onAdjust}>
            <Crop />
          </button>
          <button className="icon" aria-label="Save" disabled={!photo} onClick={onSave}>
            <Share />
          </button>
          <button className="icon" aria-label="Clear" disabled={!reference} onClick={onClear}>
            <Trash2 />
          </button>
        </div>
      </div>
      <div ref={stageRef} className="stage" data-testid="compare-stage" data-zoom={zoom.k} {...handlers}>
        {current && view && <CanvasView source={current} view={view} stage={stage} />}
        {current && view && crosshairs && <Crosshairs image={current} view={view} stage={stage} color={outlineColor} />}
        {hint && <p className="hint">{hint}</p>}
      </div>
      <button
        className="toggle"
        aria-label={`Showing photo ${showing}`}
        onClick={() => setShowing((s) => (s === 1 ? 2 : 1))}
      >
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

function emptyHint(slot: 1 | 2, hasReference: boolean): string {
  if (slot === 1 || !hasReference) return "Pick a reference image to start.";
  return "No photo 2 yet. Take a photo of your work.";
}
