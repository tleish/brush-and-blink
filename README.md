# Sightsize

Sightsize is a web app for drawing and painting practice. It works in the browser on phones, tablets, and desktop computers. You pick a reference image (photo 1) and take a photo of your work (photo 2). The app straightens photo 2 to the exact size of photo 1, and one button toggles between the two photos.

All image work happens in the browser. No photo leaves the device.

Open the app: https://tleish.github.io/sightsize/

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

1. Create a GitHub repository named `sightsize`. If you use a different name, change `base` in `vite.config.ts` to match it.
2. Push this project to the `main` branch.
3. In the repository, open Settings > Pages and set Source to "GitHub Actions".

Each push to `main` runs the tests, builds the app, and publishes it to GitHub Pages.

## Install on a phone or tablet

- iPhone or iPad: open the app URL in Safari, tap Share, then tap Add to Home Screen.
- Android: open the app URL in Chrome, open the menu, then tap Add to Home screen (or Install app).

The app then opens full screen and works offline after the first load.

## Use

1. Next to 1, tap the photo library icon and pick photo 1.
2. Next to 2, tap the camera icon and take a photo of your work.
3. Adjust the corners:
   - Tap a corner to select it (blue).
   - Drag anywhere on the screen to move the selected corner.
   - Tap Next (or press Tab) to select the next corner.
   - Tap Zoom for 3x zoom on the selected corner.
4. Tap Done.
5. Tap the round button to toggle between photo 1 and photo 2.
6. Tap the share icon to save photo 2. On a phone or tablet, the share sheet opens. On a desktop computer, the browser downloads a JPEG file.

On a desktop computer, the camera icon opens a file picker, and pinch zoom needs a trackpad or a touch screen.
