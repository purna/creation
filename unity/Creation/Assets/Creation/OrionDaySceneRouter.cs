using System;
using UnityEngine;

namespace Creation
{
    // Bind imported, licensed Orion prefab instances in the Inspector. No vendor API dependency.
    [DisallowMultipleComponent]
    public sealed class OrionDaySceneRouter : MonoBehaviour
    {
        [Serializable] public sealed class DayScene
        {
            [Range(1, 6)] public int day = 1;
            public GameObject sceneRoot;
            public Transform cameraFocus;
        }
        [SerializeField] private DayScene[] scenes = Array.Empty<DayScene>();
        [SerializeField] private CreationCameraController sceneCamera;
        private int selectedDay;
        private DayScene active;

        private bool Valid(DayScene entry)
        {
            if (entry?.sceneRoot == null || entry.day < 1 || entry.day > 6 ||
                entry.sceneRoot.scene != gameObject.scene ||
                entry.sceneRoot == gameObject || transform.IsChildOf(entry.sceneRoot.transform) ||
                (sceneCamera != null && sceneCamera.transform.IsChildOf(entry.sceneRoot.transform))) return false;
            foreach (var other in scenes)
                if (other != null && other != entry && other.sceneRoot != null &&
                    (other.sceneRoot == entry.sceneRoot || other.sceneRoot.transform.IsChildOf(entry.sceneRoot.transform) ||
                     entry.sceneRoot.transform.IsChildOf(other.sceneRoot.transform))) return false;
            return true;
        }

        public bool SelectDay(int day)
        {
            if (day < 1 || day > 6) return false;
            if (selectedDay == day) return active != null;
            selectedDay = day;
            active = Array.Find(scenes, entry => Valid(entry) && entry.day == day);
            foreach (var entry in scenes)
                if (Valid(entry)) entry.sceneRoot.SetActive(entry == active);
            if (active != null && sceneCamera != null)
                sceneCamera.Focus(active.cameraFocus != null ? active.cameraFocus : active.sceneRoot.transform);
            return active != null;
        }

        [ContextMenu("Audit Orion day roots")]
        public void Audit()
        {
            for (var day = 1; day <= 6; day++)
            {
                var count = Array.FindAll(scenes, entry => Valid(entry) && entry.day == day).Length;
                if (count != 1) Debug.LogWarning("Creation: Day " + day + " needs one Orion root; found " + count, this);
                else Debug.Log("Creation: Day " + day + " Orion root configured", this);
            }
        }
    }
}

