using UnityEngine;

namespace Creation
{
    public sealed class OrbitalSystemController : CreationDayVisual
    {
        public override int Day => 4;
        public Transform orbitPivot;
        public Transform planet;
        public Renderer sunRenderer;
        public Renderer planetRenderer;
        private float angularSpeed;

        protected override bool ApplyResult(SimulationDataBridge.Snapshot data)
        {
            if (!Output(data, "km/s", out var speed) || speed <= 0 ||
                !Input(data, "distance", "AU", out var distance) || distance <= 0 ||
                orbitPivot == null || planet == null) return false;
            var displayRadius = Map(distance, 0.2, 8, 1.2f, 3.4f);
            planet.localPosition = Vector3.right * displayRadius;
            // Compressed distance and speed for a readable animation, not real time.
            angularSpeed = Mathf.Clamp(Map(speed, 0, 60, 0f, 70f) / displayRadius, 1f, 60f);
            return true;
        }

        private void Update()
        {
            if (CreationSettings.ReducedMotion) return;
            if (orbitPivot != null && angularSpeed > 0f)
                orbitPivot.Rotate(Vector3.up, angularSpeed * Time.deltaTime, Space.Self);
        }

        protected override void ResetVisual()
        {
            angularSpeed = 0f;
            if (orbitPivot != null) orbitPivot.localRotation = Quaternion.identity;
            if (planet != null) planet.localPosition = Vector3.right * 2f;
            Paint(sunRenderer, new Color(1f, 0.65f, 0.19f));
            Paint(planetRenderer, new Color(0.16f, 0.52f, 0.86f));
        }
    }
}

