# Colors (Aduro) — POC Build Notes

This document explains, in simple terms, **everything that was done to create the current POC**, and **what to do next** to keep building and launch it for testing.

> Project folder (the actual Expo app): `colors-app/`  
> Workspace folder name contains spaces (`Colors App`), so the Expo CLI created the project inside a URL-safe subfolder.

---

## What we built (POC scope)

- **Camera capture**
- **Image preview**
- **Tap to sample a pixel color** (fast approach: downscale then sample)
- **Extract RGB**
- **Convert RGB → HEX**
- **Display swatches**
- **Store two colors (A then B; later taps replace B)**
- **Compare colors** (RGB Euclidean distance **and** perceptual **Delta E 76** in Lab)
- **Tap marker + sampler status** (visual crosshair; loading / error overlay while the downscaled bitmap prepares)

---

## Step-by-step: everything that was done

### Step 1 — Create the architecture folders + core types

Created a clean `src/` structure with separation of concerns:

- `src/components/`: reusable UI pieces
- `src/screens/`: thin screens (navigation + layout)
- `src/services/`: app/business logic (camera capture, sampling)
- `src/utils/`: pure helpers (color conversion, distance, geometry)
- `src/hooks/`: stateful hooks and providers
- `src/types/`: shared TypeScript interfaces

Added the color data model:
- `src/types/color.ts` defines:
  - `Rgb`: `{ r; g; b }`
  - `ColorSample`: `{ r; g; b; hex }`


### Step 2 — Initialize the Expo + TypeScript project and add dependencies

Created an Expo TypeScript app with the “blank-typescript” template in:
- `colors-app/`

Installed dependencies needed for the POC:

- **Camera**: `expo-camera`
- **Downscale image**: `expo-image-manipulator`
- **Filesystem**: `expo-file-system` (installed; not essential yet)
- **Navigation**:
  - `@react-navigation/native`
  - `@react-navigation/native-stack`
  - plus `react-native-screens` and `react-native-safe-area-context`
- **PNG decode (JS-only)**: `upng-js` (used to read pixel bytes from the downscaled PNG)
- **Base64 → bytes (RN-safe)**: `base64-js` (decode manipulator PNG `base64` without relying on `atob`)

Wired app startup + navigation:
- `App.tsx` wraps the navigator with `NavigationContainer`
- `src/navigation/AppNavigator.tsx` defines 3 routes:
  - `Camera`
  - `Analysis`
  - `Comparison`
- `src/navigation/types.ts` defines strong route param types:
  - `Analysis`: `{ uri, width, height }`
  - `Comparison`: `{ a: ColorSample, b: ColorSample }`


### Step 3 — Implement `CameraScreen`

Files:
- `src/screens/CameraScreen.tsx`
- `src/hooks/useCameraPermissions.ts`
- `src/services/cameraService.ts`

What it does:
- Requests camera permissions.
- Shows a live camera preview.
- Captures an image and navigates to `Analysis` with:
  - `uri`, `width`, `height`


### Step 4 — Implement image preview (Analysis base)

Files:
- `src/screens/AnalysisScreen.tsx`
- `src/components/ImagePreview.tsx` (non-tappable preview component; kept reusable)

What it does:
- Displays captured image at full available width while keeping aspect ratio.


### Step 5 — Implement pixel color sampling (tap on image)

Files:
- `src/components/ImageTapSampler.tsx`
- `src/services/pixelSamplingService.ts`
- `src/utils/geometry.ts`
- `src/utils/color.ts`

How it works (fast POC approach):
- When the Analysis screen opens, we create a **downscaled PNG** (default width ~96px).
- We decode that PNG to raw `RGBA` bytes using `upng-js`.
- When you tap the image:
  - We map tap coordinates to a normalized (0..1) point
  - Map that point into the downscaled bitmap
  - Read RGB from the bitmap via **small-area averaging** (default ~5×5 region in bitmap space) so the swatch is less jumpy than a single pixel
- Convert RGB to HEX via `rgbToHex`.

Note:
- This is **approximate** (downscaled), but fast and “good enough” for the POC.

Hardening improvements added after initial POC:
- **Accurate tapping with `resizeMode="contain"`**: we compute the *actual drawn image rect* inside the frame (scale + offsets), ignore taps in the letterbox bars, and map taps relative to the drawn rect. This prevents “drift” near edges.
  - Updated: `src/components/ImageTapSampler.tsx`
- **More reliable base64 decoding (no `atob`)**: `globalThis.atob` is not guaranteed across all RN/Hermes environments. We switched to `base64-js` (`toByteArray`) to decode the downscaled PNG bytes before passing to `upng-js`.
  - Added dependency: `base64-js`
  - Updated: `src/services/pixelSamplingService.ts`

Further sampling UX (later commit):
- **Tap marker**: after a valid tap, a crosshair is drawn at the mapped position (aligned to the sampled bitmap cell).
- **Sampler status overlay**: while the bitmap is building, a pill shows “Preparing sampler…”; on failure, “Sampling unavailable” (load is cancel-safe if `uri` or downscale width changes).
- **Layout from screen width**: the sampler uses `useWindowDimensions`, horizontal padding 16px, and derives frame height from the image aspect ratio so the press target matches the visible preview.
  - Updated: `src/components/ImageTapSampler.tsx`
- **Area mean in `sampleBitmapPixel`**: averages RGB over a clamped rectangle around the tap coordinates (see `areaSize` in `src/services/pixelSamplingService.ts`).

Code comments (readability):
- Short inline comments were added across the navigator, hooks, and services (`AppNavigator`, `useSelectedColors`, `cameraService`, `pixelSamplingService`, etc.) to explain intent without changing behavior.


### Step 6 — Display + store two colors

Files:
- `src/components/ColorSwatch.tsx`
- `src/hooks/useSelectedColors.tsx`
- `src/screens/AnalysisScreen.tsx` (wiring)

What it does:
- Stores colors in two slots:
  - First sample fills **A**
  - Second sample fills **B**
  - Subsequent samples replace **B**
- Shows A/B swatches and enables “Compare” once both exist.


### Step 7 — Compare colors

Files:
- `src/screens/ComparisonScreen.tsx`
- `src/utils/colorDistance.ts` (RGB Euclidean)
- `src/utils/colorSpaces.ts` (sRGB → linear RGB → XYZ → Lab, D65 reference white)
- `src/utils/deltaE.ts` (CIE76 / Delta E in Lab)

What it does:
- Shows both colors and two metrics:
  - **RGB distance**: Euclidean in RGB — \( \sqrt{(dr^2 + dg^2 + db^2)} \)
  - **DeltaE76**: perceptual distance in **Lab** space (same idea as “Delta E” in many design tools; lower = more similar)
- **Back to Camera** uses `navigation.popToTop()` so you return to the stack root after comparing.

---

## How to run the app (local development)

From the project folder:

```bash
cd "c:\Projects\Colors App\colors-app"
npm install
npx expo start
```

Then:
- **Android**: open the **Expo Go** app on your phone and scan the QR code (same Wi‑Fi), or run an emulator and press `a`.
- **iOS**: Expo Go on device (macOS required for simulator builds).

---

## Manual test checklist (POC)

- **Camera permission**: prompt appears, “Grant permission” works.
- **Capture**: capture button takes a photo.
- **Preview**: analysis screen shows the captured image.
- **Sampling**: tapping image updates the current swatch + RGB/HEX readout.
- **Sampling edges**: tapping near the image edges still samples correctly (taps on black/empty bars should do nothing).
- **Area sampling**: repeated taps on noisy areas feel stable (averaged region, not a single speck).
- **Marker**: after a valid tap, crosshair appears on the sampled spot.
- **Sampler status**: brief “Preparing sampler…” then clears; if bitmap prep fails, “Sampling unavailable” shows.
- **Store 2 colors**: A then B fill as expected; later taps replace B.
- **Compare**: “Compare” only enabled when both colors exist; screen shows **RGB distance** and **DeltaE76**; “Back to Camera” returns to the camera screen.

---

## What to do next (from here on)

### 1) Tune sampling (optional)

Letterboxing-aware mapping and downscaled bitmap sampling are already in place. Next refinements could be:

- Adjust **`areaSize`** in `sampleBitmapPixel` (trade smoothness vs. spatial precision).
- Raise **`targetDownscaleWidth`** on `ImageTapSampler` for sharper sampling at the cost of decode time and memory.


### 2) Add “Save samples” (POC-friendly)

Your product roadmap includes “Save color samples”. For a POC you can add:

- A simple list screen or modal that stores an array of `ColorSample`s in memory.
- Then upgrade to persistence using `AsyncStorage`:
  - package: `@react-native-async-storage/async-storage`
  - service layer: `src/services/savedSamplesService.ts`


### 3) Richer perceptual metrics (optional)

**Delta E 76 (Lab)** is already shown next to RGB distance. If you need stricter color-industry behavior:

- Add **CIEDE2000** (or newer) in `src/utils/` and surface it on `ComparisonScreen` alongside or instead of CIE76.


---

## Launch for testing (shareable builds)

### Option A — Fastest: Expo Go (no build)
- Run `npx expo start`
- Share the QR code with testers on the same network.
- Best for internal quick feedback.

### Option B — Internal testing build (recommended for real testers)
Use **EAS Build** so testers can install without being on your network.

1) Install EAS CLI

```bash
npm i -g eas-cli
```

2) Login and configure

```bash
cd "c:\Projects\Colors App\colors-app"
eas login
eas build:configure
```

3) Create a development build (Android)

```bash
eas build --profile development --platform android
```

4) Distribute
- EAS gives you an install link or artifact to share with testers.

Notes:
- iOS distribution typically requires Apple Developer Program + proper provisioning.
- Android internal testing is usually simpler to start with.

---

## Where the important code lives

- **Navigation**: `src/navigation/`
- **Camera**: `src/screens/CameraScreen.tsx`, `src/services/cameraService.ts`
- **Sampling**: `src/components/ImageTapSampler.tsx`, `src/services/pixelSamplingService.ts`
- **Color conversion**: `src/utils/color.ts`
- **Color storage (2 slots)**: `src/hooks/useSelectedColors.tsx`
- **Comparison**: `src/screens/ComparisonScreen.tsx`, `src/utils/colorDistance.ts`, `src/utils/colorSpaces.ts`, `src/utils/deltaE.ts`

