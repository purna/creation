using System;
using UnityEngine;

namespace Creation
{
    // Runs optional native visual roots alongside, not instead of, the existing Orion bindings.
    [DisallowMultipleComponent]
    public sealed class CreationManager : MonoBehaviour
    {
        [SerializeField] private CreationDayVisual[] days = Array.Empty<CreationDayVisual>();
        [SerializeField] private CreationCameraController sceneCamera;
        private CreationDayVisual active;
        private int selectedDay;
        private bool nativeHidden;

        public bool HasConfiguredVisuals => Array.Exists(days, visual => visual != null);

        public void Configure(CreationDayVisual[] visuals, CreationCameraController camera)
        {
            days = visuals ?? Array.Empty<CreationDayVisual>();
            sceneCamera = camera;
        }

        private void Start()
        {
            if (selectedDay == 0) LabSceneBridge.SelectDay(1);
        }

        public void SelectDay(int day, bool hideNative = false)
        {
            if (day < 1 || day > 6 || (selectedDay == day && nativeHidden == hideNative)) return;

            active?.Clear();
            selectedDay = day;
            nativeHidden = hideNative;
            active = hideNative ? null : Array.Find(days, visual => visual != null && visual.Day == day);
            foreach (var visual in days)
            {
                // Roots must be dedicated, sibling GameObjects, not the manager or the camera.
                if (visual != null && visual.gameObject != gameObject)
                    visual.gameObject.SetActive(visual == active);
            }
            if (active != null)
            {
                active.Clear();
                if (sceneCamera != null) sceneCamera.Focus(active.transform);
            }
        }

        public bool Apply(SimulationDataBridge.Snapshot data)
        {
            if (data == null) return false;
            if (selectedDay != data.day) LabSceneBridge.SelectDay(data.day);
            return active != null && active.Apply(data);
        }

        public void Clear() => active?.Clear();

        private void OnDisable() => Clear();
    }
}

