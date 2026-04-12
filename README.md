# Aduro Colors

A React Native / **Expo** app for sampling colors from photos (camera or gallery), comparing them to a **bundled named palette**, and optionally syncing with a small **Node/MySQL API** (save colors and log photo captures).

Core color math and palette matching run **on the device**. Network calls are **optional**: palette data is local; the API is only used when you save a dominant color to the server or log a photo capture.

---

## What the app does

- **Pick a color** from an image using a loupe (downscaled bitmap sampling for speed).
- **Compare** the sampled color to named reference colors (ΔE in Lab, RGB distance, human-readable labels).
- **Saved colors**: an on-device list stored in JSON ([`src/services/savedColorsService.ts`](src/services/savedColorsService.ts)), separate from the MySQL `colors` table.
- **Optional API**: when configured, the app can **POST** a color to [`POST /colors`](server/src/index.ts) and **POST** a photo capture to [`POST /photo-captures`](server/src/index.ts). See [API and environment](#api-and-environment).

---

## Navigation (current app)

Stack routes are defined in [`src/navigation/AppNavigator.tsx`](src/navigation/AppNavigator.tsx) and [`src/navigation/types.ts`](src/navigation/types.ts):

| Route | Purpose |
|-------|---------|
| **Home** | Entry: saved colors, camera, gallery, demo image. |
| **ColorList** | Local saved colors list and delete. |
| **Camera** | Capture with intent `compare` or `save`. |
| **ColorPicker** | Loupe sampling on a still image (compare flow: sample A, then B). |
| **DominantColor** | Dominant color from capture (save flow). |
| **Result** | Comparison vs palette (and optional save-to-server). |
| **SavePhotoCapture** | Metadata + upload logged capture to the API. |

---

## Home actions

| Action | What happens |
|--------|----------------|
| **My saved colors** | Opens the local list; from there you can start a capture to add a color. |
| **Take a photo** | Camera compare flow: sample colors from one or two captures, then results. |
| **Choose from gallery** | Picks one image, then loupe sampling on [`ColorPickerScreen`](src/screens/ColorPickerScreen.tsx). |
| **Try demo photo** | Uses a bundled asset; same sampling flow without camera. |

---

## Data and architecture

- **Session**: [`src/services/sessionService.ts`](src/services/sessionService.ts) holds in-memory URIs and samples for the current compare flow.
- **Palette**: [`src/data/namedPalette.ts`](src/data/namedPalette.ts) and [`src/data/databaseColors.ts`](src/data/databaseColors.ts); matching logic in [`src/services/colorComparisonService.ts`](src/services/colorComparisonService.ts).
- **Sampling**: [`src/services/pixelSamplingService.ts`](src/services/pixelSamplingService.ts), [`src/screens/ColorPickerScreen.tsx`](src/screens/ColorPickerScreen.tsx) (with [`Magnifier`](src/components/Magnifier.tsx)).

---

## Requirements

- **Node.js** (versions supported by [Expo SDK 55](https://docs.expo.dev/))
- **npm**
- Optional API: Node + MySQL (see [`server/`](server/))
- For shareable device builds: [Expo](https://expo.dev) account and [EAS CLI](https://docs.expo.dev/build/setup/)

---

## How to run the app locally

```bash
npm install
npx expo start
```

- **Phone**: Expo Go on the same network as your PC, scan the QR code.
- **Android emulator**: press `a` in the terminal.

---

## API and environment

### Client (`EXPO_PUBLIC_*`)

Set in a root `.env` (Expo loads `EXPO_PUBLIC_*` at bundle time):

| Variable | Purpose |
|----------|---------|
| `EXPO_PUBLIC_API_URL` | Base URL of the API, no trailing slash (default `http://127.0.0.1:3000`). On a physical device, use your machine’s LAN IP, e.g. `http://192.168.1.10:3000`. |
| `EXPO_PUBLIC_API_KEY` | When the server has `API_KEY` set, send the same value (sent as `Authorization: Bearer …` from the app). |

See [`src/config/env.ts`](src/config/env.ts).

### Server

In [`server/`](server/), run `npm install`, copy [`server/.env.example`](server/.env.example) to `server/.env` and set `MYSQL_*`, optional `API_KEY`, `CORS_ORIGIN`, and `TRUST_PROXY`.

When `API_KEY` is set, all routes except `GET /health` require `Authorization: Bearer <key>` or `X-API-Key: <key>`.

---

## HTTPS, HTTP, and Android

- **Production**: point `EXPO_PUBLIC_API_URL` at **HTTPS**. Prefer TLS on the server or behind a reverse proxy.
- **Local / LAN over HTTP**: Android blocks cleartext HTTP by default on many builds. This project sets `"usesCleartextTraffic": true` under `expo.android` in [`app.json`](app.json) so **development-style HTTP** (e.g. `http://192.168.x.x:3000`) works against a LAN API. For a store build that only talks to **HTTPS**, remove that flag or set it to `false` and keep `EXPO_PUBLIC_API_URL` on `https://…`.

Copy [`.env.example`](.env.example) to `.env` for `EXPO_PUBLIC_*` variables (see [API and environment](#api-and-environment)).

---

## How to run the API locally

```bash
cd server
npm install
# configure .env from .env.example, apply sql/*.sql to MySQL
npm run dev
```

---

## Build an Android APK (EAS)

```bash
npm i -g eas-cli
eas login
eas build:configure
npm run build:android:apk
```

See [`eas.json`](eas.json) for **preview** (APK) and **production** (AAB). Application id: **`com.aduro.colorsapp`** ([`app.json`](app.json)).

---

## Project layout

| Path | Role |
|------|------|
| [`App.tsx`](App.tsx) | Root: safe area, navigation, status bar |
| [`src/navigation/`](src/navigation/) | Stack navigator and param types |
| [`src/screens/`](src/screens/) | Home, list, camera, picker, dominant color, result, save capture |
| [`src/components/`](src/components/) | Magnifier, focus indicator, etc. |
| [`src/services/`](src/services/) | Session, sampling, comparison, saved colors, API clients |
| [`server/src/index.ts`](server/src/index.ts) | Express API |
| [`app.json`](app.json) / [`eas.json`](eas.json) | Expo and EAS config |

---

## Further documentation

- **[`BUILD_NOTES.md`](BUILD_NOTES.md)** — POC history, stack overview, and manual test ideas aligned with the current codebase.
