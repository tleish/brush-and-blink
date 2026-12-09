import { useState } from "react";

export type OutlineColor = "black" | "white";

const OUTLINE_KEY = "brush-and-blink.outlineColor";

export function useOutlineColor(): [OutlineColor, (color: OutlineColor) => void] {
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
