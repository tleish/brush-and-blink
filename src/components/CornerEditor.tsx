import { X } from "lucide-react";
import { useEffect, useRef, useState, type PointerEvent } from "react";
import { clampPoint, isConvex, nextCornerIndex, toScreenPoint, type Point, type Quad } from "../geometry/quad";
import { CanvasView, centeredView, fitView, useStageSize } from "./stage";

const ZOOM = 3;
const HANDLE_SIZE = 48;
const CORNER_NAMES = ["top-left", "top-right", "bottom-right", "bottom-left"];

type Props = {
  image: HTMLCanvasElement;
  initialCorners: Quad;
  detectedCorners?: Quad | null;
  detecting: boolean;
  onDone: (corners: Quad) => void;
  onCancel: () => void;
};

type Drag = { pointerId: number; start: Point; corner: Point };
type OutlineColor = "black" | "white";

const OUTLINE_KEY = "sightsize.outlineColor";

function useOutlineColor(): [OutlineColor, (color: OutlineColor) => void] {
  const [color, setColor] = useState<OutlineColor>(() => {
    try {
      return localStorage.getItem(OUTLINE_KEY) === "white" ? "white" : "black";
    } catch {
      return "black";
    }
  });
  const update = (next: OutlineColor) => {
    setColor(next);
    try {
      localStorage.setItem(OUTLINE_KEY, next);
    } catch {
      // Private browsing can block storage.
    }
  };
  return [color, update];
}

export function CornerEditor({ image, initialCorners, detectedCorners, detecting, onDone, onCancel }: Props) {
  const stageRef = useRef<HTMLDivElement>(null);
  const stage = useStageSize(stageRef);
  const [corners, setCorners] = useState(initialCorners);
  const [selected, setSelected] = useState(0);
  const [zoomed, setZoomed] = useState(false);
  const [moved, setMoved] = useState(false);
  const [outlineColor, setOutlineColor] = useOutlineColor();
  const drag = useRef<Drag | null>(null);

  useEffect(() => {
    if (detectedCorners && !moved) setCorners(detectedCorners);
  }, [detectedCorners]);

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key !== "Tab") return;
      event.preventDefault();
      setSelected(nextCornerIndex);
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, []);

  const fit = fitView(image, stage);
  const view = zoomed ? centeredView(corners[selected], fit.scale * ZOOM, stage) : fit;
  const valid = isConvex(corners);

  const startDrag = (event: PointerEvent, index: number) => {
    event.currentTarget.setPointerCapture?.(event.pointerId);
    drag.current = { pointerId: event.pointerId, start: { x: event.clientX, y: event.clientY }, corner: corners[index] };
  };

  const onPointerDown = (event: PointerEvent) => {
    const index = Number((event.target as Element).getAttribute("data-index") ?? selected);
    setSelected(index);
    startDrag(event, index);
  };

  const onPointerMove = (event: PointerEvent) => {
    const current = drag.current;
    if (!current || current.pointerId !== event.pointerId) return;
    const dx = (event.clientX - current.start.x) / view.scale;
    const dy = (event.clientY - current.start.y) / view.scale;
    if (dx === 0 && dy === 0) return;
    const point = clampPoint({ x: current.corner.x + dx, y: current.corner.y + dy }, image.width, image.height);
    setCorners((previous) => previous.map((p, i) => (i === selected ? point : p)) as Quad);
    setMoved(true);
  };

  const endDrag = () => {
    drag.current = null;
  };

  const screenCorners = corners.map((p) => toScreenPoint(p, view));
  const outlinePoints = screenCorners.map((p) => `${p.x},${p.y}`).join(" ");

  return (
    <div className="editor">
      <div
        ref={stageRef}
        className="stage"
        data-testid="stage"
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={endDrag}
        onPointerCancel={endDrag}
      >
        <CanvasView source={image} view={view} stage={stage} />
        <svg className="overlay" width={stage.width} height={stage.height}>
          <polygon points={outlinePoints} className={`outline outline-${outlineColor}${valid ? "" : " invalid"}`} />
          {screenCorners.map((p, i) => (
            <rect
              key={CORNER_NAMES[i]}
              role="button"
              aria-label={`${CORNER_NAMES[i]} corner`}
              aria-pressed={i === selected}
              data-index={i}
              data-x={p.x}
              data-y={p.y}
              x={p.x - HANDLE_SIZE / 2}
              y={p.y - HANDLE_SIZE / 2}
              width={HANDLE_SIZE}
              height={HANDLE_SIZE}
              className={i === selected ? "handle selected" : "handle"}
            />
          ))}
        </svg>
      </div>
      <button className="icon close" aria-label="Cancel" onClick={onCancel}>
        <X />
      </button>
      <div className="toolbar">
        <span className="status">{detecting ? "Detecting…" : ""}</span>
        <button
          className="icon"
          aria-label={`Outline color: ${outlineColor}`}
          onClick={() => setOutlineColor(outlineColor === "black" ? "white" : "black")}
        >
          <span className={`swatch swatch-${outlineColor}`} />
        </button>
        <button onClick={() => setZoomed((z) => !z)} aria-pressed={zoomed}>
          Zoom
        </button>
        <button onClick={() => setSelected(nextCornerIndex)}>Next</button>
        <button className="primary" disabled={!valid} onClick={() => onDone(corners)}>
          Done
        </button>
      </div>
    </div>
  );
}
