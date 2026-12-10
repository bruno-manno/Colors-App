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
| **Home** | Entry: saved colors, camera, gallery. |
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
| `EXPO_PUBLIC_API_KEY` | Optional. Only if the server has `API_KEY` set (sent as `Authorization: Bearer …`). Anything `EXPO_PUBLIC_*` is embedded in the app bundle, so this is **not a secret**: per-device tokens are what protect user data. |
| `EXPO_PUBLIC_PRIVACY_POLICY_URL` | Optional. When set, the Log photo screen links to it. Required by the app stores before launch. |

See [`src/config/env.ts`](src/config/env.ts).

### Server

In [`server/`](server/), run `npm install`, copy [`server/.env.example`](server/.env.example) to `server/.env` and set **`MYSQL_URL`** (recommended, e.g. `mysql://user:pass@host:3306/dbname`) or discrete `MYSQL_HOST` / `MYSQL_PORT` / `MYSQL_USER` / `MYSQL_PASSWORD` / `MYSQL_DATABASE`, plus optional `API_KEY`, `CORS_ORIGIN`, and `TRUST_PROXY`. Host, port, user, password, and database used by the pool are always taken from the parsed `MYSQL_URL` when it is set (see [`server/src/mysqlConnection.ts`](server/src/mysqlConnection.ts)).

When `API_KEY` is set, all routes except `GET /health` require `Authorization: Bearer <key>` or `X-API-Key: <key>`.

#### Per-device ownership

Each install creates a random 256-bit token on first API call ([`src/services/deviceToken.ts`](src/services/deviceToken.ts)) and sends it as `X-Device-Token`. The server stores only its SHA-256 (`owner_hash`) and scopes every route to it:

| Route | Behavior |
|-------|----------|
| `GET /colors` | Only this device's colors. |
| `POST /colors` | Saves for this device; hex is unique per device. |
| `DELETE /colors/:id` | Only if owned by this device (else 404). |
| `POST /photo-captures` | Stores the capture for this device. |
| `DELETE /photo-captures/:id` | Only if owned by this device (else 404). The app calls it when you delete a logged photo. |

On startup the server migrates older schemas in place (adds `owner_hash`, swaps the global hex unique key for `(owner_hash, hex)`). Rows created before the migration have no owner and are no longer visible to any device. Reinstalling the app creates a new identity.

---

## HTTPS, HTTP, and Android

- **Production**: point `EXPO_PUBLIC_API_URL` at **HTTPS**. Prefer TLS on the server or behind a reverse proxy.
- **Local / LAN over HTTP**: Expo Go and development (debug) builds allow plain `http://` (e.g. `http://192.168.x.x:3000`). Release builds (`preview`, `production`) block cleartext HTTP, so their `EXPO_PUBLIC_API_URL` must be `https://…`.

Copy [`.env.example`](.env.example) to `.env` for `EXPO_PUBLIC_*` variables (see [API and environment](#api-and-environment)).

---

## How to run the API locally

```bash
cd server
npm install
# copy .env.example to .env and set MYSQL_URL; tables are created/migrated on startup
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

## Localization (i18n)

- **Catalog**: default strings are in [`src/i18n/locales/en.ts`](src/i18n/locales/en.ts) (nested keys, e.g. `home.title`).
- **Bootstrap**: [`src/i18n/index.ts`](src/i18n/index.ts) registers `i18next` + `react-i18next` and is imported from the root [`index.ts`](index.ts) before the app mounts.
- **Bundles**: [`src/i18n/resources.ts`](src/i18n/resources.ts) maps locale codes to the `translation` namespace; add another language by exporting e.g. `fr` from `locales/fr.ts` and adding `fr: { translation: fr }` to `resources`.
- **UI**: screens use `useTranslation()` from `react-i18next`. API client fallbacks and the default saved-color name use the shared `i18n` instance.
- **Types**: [`src/i18n/i18next.d.ts`](src/i18n/i18next.d.ts) augments `i18next` so `t('…')` keys are checked against the English catalog.
- **ΔE labels**: the comparison service emits semantic keys (`veryClose`, …); copy is resolved via [`src/i18n/deltaELabel.ts`](src/i18n/deltaELabel.ts).

Only **English** is bundled today; the device language is read with `expo-localization`, but unsupported codes fall back to `en` until you add more entries to `resources`.

---

## Project layout

| Path | Role |
|------|------|
| [`App.tsx`](App.tsx) | Root: safe area, navigation, status bar |
| [`src/navigation/`](src/navigation/) | Stack navigator and param types |
| [`src/screens/`](src/screens/) | Home, list, camera, picker, dominant color, result, save capture |
| [`src/i18n/`](src/i18n/) | Locale catalogs, i18n init, typed `t()` |
| [`src/components/`](src/components/) | Magnifier, focus indicator, etc. |
| [`src/services/`](src/services/) | Session, sampling, comparison, saved colors, API clients |
| [`server/src/index.ts`](server/src/index.ts) | Express API |
| [`app.json`](app.json) / [`eas.json`](eas.json) | Expo and EAS config |

---

## Further documentation

- **[`BUILD_NOTES.md`](BUILD_NOTES.md)** — POC history, stack overview, and manual test ideas aligned with the current codebase.
