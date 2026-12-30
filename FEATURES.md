# Creation — Feature tracker

Use statuses: Planned, In progress, Implemented (unverified), Verified. A commit alone is not verification. Evidence is the test file (and count) or the checked behaviour.

| Feature | Status | Acceptance criteria | Evidence / tests | Next action |
| --- | --- | --- | --- | --- |
| Landing page, Level 2/3 chooser, guided demo | Implemented (unverified) | Level choice persists; demo walks six steps; install button appears on `beforeinstallprompt` | Manual UI only; no automated test | Add UI tests or record manual walkthrough |
| Six-day progression, 65 challenges (Level 2 + 3) | Implemented (unverified) | Manifest + English pack load; challenge panel lists day/level; locked days disabled until previous day completes | `src/challenges/catalog.test.ts`; manual UI | Verify progression gating end-to-end |
| Day 1 star graph validation (connections, physics, units, cycles) | Verified | Completion requires required equations connected *and* one-zone physics validator; wrong/missing wires and bad units rejected with feedback | `src/simulations/starGraph.test.ts` (17), `starPlay.test.ts`, `independentStarChallenges.test.ts` | — |
| SI dimensional algebra on generic maths nodes | Verified | Add/Multiply/Divide/Sqrt propagate M/L/T/K; incompatible addition flagged | `src/learning/unitChoices.test.ts` (62), `nodeLibrary.test.ts` (4) | — |
| Days 2–6 starter labs + presets (working/near/broken) | Verified (as starter models) | Presets use real validators; sandbox access grants no completion credit | `src/simulations/dayLabs.test.ts` (25), `challengeStarters.test.ts` (117), `cheatSolutions.test.ts` (137) | Full per-challenge physics validators remain future work |
| Challenge ledger (evidence, best attempts, staleness) | Verified | Scored attempts recorded; earlier-day edits mark downstream evidence stale only on fingerprint change | `src/challenges/engine.test.ts`, `coupling.test.ts` (4) | Cloud sync of ledger not implemented |
| Coupled world model / world quality scoring | Verified | Continuous 0–100 score; dimensions per v2.2 notes; known simplifications (fixed albedo, greenhouse offset, heuristic curves) | `src/simulations/challengeCriteria.test.ts` (124), `earthValidation.test.ts` (487), `earthLevels.test.ts` (179), `earthPayoffs.test.ts` (83), `day4/day5/day6Payoffs.test.ts` | — |
| Restricted arithmetic parser for custom expressions | Verified | A/B numbers, parens, + − * / ^ only; no dynamic JS execution | `src/simulations/expression.test.ts` (4) | — |
| Node inspector modal & split-view resize | Implemented (unverified) | Mobile dialog positions correctly; divider drag + keyboard resize persists 20–80% | Manual UI only | Add UI test or record manual walkthrough |
| Local persistence (IndexedDB, legacy migration) | Implemented (unverified) | Saves under `before-adam-creation`; legacy `before-adam-v06-*` graphs migrate; offline behaviour preserved | `src/persistence/local.test.ts` (4, via fake-indexeddb); legacy migration still manual | Verify legacy localStorage migration end-to-end |
| Cloud sync (Firebase Google/GitHub, upload/restore) | Implemented (unverified) | Works only when env vars configured; single `main` save per user; schema v2 | `src/persistence/cloud.test.ts` (12, mocked Firebase); `firestore.rules` restricts to owner | Test with a real Firebase project; test offline/redirect fallback |
| PWA offline shell + update prompt | Implemented (unverified) | Service worker caches app shell and revisioned assets; update prompt on new version | `src/pwaUpdates.test.ts` (46); build-time cache stamping in `vite.config.ts` | Verify offline reload on deployed Pages build |
| CI: tests + build on PR/push, Pages deploy on main | Verified | `npm ci && npm test && npm run build` green | `.github/workflows/verify.yml`, `deploy.yml`; latest run | Keep green |
| Procedural per-day world animations | Implemented (verified visually) | Every day has a living 3D scene: fBm star + ocean, CA weather, eroded terrain with random-walk rivers, flood-fill forests and L-system trees, Kepler mini-solar-system, boid fish/bird flocks, Voronoi biomes + population swarm; payoff layers still gated on completion (no animation awards progress) | `procedural.test.ts` (13 pure-method tests); per-day browser walkthrough with screenshots | Watch mobile frame budget on low-end devices |
| A Level–specific challenge bank | Planned | Level 3 independent models beyond the shared engine | — | Per v2.0 notes; future work |
| Unity OneJS starter labs | In progress | Six editable starter graphs, level-aware Day 1 checks and replay through the scene bridge | OneJS workspace and scene bridge under `unity/Creation` | Verify in Unity Play mode and bind Orion |
| Unity assessment and Orion routing | In progress | 65 challenges, separate courses, graph-backed evidence and native saves; configured Orion roots replace schematic previews by day | `nativeAssessment.test.ts` (added; pending execution) | Unity compile, playtest, licensed prefab bindings and web build |

Last full verification: `npm test` 1,537 tests / 27 files passed; `npm run build` clean — see commit history for the run.

## Code style
Prettier (`.prettierrc.json`: printWidth 100, no semicolons, single quotes) formats `src/**/*.{ts,css}`; run `npx prettier --write src` before committing. Shared UI helpers live in `src/ui/`.

