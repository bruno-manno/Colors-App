# Aduro Colors

A React Native / **Expo** app that compares two colors sampled from photos (camera or gallery) or from **instant demos**, with optional matching against a **local named palette**. Everything runs **on the device**—no backend, no localhost, no sign-in.

---

## What the app is for

You pick a color from **image A** and a color from **image B** (by tapping the photo). The app shows how different those colors are using **perceptual (Lab / Delta E)** and **RGB** distance, plus short labels like *Very similar*, *Similar*, or *Different*. You can also compare color A to the **closest colors in a bundled palette** (names + hex), which is useful for “what paint swatch is this closest to?” style checks.

---

## Features and behavior

### Home

Four ways to start:

| Action | What happens |
|--------|----------------|
| **Compare colors** | Resets session, opens the **camera** for photo A, then the usual A → B flow. |
| **Choose from gallery** | Asks for **photo library** permission, lets you pick **photo A**, then after you sample A it opens the picker again for **photo B** (or falls back to **camera** for B if you cancel the second pick). |
| **Try instant demo** | Sets two fixed palette colors (no photos) and opens **Comparison** immediately. |
| **Try sample photos** | Uses **bundled** `assets/demo` images, **auto-samples the center** of each image in turn, then opens **Comparison**. |

### Camera

- Back camera preview, **shutter** to capture.
- **Flash**: Auto / On / Off.
- **Capture sound** toggle.
- Tap the preview for a **one-shot autofocus** hint (visual feedback).
- **Permission**: prompt to allow camera; if the system will not show the dialog again, **Open settings** is offered.
- Failed capture shows an **alert** and inline error text; you can try again.

### Analysis (sample a color)

- Shows the image with **tap to sample** (uses a downscaled bitmap for speed; sampling is averaged over a small region, not a single pixel).
- **Crosshair** and brief **magnifier** on tap.
- **Preparing sampler…** while the image is processed; on failure, **Retry** reloads the sampler.
- **A / B swatches** and a **color info** card (RGB / hex and optional **uniformity** hint for the tapped region).
- After you confirm a sample for A, the app moves to **camera** or **second gallery pick** or **next demo image**, depending on how you started.

### Comparison (results)

- **Headline**: human-readable label, **ΔE (CIE76)**, and an **approximate similarity %** (heuristic—not an industry-standard “percent match”).
- **vs Photo B** / **vs Palette** toggle:
  - **vs Photo B**: compares the two sampled photo colors; can show **small thumbnails** of A and B when URIs exist in session.
  - **vs Palette**: treats A as the query and ranks **named palette** colors; shows the **closest match** with name, and a short list of **top matches** with ΔE and labels.
- **Visual strip**: two large swatches with a divider between them.
- **Per-color details**: HEX, RGB, **Lab** for A and for the reference (B or best palette match).
- **Metrics block**: RGB Euclidean distance and Delta E explained in plain language.
- Screen **scrolls** on smaller phones.
- **Back to Home** clears session and returns to the start.

### Data and architecture

- **Session** (`sessionService`): in-memory images and sampled colors for A/B for the current flow.
- **`ColorSource` abstraction**: `ImageColorSource` (one sampled color), `DatabaseColorSource` (full palette from [`src/data/namedPalette.ts`](src/data/namedPalette.ts)).
- **Comparison logic** lives in [`src/services/colorComparisonService.ts`](src/services/colorComparisonService.ts) (pair compare + palette ranking + shared ΔE → label mapping).
- **Offline**: palette is static TypeScript data; no network calls for core flows.

### Production / Android

- Application id: **`com.aduro.colorsapp`** (see [`app.json`](app.json)).
- **EAS** profiles in [`eas.json`](eas.json): **preview** → APK for sideloading; **production** → AAB-style build for store-style distribution.

---

## Requirements

- **Node.js** (versions supported by [Expo SDK 55](https://docs.expo.dev/))
- **npm**
- For shareable device builds: [Expo](https://expo.dev) account and [EAS CLI](https://docs.expo.dev/build/setup/)

---

## How to run the app locally

```bash
npm install
npx expo start
```

- **Phone**: install **Expo Go**, join the same network as your PC, scan the QR code from the terminal or Dev Tools.
- **Android emulator**: with the dev server running, press **`a`** in the terminal (Android Studio / emulator setup required).

---

## How to test it (step by step)

Do these in order the first time you validate a build; repeat individual sections after changes.

### 1. Smoke test — Home

1. Open the app; you should land on **Home**.
2. Confirm you see **Aduro Colors**, the subtitle, and **four** actions: **Compare colors**, **Choose from gallery**, **Try instant demo**, **Try sample photos**.
3. Confirm the layout scrolls if the screen is short (small device or large font).

**Pass:** All buttons visible and tappable; no blank screen.

---

### 2. Instant demo (no camera, no photos)

1. Tap **Try instant demo**.
2. You should go straight to **Comparison** (no camera or gallery).
3. Check that a **headline** (e.g. *Similar* / *Different*) appears with **ΔE** and a **~N% similar** line.
4. Toggle **vs Palette**. The **Color B** side should show a **named** closest color; scroll to **Closest palette colors** and confirm **names + hex + ΔE**.
5. Toggle back to **vs Photo B**; confirm metrics still make sense for the two demo colors.
6. Tap **Back to Home**.

**Pass:** No crash; both toggles work; list shows palette names.

---

### 3. Sample photos (bundled images, auto-sample)

1. From Home, tap **Try sample photos**.
2. You should briefly see **Analysis** for the first bundled image (“Sampling the center…” / progress text), then automatically the second image, then **Comparison**.
3. On **Comparison**, under **vs Photo B**, confirm **photo thumbnails** appear if both images were stored in session.
4. **Back to Home**.

**Pass:** Fully automatic path to results; thumbnails optional if session retained URIs.

---

### 4. Camera flow (permission + two captures)

1. Tap **Compare colors**.
2. **First launch — deny camera** (if your OS allows simulating deny): you should see an explanation and **Grant permission** (or **Open settings** if permanently denied). Grant when ready.
3. Capture **photo A** (shutter button). You should reach **Analysis** with the captured image.
4. Wait for **Preparing sampler…** to finish, then **tap** a clear area of the image. Confirm **swatch A** updates and the app advances (after a short delay) to **Camera** for **B**.
5. Capture **photo B**, tap to sample on **Analysis** again; confirm **swatch B** updates, then **Comparison** opens.
6. On **Comparison**, verify **vs Photo B**: thumbnails, strip, HEX/RGB/Lab, RGB distance and ΔE.
7. Switch **vs Palette** and confirm named matches for color A.
8. **Back to Home**.

**Pass:** Full A→B camera loop; permissions handled; no uncaught crash on capture error (optional: trigger a failure and confirm alert + retry path).

---

### 5. Gallery flow

1. Tap **Choose from gallery**.
2. If prompted, **allow** photo access. Pick **any image** for A.
3. On **Analysis**, tap to sample; when the **second** picker opens, either pick another image **or** cancel.
4. If you **cancel** the second pick, the app should fall back to **Camera** for photo B—complete that path and sample B.
5. Reach **Comparison** and spot-check metrics.
6. **Back to Home**.

**Pass:** Gallery → sample A → second gallery or camera → sample B → results.

---

### 6. Edge cases (sampler and empty session)

1. **Sampler retry** (hard to force): if an image ever fails to load, **Analysis** should show **Retry**; tap it and confirm the loader runs again.
2. **Empty comparison** (optional): if you could open Comparison without A/B (normally not from Home), you should see a short message and **Back to Home**—not a crash.

**Pass:** Graceful handling; no red screen.

---

### 7. Release build sanity (after `eas build`)

1. Install the **APK** on a physical Android device.
2. Repeat **sections 2–5** on the installed build (cold start, permissions, and offline use).
3. Confirm the app works **without** `expo start` or USB debugging (standalone install).

**Pass:** Same flows as dev client; no dependency on your PC.

---

## Build an Android APK (EAS)

One-time setup:

```bash
npm i -g eas-cli
eas login
cd /path/to/this/project
eas build:configure
```

Installable **APK** (sideloading for testers):

```bash
npm run build:android:apk
```

Equivalent:

```bash
eas build -p android --profile preview
```

Download the artifact from the [Expo dashboard](https://expo.dev). Testers may need to allow **install from unknown sources** for that APK.

**AAB** (Play-style bundle):

```bash
npm run build:android:aab
```

---

## Project layout

| Path | Role |
|------|------|
| `App.tsx` | Root: navigation + status bar |
| `src/navigation/` | Stack: Home → Camera / Analysis → Comparison |
| `src/screens/` | Home, Camera, Analysis, Comparison |
| `src/components/` | Image tap sampler, swatches, magnifier, etc. |
| `src/services/` | Camera, pixel sampling, session, color comparison |
| `src/services/colorSources/` | `ColorSource`, image + palette implementations |
| `src/data/namedPalette.ts` | Named colors (hex) for palette mode |
| `src/utils/` | Color spaces, ΔE, RGB/hex helpers |
| `assets/demo/` | Bundled images for “Try sample photos” |
| `app.json` / `eas.json` | Expo config and EAS build profiles |

---

## Advanced: local native project

Run `npx expo prebuild` and open the generated `android/` project in Android Studio if you need a fully local Gradle workflow. For a reproducible artifact for QA, **EAS Build** is the path documented above.
