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
