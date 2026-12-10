import { mkdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { DIAGRAM_SIZE, diagramHtml } from "./diagram.mjs";
const [url, reference, photo, out] = process.argv.slice(2);
rmSync(`${out}/frames`, { recursive: true, force: true });
mkdirSync(`${out}/frames`, { recursive: true });

const page = (await (await fetch(`http://localhost:${process.env.CDP_PORT ?? 9333}/json`)).json()).find((t) => t.type === "page");
const ws = new WebSocket(page.webSocketDebuggerUrl);
let id = 0;
const pending = new Map();
ws.onmessage = (e) => { const m = JSON.parse(e.data); pending.get(m.id)?.(m); };
await new Promise((r) => (ws.onopen = r));
const send = (method, params = {}) => new Promise((r) => { const i = ++id; pending.set(i, r); ws.send(JSON.stringify({ id: i, method, params })); });
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const evaluate = async (expression) => (await send("Runtime.evaluate", { expression, awaitPromise: true, returnByValue: true })).result?.result?.value;

let frame = 0;
const durations = [];
const grab = async () => Buffer.from((await send("Page.captureScreenshot", { format: "png" })).result.data, "base64");
const hold = async (ms) => {
  writeFileSync(`${out}/frames/${String(frame++).padStart(4, "0")}.png`, await grab());
  durations.push(ms);
};
process.on("exit", () => writeFileSync(`${out}/frames/durations.json`, JSON.stringify(durations)));
const still = async (name) => writeFileSync(`${out}/${name}`, await grab());

const dots = (points) => evaluate(`(() => {
  document.querySelectorAll('.demo-dot').forEach((d) => d.remove());
  for (const [x, y] of ${JSON.stringify(points)}) {
    const d = document.createElement('div');
    d.className = 'demo-dot';
    d.style.cssText = 'position:fixed;z-index:99;pointer-events:none;width:44px;height:44px;margin:-22px 0 0 -22px;border-radius:50%;background:rgb(255 255 255 / .45);border:2px solid #fff;box-shadow:0 0 8px rgb(0 0 0 / .6);left:'+x+'px;top:'+y+'px';
    document.body.appendChild(d);
  }
  return 1;
})()`);
const center = (selector) => evaluate(`(() => { const r = document.querySelector(${JSON.stringify(selector)}).getBoundingClientRect(); return [r.x + r.width / 2, r.y + r.height / 2]; })()`);
const tap = async (selector, action) => {
  await dots([await center(selector)]);
  await hold(400);
  await action();
  await dots([]);
};
const rect = (selector) => evaluate(`(() => { const r = document.querySelector(${JSON.stringify(selector)}).getBoundingClientRect(); return [r.x, r.y, r.width, r.height]; })()`);
const click = (selector) => () => evaluate(`document.querySelector(${JSON.stringify(selector)}).click(); 1`);
// React only sees a range change through the native value setter plus an input event.
const setSlider = (value) => evaluate(`(() => {
  const s = document.querySelector('.opacity-slider');
  Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set.call(s, '${value}');
  s.dispatchEvent(new Event('input', { bubbles: true }));
  return 1;
})()`);
// The Add menu buttons keep their file input right after the button.
const setFile = async (tile, file) => {
  const { root } = (await send("DOM.getDocument")).result;
  const { nodeId } = (await send("DOM.querySelector", { nodeId: root.nodeId, selector: `${tile} + input` })).result;
  await send("DOM.setFileInputFiles", { nodeId, files: [file] });
};
// Headless Chrome scales touch input after a mid-gesture screenshot, so each step is its own short pinch.
const pinch = async (cx, cy, from, to) => {
  const points = (d) => [{ x: cx - d, y: cy - d * 0.6, id: 1 }, { x: cx + d, y: cy + d * 0.6, id: 2 }];
  const STEPS = 4;
  for (let i = 0; i < STEPS; i++) {
    const a = 60, b = (60 * Math.pow(to / from, (i + 1) / STEPS)) / Math.pow(to / from, i / STEPS);
    await send("Input.dispatchTouchEvent", { type: "touchStart", touchPoints: points(a) });
    await send("Input.dispatchTouchEvent", { type: "touchMove", touchPoints: points(b) });
    await send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] });
    await dots(points(from + ((to - from) * (i + 1)) / STEPS).map((p) => [p.x, p.y]));
    await hold(150);
  }
  return { end: () => dots([]) };
};

await send("Emulation.setDeviceMetricsOverride", { width: 390, height: 844, deviceScaleFactor: 2, mobile: true });
await send("Emulation.setTouchEmulationEnabled", { enabled: true, maxTouchPoints: 5 });
await send("Page.navigate", { url });
await sleep(1500);
await evaluate("localStorage.clear(); new Promise((r) => { const q = indexedDB.deleteDatabase('brush-and-blink'); q.onsuccess = q.onerror = q.onblocked = () => r(1); })");
await send("Page.reload");
await sleep(2500);

const ADD = '[aria-label="Add photo"]';
const LIBRARY = '[aria-label="Photo library"]';
const CAMERA = '[aria-label="Camera"]';
const SKIP = ".editor-header button:not(.icon):not(.size-chip)";
const TWO = '[aria-label="Show photo 2"]';
const BW = '[aria-label="Black and white"]';
const CROSSHAIRS = '[aria-label="Crosshairs"]';

await hold(700);
await tap('[aria-label="Add photo 1"]', click('[aria-label="Add photo 1"]'));
await sleep(300);
await hold(500);
await tap(ADD, click(ADD));
await sleep(300);
await hold(600);
await tap(LIBRARY, () => setFile(LIBRARY, reference));
await sleep(2500);
await hold(700);
await tap(SKIP, click(SKIP));
await sleep(800);
await hold(800);

await tap(TWO, click(TWO));
await sleep(400);
await hold(700);
await tap('[aria-label="Add photo 2"]', click('[aria-label="Add photo 2"]'));
await sleep(300);
await hold(700);
await tap(ADD, click(ADD));
await sleep(300);
await hold(600);
await tap(CAMERA, () => setFile(CAMERA, photo));
await sleep(3000);
await hold(1200);
await still("crop.png");

await tap(".primary", click(".primary"));
await sleep(2500);
await hold(1000);
await still("compare.png");
const rects = {};
for (const [key, selector] of Object.entries({
  plus: ".compare-toolbar > button:first-child",
  bw: BW,
  crosshairs: CROSSHAIRS,
  crop: '[aria-label="Crop"]',
  save: '[aria-label="Save"]',
  one: '[aria-label="Show photo 1"]',
  two: TWO,
  slider: ".opacity-slider",
  stage: ".stage",
})) rects[key] = await rect(selector);

const blink = async (ms) => { await tap(TWO, click(TWO)); await sleep(300); await hold(ms); };
for (let i = 0; i < 4; i++) await blink(900);

const [sx, sy, sw, sh] = await rect(".opacity-slider");
for (const value of [75, 50, 25, 0, 50, 100]) {
  await setSlider(value);
  await dots([[sx + (sw * value) / 100, sy + sh / 2]]);
  await hold(value % 100 ? 350 : 700);
}
await dots([]);

await tap(BW, click(BW));
await sleep(300);
await hold(800);
for (let i = 0; i < 2; i++) await blink(900);
await tap(BW, click(BW));
await sleep(300);

await tap(CROSSHAIRS, click(CROSSHAIRS));
await hold(700);
for (let i = 0; i < 2; i++) await blink(900);

const zoomIn = await pinch(300, 420, 50, 100);
await zoomIn.end();
await hold(700);
for (let i = 0; i < 4; i++) await blink(900);

const zoomOut = await pinch(300, 420, 100, 40);
await zoomOut.end();
await sleep(300);
await hold(1200);

await send("Emulation.setDeviceMetricsOverride", { ...DIAGRAM_SIZE, deviceScaleFactor: 2, mobile: false });
const { frameTree } = (await send("Page.getFrameTree")).result;
await send("Page.setDocumentContent", { frameId: frameTree.frame.id, html: diagramHtml(readFileSync(`${out}/compare.png`).toString("base64"), rects) });
await sleep(800);
await still("compare-diagram.png");

console.log("frames", frame);
ws.close();
