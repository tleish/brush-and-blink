const PHONE = { x: 450, y: 70, width: 390, height: 844 };
const WIDTH = 1290;
const HEIGHT = PHONE.y + PHONE.height + 120;
const GAP = 70;
const LABEL_WIDTH = 360;
const ACCENT = "#0a84ff";

// side: where the label goes. dy: label offset from the phone top (left/right) or from the phone bottom (below).
const LABELS = [
  { key: "plus", text: "Add or pick the photo that shows", side: "left", dy: 30 },
  { key: "stage", text: "Pinch to zoom both photos together", side: "left", dy: 430, dot: true },
  { key: "one", text: "Show the reference (tap again to blink)", side: "left", dy: 810 },
  { key: "save", text: "Save or share the photo", side: "right", dy: 30 },
  { key: "crop", text: "Fix the crop", side: "right", dy: 90 },
  { key: "crosshairs", text: "Check placement with crosshairs", side: "right", dy: 150 },
  { key: "bw", text: "Check values using Black & White", side: "right", dy: 210 },
  { key: "two", text: "Show your work (tap again to blink)", side: "right", dy: 810 },
  { key: "slider", text: "Blend your work over the reference", side: "below", dy: 62, dot: true },
];

export const DIAGRAM_SIZE = { width: WIDTH, height: HEIGHT };

export function diagramHtml(screenshot, rects) {
  const marks = LABELS.map((label) => mark(label, rects[label.key]));
  return `<!doctype html>
<html><head><meta charset="utf-8"><style>
  body { margin: 0; width: ${WIDTH}px; height: ${HEIGHT}px; background: #fff; font: 20px/1.3 -apple-system, system-ui, sans-serif; color: #1c1c1e; position: relative; overflow: hidden; }
  .phone { position: absolute; left: ${PHONE.x}px; top: ${PHONE.y}px; width: ${PHONE.width}px; height: ${PHONE.height}px; border-radius: 40px;
    box-shadow: 0 0 0 12px #1c1c1e, 0 24px 60px rgb(0 0 0 / 0.25); }
  svg { position: absolute; inset: 0; }
  .label { position: absolute; width: ${LABEL_WIDTH}px; transform: translateY(-50%); }
  .left { text-align: right; }
  .below { text-align: center; transform: translate(-50%, 0); }
</style></head><body>
  <img class="phone" src="data:image/png;base64,${screenshot}" alt="">
  <svg width="${WIDTH}" height="${HEIGHT}">${marks.map((m) => m.svg).join("")}</svg>
  ${marks.map((m) => m.html).join("\n  ")}
</body></html>`;
}

function mark({ text, side, dy, dot }, [x, y, width, height]) {
  const target = { x: PHONE.x + x + width / 2, y: PHONE.y + y + height / 2 };
  const radius = dot ? 7 : Math.max(width, height) / 2 + 3;
  const anchor =
    side === "left"
      ? { x: PHONE.x - GAP + 10, y: PHONE.y + dy }
      : side === "right"
        ? { x: PHONE.x + PHONE.width + GAP - 10, y: PHONE.y + dy }
        : { x: target.x, y: PHONE.y + PHONE.height + dy - 12 };
  const length = Math.hypot(anchor.x - target.x, anchor.y - target.y);
  const start = { x: target.x + ((anchor.x - target.x) / length) * radius, y: target.y + ((anchor.y - target.y) / length) * radius };
  const ring = dot
    ? `<circle cx="${target.x}" cy="${target.y}" r="${radius}" fill="${ACCENT}" stroke="#fff" stroke-width="2.5"/>`
    : `<circle cx="${target.x}" cy="${target.y}" r="${radius}" fill="none" stroke="${ACCENT}" stroke-width="3"/>`;
  const svg = `<line x1="${start.x}" y1="${start.y}" x2="${anchor.x}" y2="${anchor.y}" stroke="${ACCENT}" stroke-width="2.5"/>
    <circle cx="${anchor.x}" cy="${anchor.y}" r="4" fill="${ACCENT}"/>${ring}`;
  const position =
    side === "left"
      ? `left: ${PHONE.x - GAP - LABEL_WIDTH}px; top: ${anchor.y}px`
      : side === "right"
        ? `left: ${PHONE.x + PHONE.width + GAP}px; top: ${anchor.y}px`
        : `left: ${anchor.x}px; top: ${anchor.y + 10}px`;
  return { svg, html: `<div class="label ${side}" style="${position}">${text}</div>` };
}
