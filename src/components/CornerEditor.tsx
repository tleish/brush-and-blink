import { ScanSearch, X, ZoomIn } from "lucide-react";
import { useEffect, useRef, useState, type PointerEvent } from "react";
import { clampPoint, isConvex, nextCornerIndex, toScreenPoint, type Point, type Quad } from "../geometry/quad";
import type { CanvasSize } from "../gallery/cropSize";
import { useOutlineColor } from "./outlineColor";
import { SizeChip } from "./SizeChip";
import { CanvasView, centeredView, fitView, useStageSize } from "./stage";

const ZOOM = 3;
const HANDLE_SIZE = 48;
const CORNER_NAMES = ["top-left", "top-right", "bottom-right", "bottom-left"];

type Props = {
  image: HTMLCanvasElement;
  initialCorners: Quad;
  initialSize: CanvasSize;
  canSkip: boolean;
  autoDetect: boolean;
  detect: () => Promise<Quad | null>;
  onDone: (corners: Quad, size: CanvasSize) => void;
  onSkip: () => void;
  onCancel: () => void;
};

type Drag = { pointerId: number; start: Point; corner: Point };

export function CornerEditor({ image, initialCorners, initialSize, canSkip, autoDetect, detect, onDone, onSkip, onCancel }: Props) {
  const stageRef = useRef<HTMLDivElement>(null);
  const stage = useStageSize(stageRef);
  const [corners, setCorners] = useState(initialCorners);
  const [selected, setSelected] = useState(0);
  const [zoomed, setZoomed] = useState(false);
  const [status, setStatus] = useState("");
  const [size, setSize] = useState(initialSize);
  const [outlineColor, setOutlineColor] = useOutlineColor();
  const drag = useRef<Drag | null>(null);
  const moved = useRef(false);
  const mounted = useRef(true);

  const runDetection = async (replaceMoved: boolean) => {
    setStatus("Detecting…");
    const detected = await detect().catch(() => null);
    if (!mounted.current) return;
    setStatus(detected ? "" : "No corners found");
    if (detected && (replaceMoved || !moved.current)) setCorners(detected);
  };

  useEffect(() => {
    mounted.current = true;
    if (autoDetect) runDetection(false);
    return () => {
      mounted.current = false;
    };
  }, []);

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
    moved.current = true;
  };

  const endDrag = () => {
    drag.current = null;
  };

  const screenCorners = corners.map((p) => toScreenPoint(p, view));
  const outlinePoints = screenCorners.map((p) => `${p.x},${p.y}`).join(" ");

  return (
    <div className="editor">
      <div className="toolbar editor-header">
        <SizeChip value={size} onChange={setSize} />
        <span className="spacer" />
        {canSkip && <button onClick={onSkip}>Skip</button>}
        <button className="icon" aria-label="Cancel" onClick={onCancel}>
          <X />
        </button>
      </div>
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
            <circle
              key={CORNER_NAMES[i]}
              role="button"
              aria-label={`${CORNER_NAMES[i]} corner`}
              aria-pressed={i === selected}
              data-index={i}
              data-x={p.x}
              data-y={p.y}
              cx={p.x}
              cy={p.y}
              r={HANDLE_SIZE / 2}
              className={i === selected ? "handle selected" : "handle"}
            />
          ))}
        </svg>
      </div>
      <div className="toolbar editor-tools">
        <span className="status">{status}</span>
        <button className="icon" aria-label="Detect corners" onClick={() => runDetection(true)}>
          <ScanSearch />
        </button>
        <button
          className="icon"
          aria-label={`Outline color: ${outlineColor}`}
          onClick={() => setOutlineColor(outlineColor === "black" ? "white" : "black")}
        >
          <span className={`swatch swatch-${outlineColor}`} />
        </button>
        <button className="icon" aria-label="Zoom" aria-pressed={zoomed} onClick={() => setZoomed((z) => !z)}>
          <ZoomIn />
        </button>
        <button onClick={() => setSelected(nextCornerIndex)}>Next</button>
        <span className="spacer" />
        <button className="primary" disabled={!valid} onClick={() => onDone(corners, size)}>
          Done
        </button>
      </div>
    </div>
  );
}
