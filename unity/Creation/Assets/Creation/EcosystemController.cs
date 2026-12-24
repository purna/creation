using System;
using UnityEngine;

namespace Creation
{
    public sealed class EcosystemController : CreationDayVisual
    {
        public override int Day => 6;
        public GameObject[] populationMarkers = Array.Empty<GameObject>();
        public Renderer ground;

        protected override bool ApplyResult(SimulationDataBridge.Snapshot data)
        {
            if (!Output(data, "organisms", out var population) || population < 0 ||
                !Input(data, "capacity", "organisms", out var capacity) || capacity <= 0 ||
                populationMarkers.Length == 0) return false;
            // The markers encode population/capacity as an illustrative occupancy ratio.
            var count = Mathf.RoundToInt(Map(population / capacity, 0, 1, 0, populationMarkers.Length));
            SetCount(count);
            Paint(ground, Color.Lerp(new Color(0.55f, 0.4f, 0.21f), new Color(0.24f, 0.66f, 0.28f),
                Map(population / capacity, 0, 1, 0f, 1f)));
            return true;
        }

        private void SetCount(int count)
        {
            for (var i = 0; i < populationMarkers.Length; i++)
                if (populationMarkers[i] != null) populationMarkers[i].SetActive(i < count);
        }

        protected override void ResetVisual()
        {
            SetCount(0);
            Paint(ground, new Color(0.47f, 0.42f, 0.31f));
        }
    }
}
