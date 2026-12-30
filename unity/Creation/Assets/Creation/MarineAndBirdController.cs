using UnityEngine;

namespace Creation
{
    public sealed class MarineAndBirdController : CreationDayVisual
    {
        public override int Day => 5;
        public Transform marineGroup;
        public Transform birdGroup;
        public Renderer ocean;
        private float movement;

        protected override bool ApplyResult(SimulationDataBridge.Snapshot data)
        {
            if (!Output(data, "W/m²", out var flux) || flux < 0 ||
                (marineGroup == null && birdGroup == null && ocean == null)) return false;
            movement = Map(flux, 0, 2000, 0f, 24f);
            Paint(ocean, Color.Lerp(new Color(0.03f, 0.1f, 0.24f), new Color(0.14f, 0.7f, 0.87f),
                Map(flux, 0, 2000, 0f, 1f)));
            return true;
        }

        private void Update()
        {
            if (CreationSettings.ReducedMotion) return;
            if (marineGroup != null) marineGroup.Rotate(Vector3.up, movement * Time.deltaTime, Space.Self);
            if (birdGroup != null) birdGroup.Rotate(Vector3.up, -movement * Time.deltaTime, Space.Self);
        }

        protected override void ResetVisual()
        {
            movement = 0f;
            if (marineGroup != null) marineGroup.localRotation = Quaternion.identity;
            if (birdGroup != null) birdGroup.localRotation = Quaternion.identity;
            Paint(ocean, new Color(0.07f, 0.3f, 0.52f));
        }
    }
}

