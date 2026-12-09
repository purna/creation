# Blender Simulation Nodes bench

Runs Creation's physics examples through a Blender 5 Simulation Zone and renders
the result. Validates against the TS solver in `src/model.ts`:

- `population`: logistic map `p += r·p·(1−p/K)` iterated in sim state (80 steps)
- `orbit`: `v = 29.7847·√(a/b)`; the zone turns v into per-day angular step
  `ω = v·86400/AU` and a Vector-Rotate node swings the planet mesh around the sun

## Run

```bash
"/Applications/Blender 5.app/Contents/MacOS/Blender" --background --factory-startup \
  --python orbit_visual.py   # validates + renders 365 frames to /tmp/orbit_frames
```

`page.html` is a self-contained player (every 5th day inlined) — open it in a
browser. Known Blender 5.2 quirks: sim-zone state lives on
`SimulationOutput.state_items`; nodes may not modify the zone's output geometry
downstream of the Simulation Output; Workbench renders nothing without a world.
