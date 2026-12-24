using System;
using UnityEngine;

namespace Creation
{
    // Visualisation only: all educational calculations and pass criteria remain in TypeScript.
    public abstract class CreationDayVisual : MonoBehaviour
    {
        [SerializeField] private bool requirePassedCheck;
        public abstract int Day { get; }

        public bool Apply(SimulationDataBridge.Snapshot data)
        {
            ResetVisual();
            return data != null && data.day == Day && (!requirePassedCheck || data.passed)
                && ApplyResult(data);
        }

        public void Clear() => ResetVisual();

        protected abstract bool ApplyResult(SimulationDataBridge.Snapshot data);
        protected abstract void ResetVisual();

        protected static bool Input(SimulationDataBridge.Snapshot data, string id, string unit, out double value)
            => Metric(data, id, "input", unit, out value);

        protected static bool Output(SimulationDataBridge.Snapshot data, string unit, out double value)
            => Metric(data, "out", "output", unit, out value);

        private static bool Metric(SimulationDataBridge.Snapshot data, string id, string role,
            string unit, out double value)
        {
            value = 0;
            if (data?.metrics == null) return false;
            foreach (var metric in data.metrics)
            {
                if (metric == null || metric.id != id || metric.role != role || metric.unit != unit ||
                    double.IsInfinity(metric.value) || double.IsNaN(metric.value)) continue;
                value = metric.value;
                return true;
            }
            return false;
        }

        // Visual ranges are schematic and deliberately clamped, not physical scale.
        protected static float Map(double value, double min, double max, float low, float high)
        {
            if (double.IsNaN(value) || double.IsInfinity(value) || !(max > min)) return low;
            var t = (Math.Max(min, Math.Min(max, value)) - min) / (max - min);
            return (float)((1 - t) * low + t * high);
        }

        protected static void Paint(Renderer renderer, Color color)
        {
            if (renderer == null) return;
            var block = new MaterialPropertyBlock();
            renderer.GetPropertyBlock(block);
            block.SetColor("_BaseColor", color); // URP Lit
            block.SetColor("_Color", color); // Built-in material fallback
            renderer.SetPropertyBlock(block);
        }
    }
}
