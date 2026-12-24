using UnityEngine;

namespace Creation
{
    public sealed class TerrainSimulationController : CreationDayVisual
    {
        public override int Day => 3;
        public Transform planet;
        public Transform relief;
        public Renderer planetRenderer;

        protected override bool ApplyResult(SimulationDataBridge.Snapshot data)
        {
            if (!Output(data, "m/s²", out var gravity) || gravity <= 0 ||
                !Input(data, "radius", "R⊕", out var radius) || radius <= 0 || planet == null)
                return false;
            planet.localScale = Vector3.one * Map(radius, 0.25, 2, 1.1f, 3f);
            // A schematic gravity indicator, not an erosion or geology model.
            if (relief != null) relief.localScale = new Vector3(1f, Map(gravity, 2, 20, 1.5f, 0.5f), 1f);
            Paint(planetRenderer, new Color(0.38f, 0.56f, 0.29f));
            return true;
        }

        protected override void ResetVisual()
        {
            if (planet != null) planet.localScale = Vector3.one * 2f;
            if (relief != null) relief.localScale = Vector3.one;
            Paint(planetRenderer, new Color(0.47f, 0.42f, 0.31f));
        }
    }
}
