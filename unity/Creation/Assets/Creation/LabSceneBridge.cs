using System;
using UnityEngine;
using UnityEngine.Events;
using UnityEngine.Scripting;

namespace Creation
{
    [Preserve]
    [DisallowMultipleComponent]
    public sealed class LabSceneBridge : MonoBehaviour
    {
        [Serializable]
        private sealed class LabVisuals
        {
            [SerializeField, Range(1, 6)] private int day = 1;
            [SerializeField] private UnityEvent onEnter = new UnityEvent();
            [SerializeField] private UnityEvent onExit = new UnityEvent();
            [SerializeField] private UnityEvent onPass = new UnityEvent();
            [SerializeField] private UnityEvent onRetry = new UnityEvent();

            public int Day => day;
            public void Enter() => onEnter.Invoke();
            public void Exit() => onExit.Invoke();

            public bool TryPlay(bool passed)
            {
                var effect = passed ? onPass : onRetry;
                if (effect.GetPersistentEventCount() == 0)
                    return false;

                effect.Invoke();
                return true;
            }
        }

        [SerializeField] private LabVisuals[] labs = Array.Empty<LabVisuals>();
        private LabVisuals currentLab;

        // The OneJS UI passes human-readable day numbers, 1 through 6.
        [Preserve]
        public static void SelectDay(int day)
        {
            if (!Application.isPlaying || day < 1 || day > 6)
                return;

            var router = FindFirstObjectByType<OrionDaySceneRouter>();
            var orionActive = router != null && router.SelectDay(day);
            var manager = FindFirstObjectByType<CreationManager>();
            if (manager != null) manager.SelectDay(day, orionActive);
            var audio = FindFirstObjectByType<CreationAudioManager>();
            if (audio != null) audio.SelectDay(day);
            var bridge = FindFirstObjectByType<LabSceneBridge>();
            if (bridge != null)
                bridge.ShowDay(day);
        }

        [Preserve]
        public static bool TryPlayResult(int day, bool passed)
        {
            if (!Application.isPlaying || day < 1 || day > 6)
                return false;

            SelectDay(day);
            var audio = FindFirstObjectByType<CreationAudioManager>();
            if (audio != null) audio.PlayResult(passed);
            var bridge = FindFirstObjectByType<LabSceneBridge>();
            if (bridge != null)
            {
                bridge.ShowDay(day);
                if (bridge.currentLab?.TryPlay(passed) == true)
                    return true;
            }

            return day == 1 && StarVisualBridge.TryPlayResult(passed);
        }

        private void ShowDay(int day)
        {
            var next = Array.Find(labs, lab => lab != null && lab.Day == day);
            if (next == currentLab)
                return;

            currentLab?.Exit();
            currentLab = next;
            currentLab?.Enter();
        }
    }
}

