import { useEffect, useLayoutEffect, useRef, useState, type RefObject } from "react";
import type { Point, Size, View } from "../geometry/quad";

export function useStageSize(ref: RefObject<HTMLElement | null>): Size {
  const [size, setSize] = useState<Size>({ width: 0, height: 0 });
  useLayoutEffect(() => {
    const measure = () => {
      const rect = ref.current!.getBoundingClientRect();
      setSize({ width: rect.width, height: rect.height });
    };
    measure();
    window.addEventListener("resize", measure);
    return () => window.removeEventListener("resize", measure);
  }, [ref]);
  return size;
}

export function fitView(image: Size, stage: Size): View {
  const scale = Math.min(stage.width / image.width, stage.height / image.height) || 1;
  return {
    scale,
    offsetX: (stage.width - image.width * scale) / 2,
    offsetY: (stage.height - image.height * scale) / 2,
  };
}

export function centeredView(point: Point, scale: number, stage: Size): View {
  return { scale, offsetX: stage.width / 2 - point.x * scale, offsetY: stage.height / 2 - point.y * scale };
}

export function CanvasView({ source, view, stage, opacity }: { source: HTMLCanvasElement; view: View; stage: Size; opacity?: number }) {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const canvas = ref.current!;
    const ratio = window.devicePixelRatio || 1;
    canvas.width = Math.round(stage.width * ratio);
    canvas.height = Math.round(stage.height * ratio);
    const context = canvas.getContext("2d");
    if (!context) return;
    context.setTransform(view.scale * ratio, 0, 0, view.scale * ratio, view.offsetX * ratio, view.offsetY * ratio);
    context.imageSmoothingQuality = "high";
    context.drawImage(source, 0, 0);
  }, [source, view.scale, view.offsetX, view.offsetY, stage.width, stage.height]);
  return <canvas ref={ref} className="canvas-view" style={{ opacity }} />;
}
