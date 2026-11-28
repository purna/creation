# Creation v2.8

Vite + TypeScript educational universe-creation studio. Learners build a star, shape a planet and grow a living world across six "days" by wiring mathematical node graphs, with Three.js 3D results, offline PWA support and optional Firebase cloud sync.

## Run

```bash
npm ci
npm run dev
```

Open the Vite URL. Choose **Level 2 (Easy, guided)** or **Level 3 (Hard, independent)**, then begin. The guided demo walks through level choice, 3D view, node wiring, maths editing, test presets and saving.

## Build

```bash
npm run build   # tsc --noEmit && vite build
npm test        # vitest run
```

## What is in the app

- **Landing page** with Level 2 / Level 3 chooser, six-day overview, guided demo and PWA install button.
- **Six days, 65 challenges** (Day 1: 7 star · Day 2: 8 atmosphere · Day 3: 12 geology · Day 4: 12 orbital · Day 5: 12 life · Day 6: 14 ecosystem), each with Level 2 and Level 3 data.
- **Node graph workspace**: split/full-result/full-nodes views, resizable divider, node inspector modal, editable maths expressions via a restricted arithmetic parser (no `eval`), generic Add/Multiply/Divide/Sqrt nodes with SI dimension checks.
- **Physics validators**: Day 1 one-zone star model (hydrostatic/thermal residuals, perturbation robustness at Level 3), Days 2–6 starter labs mapped to challenge evidence, and a coupled world model that scores world quality and marks downstream evidence stale when upstream graphs change.
- **Saving**: IndexedDB local saves (`before-adam-creation`), legacy graph keys migrated, and optional Google/GitHub Firebase sign-in with explicit upload/restore of a single cloud save (`users/{uid}/saves/main`, schema v2 — see [FIREBASE_SETUP.md](FIREBASE_SETUP.md) and `.env.example`).
- **PWA**: scoped service worker, manifest, offline shell, update prompt, 192/512/maskable icons.

## GitHub Pages

Vite is configured for the `creation` repository path via `base: '/creation/'` in `vite.config.ts`. Pushes to `main` build and deploy via `.github/workflows/deploy.yml`; pull requests run tests and build via `.github/workflows/verify.yml`.

## Challenge data

- `public/challenges/` — 65 challenge definitions (Level 2 + Level 3), `manifest.json` and `public/i18n/` English strings, loaded at runtime.
- `src/data/` — bundled examples, solution ranges and later-day rules used by the validators (`challengeCriteria.ts`, `cheatSolutions.ts`, `solutionRanges.ts`).
- Known limitation: the two datasets use different schemas and are not cross-checked; see [ARCHITECTURE.md](ARCHITECTURE.md).

## Documentation

- **Plan of record:** [IMPLEMENTATION_PLAN_v10.md](IMPLEMENTATION_PLAN_v10.md) (Days 1–6, v1.0 plan) plus archived release notes in [docs/archive/](docs/archive/) documenting versions 1.1 through 2.2 and later.
- [FIREBASE_SETUP.md](FIREBASE_SETUP.md) — cloud sync configuration.
- [CHALLENGE_DATA_GUIDE.md](CHALLENGE_DATA_GUIDE.md) — challenge JSON authoring.
- [ARCHITECTURE.md](ARCHITECTURE.md) — subsystem map and data contracts.
- [FEATURES.md](FEATURES.md) — feature tracker and verification status.
- [TESTING.md](TESTING.md) — minimum acceptance checks.
- [CHANGELOG.md](CHANGELOG.md) — shipped changes.

Historical design documents (superseded scope statements, per-version release notes) live in `docs/archive/`.
