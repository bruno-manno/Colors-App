# Aduro Colors

Mobile app to **compare two colors** from camera photos or your gallery, with optional comparison against a **built-in named palette** (no server or localhost). Includes **instant demo** modes so reviewers can see results without capturing images.

## What it does

- Capture **photo A** and **photo B**, tap each image to sample a color, then view **Delta E (CIE76)**, RGB distance, and plain-language similarity.
- Or pick images from the **gallery** (then a second picker for photo B, or fall back to the camera).
- **Try instant demo** loads two palette colors and jumps straight to the result screen.
- **Try sample photos** uses bundled images and auto-samples the center of each.
- Toggle **vs Photo B** or **vs Palette** on the result screen to compare A against B or the closest named colors.

## Requirements

- Node.js (see [Expo SDK 55](https://docs.expo.dev/) docs for supported versions)
- npm
- For device builds: [Expo](https://expo.dev) account and [EAS CLI](https://docs.expo.dev/build/setup/)

## Run locally

```bash
npm install
npx expo start
```

Then open in **Expo Go** (scan QR) or press `a` for an Android emulator.

## Manual test checklist

1. **Home** — All four entry points appear: Compare colors, Gallery, Instant demo, Sample photos.
2. **Instant demo** — Opens comparison with no camera; labels and metrics render.
3. **Sample photos** — Auto-advances through two bundled images and opens comparison.
4. **Camera flow** — Deny permission: in-app copy and (when blocked) **Open settings**; grant → capture → tap sample ×2 → comparison.
5. **Gallery flow** — Pick image A → after sample, second picker or camera for B → comparison.
6. **Comparison** — Toggle **vs Palette**; named colors and ΔE show; scroll works on small screens.
7. **Sampler error** — If an image fails to decode, **Retry** appears on the analysis screen.

## Build an Android APK (EAS)

One-time setup:

```bash
npm i -g eas-cli
eas login
cd /path/to/this/project
eas build:configure
```

Create an installable **APK** (good for sideloading to testers):

```bash
npm run build:android:apk
```

Or directly:

```bash
eas build -p android --profile preview
```

When the build finishes, download the **APK** from the Expo dashboard and install it on a device. Testers may need to allow installing apps from unknown sources.

**AAB** (Play Store style):

```bash
npm run build:android:aab
```

## Project layout

- `src/screens/` — UI flow (home, camera, analysis, comparison)
- `src/services/colorSources/` — `ColorSource` implementations (image, palette)
- `src/data/namedPalette.ts` — Local color names + hex values
- `app.json` / `eas.json` — App id `com.aduro.colorsapp`, EAS profiles

## Advanced: local Gradle build

You can run `npx expo prebuild` and open the `android/` project in Android Studio. EAS is the path documented above for a reproducible CI-style artifact.
