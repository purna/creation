using System;
using System.Collections.Generic;
using UnityEngine;
using UnityEngine.Scripting;

namespace Creation
{
    [Preserve]
    public static class SimulationDataBridge
    {
        [Serializable]
        public sealed class Metric
        {
            public string id;
            public string role;
            public string unit;
            public double value;
        }

        [Serializable]
        public sealed class Snapshot
        {
            public int version;
            public int day;
            public int level;
            public bool passed;
            public Metric[] metrics;
        }

        // OneJS uses a JSON string to avoid JS/CLR collection conversion differences.
        [Preserve]
        public static bool Publish(string json)
        {
            if (!Application.isPlaying || string.IsNullOrEmpty(json) || json.Length > 65536)
                return false;

            Snapshot data;
            try { data = JsonUtility.FromJson<Snapshot>(json); }
            catch (ArgumentException) { return false; }

            if (data == null || data.version != 1 || data.day < 1 || data.day > 6 ||
                (data.level != 2 && data.level != 3) || data.metrics == null || data.metrics.Length > 256)
                return false;

            var keys = new HashSet<string>(StringComparer.Ordinal);
            foreach (var metric in data.metrics)
            {
                if (metric == null || string.IsNullOrEmpty(metric.id) ||
                    (metric.role != "input" && metric.role != "output") || metric.unit == null ||
                    double.IsNaN(metric.value) || double.IsInfinity(metric.value) ||
                    !keys.Add(metric.role + ":" + metric.id))
                    return false;
            }

            var controller = UnityEngine.Object.FindFirstObjectByType<OrionSceneController>();
            var mapped = controller != null && controller.Apply(data);
            var manager = UnityEngine.Object.FindFirstObjectByType<CreationManager>();
            var nativeApplied = manager != null && manager.Apply(data);
            return mapped || nativeApplied;
        }

        [Preserve]
        public static void Clear()
        {
            if (!Application.isPlaying) return;
            var controller = UnityEngine.Object.FindFirstObjectByType<OrionSceneController>();
            if (controller != null) controller.Clear();
            var manager = UnityEngine.Object.FindFirstObjectByType<CreationManager>();
            if (manager != null) manager.Clear();
        }
    }
}
