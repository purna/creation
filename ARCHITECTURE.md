# Creation — Architecture

## Verified baseline
Vite + TypeScript; Three.js, Firebase (Auth + Firestore), Vitest. Single-page app built from `src/main.ts`; static assets under `public/` deployed to GitHub Pages at `/creation/`.

## Primary concerns
Physics challenge graphs, reusable mathematical nodes, GCSE/A Level validators, simulations, autosave, mobile touch input. Preserve saved graph formats and assessment contracts.

## Architecture map

| Subsystem | Entry points / files | Dependencies | Data contracts | Tests |
| --- | --- | --- | --- | --- |
| App shell & UI | `src/main.ts` (landing, days nav, split view, node canvas, tabs, modals); `src/ui/` (escape, format, tour, dialogs) | all subsystems below, Three.js via `world3d.ts` | progress: `localStorage['before-adam-progress-v15']`; graphs: `localStorage['before-adam-v06-{0..5}']` | none (manual) |
| 3D world | `src/world3d.ts` — fBm star granulation + ocean shimmer, CA weather with advection, eroded terrain + random-walk rivers + flood-fill forests + L-system trees, Kepler mini-solar-system, boid fish/birds, Voronoi biomes + population swarm | three, `procedural.ts`, `orbits.ts` PLANETS | canvas `#sky`; ambient animation always on, richer payoff layers gated on completion (`worldEffectState`); 2D fallback when WebGL unavailable | Browser walkthrough per day (screenshots in thread) |
| Legacy graph engine (Day 1 wavelengths, stage calculators) | `src/model.ts`, `src/orbits.ts`, `src/orbitalLab.ts` | `src/data/later-challenge-days.json` | `Node`/`Edge` arrays per stage | none (manual) |
| Challenge definitions & evidence | `src/challenges/catalog.ts`, `engine.ts`, `coupling.ts` | fetch `public/challenges/manifest.json`, `public/i18n/en.json`, `public/challenges/day-N/level-N/*.json` | Ledger (schema v1) in `localStorage`; evidence keyed `{day}-{id}-L{level}` | `catalog.test.ts`, `engine.test.ts`, `coupling.test.ts`, `dataConsistency.test.ts` |
| Validators & simulations | `src/simulations/*` — `star.ts`, `starGraph.ts`, `dayLabs.ts`, `earthValidation.ts`, `challengeCriteria.ts`, `cheatSolutions.ts`, `solutionRanges.ts`, `starPlay.ts`, `day4/5/6Payoffs.ts`, `demoPresets.ts`, `nodeBuilder.ts`, `expression.ts`, `dimensions.ts`, `starGuide.ts`, `procedural.ts` | `src/data/examples/*.json` (bundled via `import.meta.glob`), `later-challenge-rules.json`, `challenge-solutions.json` | Day 1 completion requires required connected equations AND star validator; evidence `{solverVersion, signature}` — changing the solver rejects old evidence | 20+ test files, ~1,500 assertions |
| Reusable maths & units | `src/learning/nodeLibrary.ts`, `unitChoices.ts` | — | SI dimension algebra (M/L/T/K) on generic nodes; canonical unit conversion | `nodeLibrary.test.ts`, `unitChoices.test.ts` |
| Persistence | `src/persistence/local.ts`, `cloud.ts` | IndexedDB, Firebase Auth/Firestore | `SavedWorld` schema v2 `{schemaVersion, updatedAt, revision, graphs, star, day1Evidence?}`; single cloud doc `users/{uid}/saves/main` | `local.test.ts` (fake-indexeddb), `cloud.test.ts` (mocked Firebase) |
| PWA | `public/sw.js` template, `src/pwaUpdates.ts`, `vite.config.ts` `offlineRelease` plugin | — | cache name `creation-<buildhash>`; `SKIP_WAITING` message updates | `pwaUpdates.test.ts` |
| Challenge data (runtime) | `public/challenges/**`, `public/i18n/en.json`, `public/manifest.webmanifest` | — | manifest (65 challenges, levels 2/3); **different schema from `src/data/examples/`** | `dataConsistency.test.ts` (5) drift guard |

## Known structural risks
1. **Two challenge datasets**: `src/data/examples/` (bundled, drives validators/completion) and `public/challenges/` (fetched, drives the challenge panel) use different schemas. Cross-checked by `src/challenges/dataConsistency.test.ts`; full consolidation remains future work.
2. **`src/main.ts` remains the wiring hub**: pure helpers, dialogs and the tour live in `src/ui/`, but the stateful wiring (≈40 module-level variables) is still one file. Further splitting needs UI tests first.
3. **Bundle size**: vendor chunks now split (three ≈492 kB, firebase-auth ≈114 kB, firebase-firestore ≈508 kB, app ≈285 kB); Three.js/Firebase are still loaded eagerly — dynamic import is future work.

## Formatting
Prettier (`.prettierrc.json`: printWidth 100, no semicolons, single quotes) formats `src/**/*.{ts,css}`; run `npx prettier --write src` before committing.

## Change policy
Inspect the relevant files before editing; reuse existing services, keep changes scoped, document cross-module interfaces and migration impacts. Do not present unverified architecture as fact.

## Unity prototype

`unity/Creation` contains a separate Unity 6.3 URP project. Its OneJS starter labs share the graph types and the validators in `src/simulations/starGraph.ts` and `src/simulations/dayLabs.ts`. The UI calls `Creation.LabSceneBridge.SelectDay(int)` and `TryPlayResult(int, bool)` using day numbers 1–6. The bridge invokes Inspector-configured events for Orion effects or Timeline playback and can fall back to existing Day 1 star bindings. The UI also publishes schema-1 numeric snapshots through `SimulationDataBridge.Publish(string)`; `OrionSceneController` consumes day/id/role/unit-matched finite metrics through explicitly configured float events and clears stale bindings on edits. `CreationSaveManager` stores a separate preview-only PlayerPrefs session (editable starter graph inputs/wires, day and course); it does not implement the web SavedWorld schema v2 or assessment ledger. Optional `CreationManager` routes the same validated snapshot to six `CreationDayVisual` subclasses using explicit input/output IDs and units. It activates dedicated native roots, resets stale visuals, and focuses `CreationCameraController`; OneJS camera buttons call the controller without handling graph pointer events. Native example geometry can be created by `NativeLabPreviewSetup` in the editor and remains separate from licensed Orion bindings. The preview is exploratory and awards no assessment evidence. See [Unity setup and migration plan](unity/README.md).

### Unity assessment and settings

The separate native assessment session uses shared challenge definitions and level-specific validators. It rechecks fingerprints against current graphs, invalidates downstream evidence on edits, and stores a device-local session separate from the web ledger and ungraded labs. OrionDaySceneRouter selects explicitly assigned prefab roots while CreationManager suppresses native fallback for those days. CreationSettings stores volume/mute/reduced-motion preferences; CreationAudioManager plays inspector-assigned clips only.

