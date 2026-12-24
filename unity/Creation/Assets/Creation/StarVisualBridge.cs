using UnityEngine;
using UnityEngine.Events;
using UnityEngine.Scripting;

namespace Creation
{
    [Preserve]
    [DisallowMultipleComponent]
    public sealed class StarVisualBridge : MonoBehaviour
    {
        [SerializeField] private UnityEvent onStable = new UnityEvent();
        [SerializeField] private UnityEvent onUnstable = new UnityEvent();

        // OneJS calls this after running the shared star validator.
        [Preserve]
        public static bool TryPlayResult(bool stable)
        {
            var bridge = FindFirstObjectByType<StarVisualBridge>();
            if (bridge == null)
                return false;

            var visual = stable ? bridge.onStable : bridge.onUnstable;
            if (visual.GetPersistentEventCount() == 0)
                return false;

            visual.Invoke();
            return true;
        }
    }
}
