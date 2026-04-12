# SaveUp Colors — Updated Delivery Plan (v1)

This updated plan reflects the intended product flow and raises the quality bar for region-based sampling and color comparison.

## 0) Implementation status (updated April 12, 2026)

### ✅ Completed so far

- Robust region sampling has started (outlier trimming + representative region averaging).
- Perceptual comparison (ΔE-based) is in place for nearest-match scoring.
- Local save/reload persistence for user colors is implemented.
- Saved colors are now part of DB matching through `DatabaseColorSource`.
- Result flow now supports saving the selected color directly.

### 🔄 In progress now

- Better user control of region sampling (size controls and UX iteration).
- Improved comparison output (top alternatives + clearer confidence messaging).

### ⏭️ Next implementation slices

1. Region shape selection (circle/lasso), not only center-radius region.
2. Saved-colors as an explicit selectable source mode in result flow.
3. Tests for robust sampling and ranking quality.
4. Manual QA hardening for edge-lighting scenes and performance.

## 1) Product flow to deliver (source of truth)

For v1, the app should reliably support this exact flow:

1. **Capture or pick image**.
2. **Sample color with magnifier assistance** by selecting a **region** (preferably by circling/lasso), then compute the representative color by automatically excluding low/high outliers and averaging the remainder.
3. **Compare sampled color against the database color set**, return the closest match, and show best approximation + confidence/closeness.
4. **Compare via `ColorSource` abstraction** (no direct source access in screens) with upgraded comparison quality suitable for real-world use.
5. **Save selected color to local DB** (append to existing saved colors) when user confirms.
6. **Re-open app and load all saved colors**.

---

## 2) Delivery objective and acceptance criteria

**Objective:** Ship an Android deliverable (APK/AAB) where region sampling, nearest-match lookup, and persistence are stable and explainable to users.

### Acceptance criteria (must pass)

- Region color selection supports both:
  - quick tap (default radius region), and
  - **circle/lasso region selection** for precision use cases.
- Region aggregation excludes low/high pixel outliers automatically (trimmed/robust averaging).
- Closest DB match is shown with:
  - matched color,
  - distance score,
  - user-facing closeness label (e.g., Very close / Close / Distant).
- All comparisons are executed through `ColorSource` and comparison service.
- Saved colors persist across app restarts and are available as comparison inputs.
- Core flows complete without crash on at least one physical Android device.

---

## 3) Scope for v1

### In scope (must-have)

- Magnifier + region picker UX (including circle/lasso gesture).
- Robust region-based sampling algorithm with outlier exclusion.
- DB nearest-color matching and ranked results.
- Improved comparison service quality (perceptual-first metric strategy).
- Save-to-DB flow and saved-colors rehydration on app launch.
- Saved colors screen with list, empty/error/loading states.

### Out of scope (post-v1)

- Palette auto-generation.
- Cloud sync and external integrations.
- Advanced color science beyond chosen v1 metric stack.

---

## 4) Prioritized implementation backlog

## P0 — Core blockers

### P0.1 Region picker + magnifier (UX + coordinate correctness)

**Deliverables**
- Add/finish region-selection UX in picker:
  - tap for default circular region,
  - drag-to-position live magnifier,
  - optional circle/lasso gesture to define custom region.
- Ensure reliable mapping from screen coordinates to rendered image to bitmap.
- Live preview updates (swatch + RGB/HEX) during region movement.

**Implementation notes**
- Keep gesture/render logic in components.
- Keep geometry + mapping in `utils/geometry` and sampling service.
- Emit one typed sampling payload (region + representative color + confidence metadata).

**Done when**
- Accurate sampling in center and borders for portrait + landscape images.

### P0.2 Robust region color extraction (exclude lows/highs)

**Deliverables**
- Replace naive average with robust aggregation over selected region.
- Add configurable outlier removal:
  - trim low/high percentiles per channel **or**
  - distance-to-median filtering.
- Return diagnostics (sample count, trimmed count, variance/spread).

**Done when**
- Noisy regions yield stable color output; highlights/shadows do not dominate final color.

### P0.3 DB nearest-match flow (user-facing result)

**Deliverables**
- Query DB color set through `DatabaseColorSource`.
- Compute ranked nearest matches for selected region color.
- Show best match + top alternatives with closeness labels and distances.

**Done when**
- User sees clear “closest color” result with understandable closeness explanation.

### P0.4 Comparison engine upgrade (legit comparison)

**Deliverables**
- Standardize comparison around perceptual metric pipeline (prefer Delta E family; keep RGB distance as secondary diagnostic).
- Define score-to-label thresholds in one shared mapping.
- Ensure all compare paths call one service entry point and accept any `ColorSource` implementation.

**Done when**
- Results are consistent across image-vs-DB and future sources; service is source-agnostic.

### P0.5 Save + reload persistence flow

**Deliverables**
- Save selected color (representative region color + metadata as needed).
- Append to existing saved set (no destructive overwrite).
- Rehydrate saved colors on app start and expose as `ColorSource`.

**Done when**
- Save color, kill/reopen app, saved colors still available and usable for comparison.

---

## P1 — UX and reliability hardening

### P1.1 Picker usability improvements

- Region size controls (small/medium/large).
- Visual hint when selected region includes extreme highlights/shadows.
- Haptic/visual confirmation on selection commit.

### P1.2 Error/edge-state quality

- Clear retries for image decode/sampler preparation failures.
- Guardrails for invalid/empty region selections.
- Friendly empty states when DB/saved sources are unavailable.

### P1.3 Saved colors management

- Delete saved color.
- Optional rename/tag.
- Consistent ordering (newest first).

---

## P2 — Quality gates before release

### P2.1 Tests

- Unit tests:
  - robust region aggregation (outlier exclusion behavior),
  - color conversion,
  - comparison ranking and threshold labeling.
- Integration tests:
  - pick/capture → region select → closest match,
  - save → restart → reload → compare.

### P2.2 Manual QA (release candidate)

- Capture and gallery flows.
- Circle/lasso region selection precision.
- Bright-specular and dark-shadow scenes (outlier exclusion sanity).
- DB closest-match clarity and correctness.
- Persistence after force close/restart.

### P2.3 Performance targets

- Smooth magnifier/region dragging on device.
- No noticeable UI freeze during sampling.
- Fast nearest-match response with realistic DB size.

---

## 5) Suggested execution timeline (5 working days)

### Day 1
- Finalize region picker interactions (tap region + circle/lasso baseline).
- Lock coordinate mapping correctness tests.

### Day 2
- Implement robust region aggregation with outlier trimming.
- Add sampler diagnostics and confidence metadata.

### Day 3
- Upgrade comparison engine and DB nearest-match presentation.
- Standardize closeness thresholds and user labels.

### Day 4
- Complete save/reload flow and Saved Colors screen integration.
- Add error states and retry paths.

### Day 5
- Run unit + integration + manual QA.
- Build preview APK/AAB and execute final smoke tests.
- Prepare release notes + known limitations.

---

## 6) Architecture guardrails (non-negotiable)

- No direct DB calls from screens.
- All comparisons through comparison service + `ColorSource`.
- RGB as internal source of truth; HEX derived.
- Keep region extraction/comparison logic pure and testable.
- Strong TypeScript contracts between UI, services, and data sources.

---

## 7) Definition of Done (delivery-ready)

The app is delivery-ready when:

- P0 items are complete and validated.
- Circle/lasso region selection and robust averaging are working in production-like conditions.
- Closest DB match and closeness explanation are consistently correct.
- Save/reload of user colors works across app restarts.
- RC QA passes on physical Android device and release artifacts are produced.
