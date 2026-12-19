import { useRef, useState, type PointerEvent, type RefObject } from "react";
import type { Point } from "../geometry/quad";
import { IDENTITY, pan, pinch, settle, type Zoom } from "./zoom";

type Gesture = { zoom: Zoom; points: Map<number, Point> };

export function usePinchZoom(stageRef: RefObject<HTMLElement | null>, upsideDown = false) {
  const [zoom, setZoom] = useState(IDENTITY);
  const zoomRef = useRef(IDENTITY);
  const pointers = useRef(new Map<number, Point>());
  const gesture = useRef<Gesture | null>(null);

  const update = (next: Zoom) => {
    zoomRef.current = next;
    setZoom(next);
  };

  const restart = () => {
    gesture.current = pointers.current.size ? { zoom: zoomRef.current, points: new Map(pointers.current) } : null;
  };

  const locate = (event: PointerEvent): Point => {
    const rect = stageRef.current!.getBoundingClientRect();
    const x = event.clientX - rect.left;
    const y = event.clientY - rect.top;
    // The photos turn with CSS, so mirror the finger to keep a drag moving them the same way.
    return upsideDown ? { x: rect.width - x, y: rect.height - y } : { x, y };
  };

  const onPointerDown = (event: PointerEvent) => {
    event.currentTarget.setPointerCapture?.(event.pointerId);
    pointers.current.set(event.pointerId, locate(event));
    restart();
  };

  const onPointerMove = (event: PointerEvent) => {
    const start = gesture.current;
    if (!start || !pointers.current.has(event.pointerId)) return;
    pointers.current.set(event.pointerId, locate(event));
    const ids = [...start.points.keys()];
    if (ids.length >= 2) {
      const [a, b] = ids;
      update(
        pinch(start.zoom, [start.points.get(a)!, start.points.get(b)!], [pointers.current.get(a)!, pointers.current.get(b)!]),
      );
    } else if (start.zoom.k > 1) {
      update(pan(start.zoom, start.points.get(ids[0])!, pointers.current.get(ids[0])!));
    }
  };

  const onPointerEnd = (event: PointerEvent) => {
    pointers.current.delete(event.pointerId);
    if (pointers.current.size === 0) update(settle(zoomRef.current));
    restart();
  };

  return {
    zoom,
    reset: () => update(IDENTITY),
    handlers: { onPointerDown, onPointerMove, onPointerUp: onPointerEnd, onPointerCancel: onPointerEnd },
  };
}
