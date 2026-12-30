# Creation — Changelog

All notable user-facing changes are recorded here. Entries for v1.1–v2.2 are summarised from the archived release notes in `docs/archive/`; see those files for full detail.

## Unreleased

- Unity: added separate level-aware assessment workspace with all 65 challenge definitions, local save/restore, prior-day gating, stale evidence and attempt history. Added persistent audio/reduced-motion settings, optional audio manager and Inspector-configurable Orion scene routing (licensed assets not included).

- Added an optional six-day native Unity schematic preview, application/day root manager, orbit/tilt/zoom/reset camera controls and a scene setup menu. Native and Orion bindings use the same shared TypeScript lab results; Unity Play-mode verification remains pending.

- Unity starter labs now publish numeric inputs and calculated outputs to Inspector-configured visual bindings and offer device-local save/restore of the six preview graphs. Includes a native Unity scale/light test target; licensed Orion binding and Play-mode verification remain pending.

- Unity scene setup now adds the OneJS runner and visual bridge. Lab selection and result events can drive Orion or Timeline playback across all six days.

- The Unity OneJS preview now has six starter labs with editable inputs, formula connections, presets, and validation feedback. Day 1 offers GCSE and A Level checks and visual replay.

## 2.8.0

Current release. Highlights of the interim releases (2.3–2.8) shipped without individual release notes:

- Six-day progression with 65 challenges across Level 2 and Level 3, loaded from the JSON manifest and English language pack.
- Coupled world model across days (v2.2): stellar flux → climate → water suitability → photosynthesis → carrying capacity, with continuous 0–100 world-quality scoring and fingerprint-based staleness of downstream evidence.
- Challenge ledger in localStorage: per-challenge evidence, best valid attempts and attempt history.
- Mobile node inspector modal (fixed-position dialog with Learn/Edit tabs, value/unit/label editing, custom maths expression editing).
- A Level Node Builder workspace for editing composite formulas with a restricted operator set.
- Play/replay and per-day payoff panels (Day 1 star, Day 2–3 live payoffs, Day 4 Sun/Moon & Planets, Day 5 Sea & Sky, Day 6 Living World).
- AI development workflow documentation (AGENTS.md, ARCHITECTURE.md, FEATURES.md, TESTING.md, CHANGELOG.md, CI workflows).
- Repo hygiene: committed `package-lock.json`, consolidated verify workflow (`npm ci`), single version source in `package.json` (displayed via `main.ts`, service worker cache name stamped from a build hash).

## 2.2 — Coupled optimisation

- Shared world model couples Day 1 luminosity and Day 4 orbit to stellar flux and grey-body equilibrium climate, then Day 2 water temperature/pressure and Day 3 gravity to water suitability, photosynthesis potential and Day 6 effective carrying capacity.
- Live panel shows continuous 0–100 exploratory world quality and individual dimensions.
- Existing challenge checks receive continuous quality scores while validation remains based on the existing physics/starter constraints.
- Earlier-day edits mark downstream evidence stale only when the upstream graph fingerprint actually changes.

## 2.1 — Challenge integration

- Challenge panel loads 65 definitions from the manifest, split by day and Level 2/3, with contextual objectives.
- Day 1 physics checks map to challenge evidence; Days 2–6 map one starter lab each. Other challenges never pass automatically.
- Scored attempts and best valid snapshots saved in localStorage; editing an earlier day marks later-day evidence stale.

## 2.0.1 — Graph diagnostics

- Day 1 distinguishes missing wires, wrong wires, evaluated-but-invalid graphs and stable results; result panel offers to locate the relevant node.

## 2.0 — GCSE / A Level entry

- Landing page Level 2 (GCSE) and Level 3 (A Level) selection; guided six-step demo and contextual help.
- Maths equations: jump to matching node or edit as a custom A/B arithmetic expression with a safe, tested parser (no dynamic JS execution).
- Built-in physics equations remain protected by normal validation. A separate Level 3 challenge bank is not yet implemented.

## 1.6–1.9

- 3D workspace (v1.6): Three.js WebGL result with orbit/zoom/pan, 2D fallback when WebGL is unavailable.
- Fun/Test mode (v1.7): Day 1 working/near-miss/unstable presets using the real validator, with graph backup/restore.
- Days 2–6 starter labs (v1.8): guidance, computed feedback, three presets, backup/restore; Explore/Test sandbox without bypassing progression.
- Node inspector and split resize (v1.9): draggable separator with keyboard resize, persisted ratio, editable number nodes.

## 1.1–1.5

- v1.1: landing screen, loading, locked Days 2–6, SVG favicon, manifest, scoped service worker and update prompt.
- v1.2: simplified Day 1 star lab, IndexedDB saves with legacy localStorage migration, Firebase login and explicit upload/restore, 192/512/maskable icons.
- v1.3: Day 1 unwired stellar graph — completion requires connected equations *and* the physics validator; old v1.2 unlock evidence re-earned.
- v1.4: guided Day 1 tutorial with connection feedback, unit checking and cycles rejected.
- v1.5: SI dimension propagation for generic maths nodes, incompatible-addition flags, socket guidance, Vitest regression suite.

## Unreleased
- Procedural world animations for all six days, built from the procedural-generation methods lab: fBm noise (star granulation, ocean shimmer, terrain), cellular-automata weather with wind advection, Voronoi tectonics/biomes, thermal-erosion terrain, random-walk rivers, flood-fill forest spread, L-system trees, boid fish/bird flocks, and a Kepler-accurate mini solar system on Day 4. Ambient animation always runs; richer payoff layers still unlock only on completion.
- Difficulty data review: Level 2 stays guided with 3 hints and worked examples; Level 3 removes the prefilled nodes and adds real sensitivity/uncertainty analysis. No validator changes.
- Review fixes: challenge-data drift guard test, persistence tests (fake-indexeddb + mocked Firebase), vendor chunk splitting (three/firebase), version-stamped service-worker cache, removal of committed Kilo Code agent artifacts, Prettier formatting across `src/`, and shared UI helpers extracted from `main.ts` (`src/ui/`).

Record user-facing changes and important fixes here as they are implemented. Distinguish planned work from shipped changes.

