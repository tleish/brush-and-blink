import { useEffect, useRef, useState } from "react";
import { PhotoButton } from "./PhotoButton";
import { CanvasView, fitView, useStageSize } from "./stage";

type Props = {
  reference: HTMLCanvasElement | null;
  photo: HTMLCanvasElement | null;
  canAdjust: boolean;
  message?: string;
  onReference: (file: File) => void;
  onPhoto: (file: File) => void;
  onAdjust: () => void;
  onSave: () => void;
};

export function CompareView({ reference, photo, canAdjust, message, onReference, onPhoto, onAdjust, onSave }: Props) {
  const stageRef = useRef<HTMLDivElement>(null);
  const stage = useStageSize(stageRef);
  const [showing, setShowing] = useState<1 | 2>(photo ? 2 : 1);

  useEffect(() => setShowing(photo ? 2 : 1), [photo]);

  const current = showing === 2 ? photo : reference;
  const hint = message ?? (reference ? undefined : "Pick a reference image to start.");

  return (
    <div className="compare">
      <div className="toolbar">
        <span className="group-label">Reference</span>
        <PhotoButton label="Library" ariaLabel="Reference library" onFile={onReference} />
        <PhotoButton label="Camera" ariaLabel="Reference camera" camera onFile={onReference} />
        <span className="group-label">Photo 2</span>
        <PhotoButton label="Camera" ariaLabel="Photo 2 camera" camera disabled={!reference} onFile={onPhoto} />
        <PhotoButton label="Library" ariaLabel="Photo 2 library" disabled={!reference} onFile={onPhoto} />
        <button disabled={!canAdjust} onClick={onAdjust}>
          Adjust corners
        </button>
        <button disabled={!photo} onClick={onSave}>
          Save
        </button>
      </div>
      <div ref={stageRef} className="stage">
        {current && <CanvasView source={current} view={fitView(current, stage)} stage={stage} />}
        {hint && <p className="hint">{hint}</p>}
      </div>
      <button
        className="toggle"
        aria-label={`Showing photo ${showing}`}
        disabled={!photo}
        onClick={() => setShowing((s) => (s === 1 ? 2 : 1))}
      >
        {showing}
      </button>
    </div>
  );
}
