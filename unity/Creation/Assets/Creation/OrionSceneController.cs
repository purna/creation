using System;
using UnityEngine;
using UnityEngine.Events;

namespace Creation
{
    // Vendor-neutral binding layer: assign licensed Orion or native Unity methods in the Inspector.
    [DisallowMultipleComponent]
    public sealed class OrionSceneController : MonoBehaviour
    {
        [Serializable]
        private sealed class Binding
        {
            [Range(1, 6)] public int day = 1;
            public string metricId = "radius";
            public string role = "input";
            public string unit = "R☉";
            public bool requirePass = true;
            public double sourceMin = 0.5;
            public double sourceMax = 2.0;
            public float visualMin = 0.5f;
            public float visualMax = 2f;
            public UnityEvent<float> onValue = new UnityEvent<float>();
            public UnityEvent onClear = new UnityEvent();
            [NonSerialized] public bool active;

            public bool Apply(SimulationDataBridge.Snapshot data)
            {
                if (day != data.day || (requirePass && !data.passed) ||
                    !(sourceMax > sourceMin) || double.IsInfinity(sourceMin) || double.IsInfinity(sourceMax) ||
                    double.IsInfinity(sourceMax - sourceMin) ||
                    float.IsNaN(visualMin) || float.IsNaN(visualMax) ||
                    float.IsInfinity(visualMin) || float.IsInfinity(visualMax))
                {
                    Clear();
                    return false;
                }
                var metric = Array.Find(data.metrics, m =>
                    m.id == metricId && m.role == role && m.unit == unit);
                if (metric == null || onValue.GetPersistentEventCount() == 0)
                {
                    Clear();
                    return false;
                }
                var clamped = Math.Max(sourceMin, Math.Min(sourceMax, metric.value));
                var t = (clamped - sourceMin) / (sourceMax - sourceMin);
                var value = (float)((1 - t) * visualMin + t * visualMax);
                active = true;
                onValue.Invoke(value);
                return true;
            }

            public void Clear()
            {
                if (!active) return;
                active = false;
                onClear.Invoke();
            }
        }

        [SerializeField] private Binding[] bindings = Array.Empty<Binding>();

        public bool Apply(SimulationDataBridge.Snapshot data)
        {
            var applied = false;
            foreach (var binding in bindings)
                if (binding != null) applied |= binding.Apply(data);
            return applied;
        }

        public void Clear()
        {
            foreach (var binding in bindings)
                binding?.Clear();
        }

        private void OnDisable() => Clear();
    }
}
