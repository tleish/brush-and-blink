# Demo GIF

These scripts make the README images in `docs/images/`: `demo.gif`, `crop.png`, `compare.png`, and `compare-diagram.png`.

## Requirements

- macOS with Google Chrome. To use another Chrome binary, set the `CHROME` environment variable to its path.
- ImageMagick 7 (`magick`), ffmpeg, and gifsicle. Install them with `brew install imagemagick ffmpeg gifsicle`.
- Node 22 and the project dependencies (`npm install`).
- Internet access for the first step, which downloads the reference image.

## Make the images

From the project root, run:

```sh
scripts/demo/run.sh
```

The script does these steps:

1. `make-photos.sh` downloads "Girl with a Pearl Earring" by Johannes Vermeer (public domain) from Wikimedia Commons as photo 1. Then it makes photo 2: `charcoal-sketch.jpg`, photographed at an angle on a table. The sketch has a shorter turban tail than the painting. The tail is the drawing mistake, and it moves each time the demo toggles.
2. It builds the app and starts `vite preview` on port 4174 and headless Chrome on port 9334.
3. `record.mjs` drives the app at iPhone size (390 x 844) through the Chrome DevTools Protocol. It saves one screenshot for each distinct screen, plus how long that screen stays visible. A white dot shows each tap, pinch, and slider position. At the end, it renders `diagram.mjs` on a white page and saves the compare screen with a labeled line to each control.
4. `build-gif.py` joins the screenshots into a GIF with ffmpeg (280 px wide, 64 colors) and compresses it with gifsicle.
5. The script writes the GIF, the two screenshots, and the diagram to `docs/images/` and stops the server and Chrome.

The work files go to `tmp/demo/`, which git ignores. The GIF is about 700 KB.

## Change the demo

- To change the steps or the timing, edit the end of `record.mjs`. Each `hold(ms)` saves one frame that stays visible for `ms` milliseconds. `tap(selector, action)` shows a dot on the element, then runs the action.
- If the UI changes, update the selectors in `record.mjs` (for example `[aria-label="Add photo 1"]`, `[aria-label="Show photo 2"]`, and the Add menu). `setFile(button, file)` sets the file input that follows a button in the Add menu. `setSlider(value)` moves the slider.
- To change a diagram label or its position, edit `LABELS` in `diagram.mjs`. The `key` values match the controls that `record.mjs` measures after the crop.
- If the layout changes, check the pinch center in `record.mjs` (`pinch(300, 420, ...)`). It must be on the turban tail.
- To make the GIF smaller, lower the width or `max_colors` in `build-gif.py`, or raise `--lossy`. Also, each blink adds about 40 to 60 KB.

## Known issues

If another `vite preview` for this project is running, Vite does not start a second one, and `run.sh` stops with the Vite error. Stop the other preview server first.

Headless Chrome scales touch coordinates after a screenshot that it takes during a touch gesture. For this reason, `record.mjs` makes each zoom step a separate short pinch. Do not take a screenshot between `touchStart` and `touchEnd`.
