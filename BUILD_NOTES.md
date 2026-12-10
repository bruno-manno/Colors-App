# Colors (Aduro) — build notes

This document describes the **current** POC layout (screens, navigation, data) and how it evolved from an earlier camera-only stack. Use it alongside [`README.md`](README.md).

---

## Current navigation

[`App.tsx`](App.tsx) wraps the app with `SafeAreaProvider`, `NavigationContainer`, and [`AppNavigator`](src/navigation/AppNavigator.tsx).

**Stack routes** ([`src/navigation/types.ts`](src/navigation/types.ts)):

| Route | Screen | Params |
|-------|--------|--------|
| `Home` | [`HomeScreen`](src/screens/HomeScreen.tsx) | — |
| `ColorList` | [`ColorListScreen`](src/screens/ColorListScreen.tsx) | — |
| `Camera` | [`CameraScreen`](src/screens/CameraScreen.tsx) | `intent?: 'compare' \| 'save'` |
| `ColorPicker` | [`ColorPickerScreen`](src/screens/ColorPickerScreen.tsx) | `uri`, `width`, `height` |
| `DominantColor` | [`DominantColorScreen`](src/screens/DominantColorScreen.tsx) | `uri`, `width`, `height` |
| `Result` | [`ResultScreen`](src/screens/ResultScreen.tsx) | `selectedColor` |
| `SavePhotoCapture` | [`SavePhotoCaptureScreen`](src/screens/SavePhotoCaptureScreen.tsx) | `uri`, `sampledHex?` |

**Typical flows**

- **Compare**: Home → Camera (`compare`) or gallery → `ColorPicker` (sample A, then B) → `Result`.
- **Save capture**: Color list or intent `save` → Camera → `DominantColor` → optional server color POST from result path → `SavePhotoCapture` for API log.

---

## Data: local vs server

| Data | Where |
|------|--------|
| Named palette + static DB colors | [`src/data/namedPalette.ts`](src/data/namedPalette.ts), [`src/data/databaseColors.ts`](src/data/databaseColors.ts) |
| User’s “saved colors” list | Device file via [`src/services/savedColorsService.ts`](src/services/savedColorsService.ts) (`saved-colors.json`) |
| Colors table / photo captures | Optional MySQL via [`server/src/index.ts`](server/src/index.ts) |

The app can use **palette matching fully offline**. MySQL is for **shared / logged** color rows and **photo capture** blobs when the API is enabled.

---

## Important components (in use)

| Component | Used by |
|-----------|---------|
| [`Magnifier`](src/components/Magnifier.tsx) | [`ColorPickerScreen`](src/screens/ColorPickerScreen.tsx) |
| [`FocusIndicator`](src/components/FocusIndicator.tsx) | [`CameraScreen`](src/screens/CameraScreen.tsx) |

Sampling pipeline: [`pixelSamplingService.ts`](src/services/pixelSamplingService.ts), `upng-js`, `base64-js` (see README and service comments).

---

## Dependencies (high level)

- **Expo**: camera, image manipulator, image picker, file system, status bar, localization
- **Navigation**: `@react-navigation/native`, native stack, `react-native-screens`, `react-native-safe-area-context`
- **i18n**: `i18next`, `react-i18next` — UI strings keyed in [`src/i18n/locales/en.ts`](src/i18n/locales/en.ts)
- **Color**: Lab / ΔE helpers under [`src/utils/`](src/utils/)

---

## How to run (local)

```bash
npm install
npx expo start
```

API (optional):

```bash
cd server
npm install
npm run dev
```

---

## Manual test checklist (current)

- **Home**: three actions visible; scroll on small screens.
- **Saved colors**: list loads; delete works; capture from footer navigates to camera.
- **Camera**: permission path; shutter; compare vs save intent where applicable.
- **Color picker**: “Preparing image…” then tap sampling; retry on failure path.
- **Result**: palette comparison; any server save errors show alerts if API configured.
- **Save photo capture**: validation; network error message if API down.

---

## Historical note (superseded filenames)

Early POC docs referred to **Analysis** / **Comparison** screens and `ImageTapSampler` / `ImagePreview` as separate files. The current app uses **`ColorPickerScreen`** (loupe + magnifier) and **`ResultScreen`** instead. Older step-by-step filenames in git history may not exist in the tree anymore.

---

## What to do next (product / engineering)

- Tighten sampling parameters (`pixelSamplingService`, downscale width) for speed vs accuracy.
- Optional: CIEDE2000 alongside CIE76 in [`src/utils/deltaE.ts`](src/utils/deltaE.ts).
- Optional: unify “saved colors” between local JSON and MySQL if you need a single source of truth.

---

## Shareable builds (EAS)

See [`README.md`](README.md) for EAS Build commands and Android artifacts.
