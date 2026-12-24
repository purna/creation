using UnityEngine;

namespace Creation
{
    public sealed class StarSimulationController : CreationDayVisual
    {
        public override int Day => 1;
        public Transform star;
        public Renderer starRenderer;
        public Light starLight;

        protected override bool ApplyResult(SimulationDataBridge.Snapshot data)
        {
            if (!Output(data, "dimensionless", out _) ||
                !Input(data, "radius", "R☉", out var radius) ||
                !Input(data, "luminosity", "L☉", out var luminosity) ||
                radius <= 0 || luminosity <= 0 || star == null) return false;
            star.localScale = Vector3.one * Map(radius, 0.2, 3, 0.8f, 2.8f);
            Paint(starRenderer, Color.Lerp(new Color(1f, 0.48f, 0.16f), new Color(1f, 0.95f, 0.7f),
                Map(luminosity, 0.1, 3, 0f, 1f)));
            if (starLight != null) starLight.intensity = Map(luminosity, 0.1, 3, 1f, 5f);
            return true;
        }

        protected override void ResetVisual()
        {
            if (star != null) star.localScale = Vector3.one * 1.6f;
            Paint(starRenderer, new Color(0.9f, 0.55f, 0.22f));
            if (starLight != null) starLight.intensity = 1f;
        }
    }
}
