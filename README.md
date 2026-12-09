# Brush & Blink

Brush & Blink is a web app for drawing and painting practice. It works in the browser on phones, tablets, and desktop computers. You pick a reference image (photo 1) and take a photo of your work (photo 2). The app straightens photo 2 to the exact size of photo 1, and one button toggles between the two photos.

All image work happens in the browser. No photo leaves the device.

Open the app: https://tleish.github.io/brush-and-blink/

## Demo

This animation shows one full session, from photo 1 to the toggle. If the animation does not play, click it.

<p><img src="docs/images/demo.gif" alt="Demo animation" width="280"></p>

The demo uses "Girl with a Pearl Earring" by Johannes Vermeer (public domain).

## Screenshots

<p>
  <img src="docs/images/crop.png" alt="Crop screen" width="250">
  <img src="docs/images/compare.png" alt="Compare screen" width="250">
</p>

## Run locally

```sh
npm install
npm run dev
```

Vite prints a local URL and a network URL. To test on a phone or tablet, open the network URL in its browser while the device and the computer are on the same Wi-Fi.

## Test

```sh
npm test
```

## Deploy to GitHub Pages

1. Create a GitHub repository named `brush-and-blink`. If you use a different name, change `base` in `vite.config.ts` to match it.
2. Push this project to the `main` branch.
3. In the repository, open Settings > Pages and set Source to "GitHub Actions".

Each push to `main` runs the tests, builds the app, and publishes it to GitHub Pages.

## Install on a phone or tablet

- iPhone or iPad: open the app URL in Safari, tap Share, then tap Add to Home Screen.
- Android: open the app URL in Chrome, open the menu, then tap Add to Home screen (or Install app).

The app then opens full screen and works offline after the first load.

## Use

Use a canvas or paper with the same width-to-height ratio as your reference image (for example, 8 x 10 in for a 4:5 image). The app stretches photo 2 to the size of photo 1, so a different ratio distorts your work.

1. Next to 1, tap the gallery icon. Tap the photo library tile and pick photo 1.
2. Next to 2, tap the gallery icon. Tap the camera tile and take a photo of your work.
3. After each new photo, the crop screen opens and finds the corners of the canvas. Adjust them:
   - Tap a corner to select it (blue).
   - Drag anywhere on the screen to move the selected corner.
   - Tap the arrow (or press Tab) to select the next corner.
   - Tap the magnifier for 3x zoom on the selected corner.
   - Tap the size chip (Auto) and pick your canvas or paper size, for example 9 × 12. The app uses the size for the shape of the cropped photo and remembers it for the next photo.
4. Tap Done. To use the full photo without a crop, tap Skip.
5. Tap the round button to toggle between photo 1 and photo 2.
6. Pinch to zoom in on an area. When you toggle, both photos stay zoomed to the same area. If you zoom out past the full view, the photo goes back to the full view when you release.
7. To change the crop of the photo that shows, tap the crop icon.
8. Tap the share icon to save the photo that shows. On a phone or tablet, the share sheet opens. On a desktop computer, the browser downloads a JPEG file.

### Gallery

The gallery keeps every photo that you add, oldest first. A badge shows which photos are in slot 1 and slot 2.

- To put a photo in a slot, open the gallery from that slot and tap the photo.
- To export or delete photos, tap Select, tap the photos, then tap Export or Delete.
- To delete all photos, tap Delete all.

The gallery stays in the browser on this device. To keep it, add the app to your home screen, because Safari can delete website data after 7 days without use. Export the photos that you want to keep.

On a desktop computer, the camera icon opens a file picker, and pinch zoom needs a trackpad or a touch screen.
