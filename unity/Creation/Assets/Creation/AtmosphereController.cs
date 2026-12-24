using UnityEngine;

namespace Creation
{
    public sealed class AtmosphereController : CreationDayVisual
    {
        public override int Day => 2;
        public Transform clouds;
        public Renderer water;
        public Renderer cloudRenderer;

        protected override bool ApplyResult(SimulationDataBridge.Snapshot data)
        {
            if (!Output(data, "phase code", out var phase) || phase < 0 || phase > 2 ||
                !Input(data, "pressure", "atm", out var pressure) || pressure <= 0 || water == null)
                return false;
            Paint(water, phase == 0 ? new Color(0.7f, 0.9f, 1f) :
                phase == 1 ? new Color(0.06f, 0.48f, 0.85f) : new Color(0.78f, 0.83f, 0.85f));
            if (clouds != null) clouds.localScale = Vector3.one * Map(pressure, 0.02, 3, 0.5f, 1.35f);
            Paint(cloudRenderer, phase == 2 ? Color.white : new Color(0.72f, 0.83f, 0.94f));
            return true;
        }

        protected override void ResetVisual()
        {
            Paint(water, new Color(0.29f, 0.42f, 0.53f));
            if (clouds != null) clouds.localScale = Vector3.one;
            Paint(cloudRenderer, new Color(0.6f, 0.7f, 0.8f));
        }
    }
}
