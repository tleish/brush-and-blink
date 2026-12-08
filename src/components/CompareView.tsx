import { Camera, Crop, Image, Share, Trash2 } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { PhotoButton } from "./PhotoButton";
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

  useEffect(() => setShowing(photo ? 2 : 1), [photo]);
  useEffect(reset, [reference, photo]);

  const current = showing === 2 ? photo : reference;
  const hint = message ?? (current ? undefined : emptyHint(showing, !!reference));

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
        {current && <CanvasView source={current} view={applyZoom(fitView(current, stage), zoom)} stage={stage} />}
        {hint && <p className="hint">{hint}</p>}
      </div>
      <button
        className="toggle"
        aria-label={`Showing photo ${showing}`}
        onClick={() => setShowing((s) => (s === 1 ? 2 : 1))}
      >
        {showing}
      </button>
    </div>
  );
}

function slotLabelClass(filled: boolean, active: boolean): string {
  return ["group-label", filled && "filled", active && "active"].filter(Boolean).join(" ");
}

function emptyHint(slot: 1 | 2, hasReference: boolean): string {
  if (slot === 1 || !hasReference) return "Pick a reference image to start.";
  return "No photo 2 yet. Take a photo of your work.";
}
