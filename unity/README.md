# Creation for Unity

The preview contains six starter labs for desktop, using Unity 6.3 URP and OneJS 3.9.19. Open the project from this checkout so the OneJS source can import Creation’s shared TypeScript graph engine and validators.

## Open the preview

1. Open `unity/Creation` in Unity Hub with Unity 6000.3.8f1. Let Package Manager resolve OneJS from GitHub and let Unity finish importing. Have Node.js 18 or later and npm available to Unity. The manifest pins OneJS to `v3.9.19`; bump that tag to upgrade, and restart the editor after updating (3.9.x changes the native library).
2. Select **Creation → Open Day 1 Preview**. This creates `Assets/Scenes/Day1.unity` with a camera, an **App** object with JSRunner, and a **Lab Visuals** object with Lab Scene Bridge. Opening an existing preview adds missing components and preserves its scene bindings.
3. Select **App**, click **Initialize Project** on JSRunner if needed, and save the scene. The preview entry point is already at `Assets/Scenes/Day1/App/~/index.tsx`. OneJS generates the remaining project files and the bundle around it.
4. Enter Play mode. On Day 1, select **Working** and **Run check**. Expect **Stable star graph**. Switch to **A Level** and run again to see the ten robustness scenarios. Try **Broken**, or disconnect a formula input and rerun to see the failed checks. **Replay visual** repeats the most recent Day 1 result.
5. Select Days 2–6 and run their **Working** presets to check each starter calculation. Use **Reset lab** to clear the wiring, select an input slot to connect a source, and edit the numeric fields to test different values. Labs retain edits when switching days during the current session. Starter checks award no progression or assessment evidence.
6. Import licensed [ORION](https://assetstore.unity.com/packages/tools/level-design/orion-space-scene-generation-framework-206113) via **Window → Package Management → Package Manager → My Assets**. Start with a working URP stellar example and bring its configured effect and camera requirements into Day 1. Wire the prefab using the steps below. The starter camera currently renders a plain background. Keep the vendor files local while prototyping.

[OneJS installation and troubleshooting](https://onejs.com/docs/quickstart)

## Bind Unity and Orion visuals

1. Select the object with **Lab Scene Bridge**. Add one element to **Labs** for each day you want to configure and set its **Day** to 1–6.
2. Use **On Enter** and **On Exit** to show or hide that day’s effect objects. **On Pass** and **On Retry** run when the learner checks or replays a result.
3. Assign an Orion component’s public method directly to an event, or add **Lab Timeline Playback** to an object with a configured **Playable Director**. Disable **Play On Awake** on the director, bind **Replay** to the result event, and use **Stop** on exit when needed.
4. Existing **Star Visual Bridge** events still handle Day 1 outcomes without an equivalent binding on **Lab Scene Bridge**. Other days can be configured independently.

## Numerical visual bindings and local preview saves

Run **Creation → Open Day 1 Preview** again to add **Orion Scene Controller** to the existing Lab Visuals object without replacing configured events.

The OneJS Run check / Replay visual action calls `SimulationDataBridge.Publish(json)` with schema 1, day (1–6), level (2 or 3), pass flag and finite metrics. Each metric has an id, role (input/output), unit and double value. Output values are evaluated by the existing TypeScript graph engine; invalid numeric inputs suppress calculated outputs. No C# logic awards evidence.

Add a binding to **Orion Scene Controller**, choose the exact metric id, role and unit, then set Source Min/Max and Visual Min/Max. The mapping clamps to the source range and linearly interpolates to the visual range. Require Pass is on by default; disable only for deliberate exploratory feedback. Assign a dynamic float method to On Value and a reset method to On Clear. Changing days, editing graphs, changing course or restoring a save clears active bindings. Existing pass/retry and Timeline events still run.

| Day | Example input (id / unit) | Calculated output (id / unit) |
| --- | --- | --- |
| 1 | radius / R☉ | fusion / L☉; out / dimensionless (stability residual) |
| 2 | temp / °C | out / phase code |
| 3 | radius / R⊕ | out / m/s² |
| 4 | distance / AU | out / km/s |
| 5 | luminosity / L☉ | out / W/m² |
| 6 | capacity / organisms | out / organisms |

Before installing Orion, create a visible sphere, add **Visual Parameter Target**, assign its transform, bind Day 1 radius / input / R☉ to SetScale and On Clear to ResetScale. Run a working preset, edit radius and run again (turn Require Pass off for this exploratory test). Verify scale is clamped to configured limits and resets when switching days. Light intensity can be tested with SetIntensity and ResetIntensity. Then assign equivalent methods on licensed Orion components; no direct vendor API dependency is assumed.

**Save labs / Restore labs** store the six starter graphs' editable values, raw drafts, wiring, selected day and course in a separate device-local PlayerPrefs slot. The save format is preview schema 1, intentionally separate from the web SavedWorld schema v2 and contains no assessment evidence. Restore replaces the current in-memory starter session and requires a new check. Cloud sync, full challenge saves and web import/export remain future work.

### Optional native six-day scene preview

Open the existing Day 1 preview, then use **Creation → Add Native Lab Visuals to Open Scene**. The tool creates a new dedicated root containing six schematic native-Unity visual groups and a preview light, assigns a Creation Manager and camera controller, and refuses to replace already configured day visuals. Save a test copy of the scene if Orion prefabs are already present. It does not install, modify or assume the Orion API.

Select a day then run a check (or replay). The manager activates only the selected group, clears numeric visuals on graph edits and day changes, and focuses the camera. The OneJS camera buttons orbit, tilt, zoom and reset without intercepting graph drag gestures. By default the camera controller reserves the left portion of the desktop viewport for the lab panel; disable Reserve Lab Panel in the Inspector if this conflicts with your own scene layout. Small-screen layout and touch gesture integration are not verified.

| Day | Native schematic visual |
| --- | --- |
| 1 | Stellar sphere radius and luminosity-dependent colour/light |
| 2 | Water phase colour and pressure-dependent cloud scale |
| 3 | Planet radius and illustrative gravity relief indicator |
| 4 | Compressed orbital distance and animated angular speed |
| 5 | Flux-dependent ocean colour and marine/bird marker movement |
| 6 | Population/capacity occupancy markers |

The native visual examples are deliberately approximate, not simulation engines or photorealistic assets. Native controllers accept finite, connected calculated outputs including failed checks by default to show exploratory feedback. Set Require Passed Check on an individual controller if only passing checks should drive its visual. They do not award completion. The graph engine still determines every educational result; previous Timeline and Orion event bindings run independently. Use only one Creation Manager and dedicated sibling day roots; avoid binding the same target through both native and Orion controllers.

### Verification

- With Node.js 22.18+ run `node --test unity/tests/nativeSession.test.mjs` from the repository root (pure TypeScript snapshot/session contract tests).
- In Unity open the preview, ensure scripts compile, bind a sphere, run Working/Broken and edit/switch labs, then verify mapping and reset with the Inspector.
- Save a graph with edits on several days, exit Play mode, re-enter, restore, run checks and confirm the graphs, day and course match. Verify missing or mismatched saves show a message without overwriting the current session.
- Add native lab visuals in a test copy. For all six days, select Working, run check, then edit or switch day; confirm exactly one native root is active and stale movement/markers reset. Check Broken and Reset lab; disconnected or nonfinite outputs should not drive the visual. Verify camera orbit/zoom/reset and narrow desktop view.
- Verify Orion-specific prefabs and methods with the installed licensed package before merging or releasing.

## Assessment, settings and Orion scene routing

- **Assessment mode** is separate from the ungraded starter lab. It uses the shared challenge registry and validators for all 65 challenges, with separate GCSE/A Level graphs, explicit checks, day-by-day unlocks, stale dependent results after graph edits, and local attempt history. Day 1 uses the master stellar graph; later days use individual challenge graphs. A Level learners add inputs and choose the formula, including custom expressions, then enter sensitivity and uncertainty.
- Save and restore assessment uses a separate schema-1 JSON file under `Application.persistentDataPath`. Restored graph definitions are reconstructed and results revalidated. No web/cloud ledger sync, teacher authentication or tamper-resistant formal assessment is provided. The attempt journal records passed checks, not the web prototype's starter-only weighted scoring.
- Settings controls persist master volume, mute and native reduced-motion mode. The latter pauses native orbit and sea/sky animations, not third-party Timeline or Orion effects.
- Add two separate AudioSources to the Creation Audio Manager and assign licensed day ambience and pass/retry clips. Unassigned clips are silent; no audio assets are bundled.
- Run **Creation → Open Day 1 Preview** to install the optional Orion Day Scene Router and audio manager. Import Orion through Package Manager and add six dedicated sibling prefab roots (one per day). Assign each root, its day and optional focus transform to the router. Assign the camera controller if used. Use the router's **Audit Orion day roots** context menu to check assignments.
- The router activates the selected valid Orion root and suppresses the matching native schematic root. With no matching Orion root the native visual remains available. Bind exact numeric parameters through the existing Orion Scene Controller and pass/retry events through Lab Scene Bridge. Assessment Day 1 publishes the stellar snapshot, while later assessments trigger whole-day success events only after all challenges pass; individual classroom calculation outputs are not mislabelled as starter metrics.
- No Orion assets or actual vendor component bindings are shipped; inspect your licensed prefabs to configure them. Keep the main camera and bridges outside day roots.
- Run `npm test -- src/simulations/nativeAssessment.test.ts` and the full build, then test all day transitions, assessment saves, settings and Orion effects in Unity.

## Migration plan

| Milestone | Work | Acceptance |
| --- | --- | --- |
| Day 1 preview | Run the shared star graph validator from OneJS and replay both outcomes through the scene bridge. Bind an Orion stellar effect. | Working and broken presets show the expected results. Each run plays the corresponding Orion visual. Repeated runs replay without stacking effects. |
| Day 1 full lab | Port the graph editor and challenge flow to OneJS UI Toolkit. Reuse the node definitions, graph engine, level-aware validation and evidence generation. | The same GCSE and A Level fixtures pass and fail in web and Unity. Pointer and touch graph editing work. Preview presets award no progress. |
| Days 2–4 | Map water, atmosphere and land to Orion planet, cloud and atmosphere effects. Drive the Day 4 Sun, Moon and planets from the existing orbital calculations. | Completion and replay match the existing gates. Measured graph outputs drive scene values through a documented units conversion. |
| Days 5–6 | Use Orion for the planetary view. Build sea, sky and living-world visuals in Unity for effects outside Orion’s space toolkit. | Each payoff matches its learning objective and runs within the target device’s frame budget. |
| Saves and release | Add native offline storage. Check export and import against existing schema v2 fixtures and connect Firebase through a platform-appropriate adapter if account sync is required. | Saves round-trip, older fixtures remain readable, progress and evidence gates match, and the target build works offline. |

The project starts with Unity’s desktop URP renderer and the editor version available locally. Confirm the installed Orion release against that editor and open its sample first. The initial smoke test is desktop. Browser delivery needs a separate Orion performance and compatibility check.

## What’s needed next

- Access to the licensed Orion import in this Unity project. If Orion is already working in another Unity project, provide that project path and the sample scene or prefab you want for Day 1.
- The first deployment target, such as college Windows PCs, Mac or browser. Desktop URP is the current working assumption.

