using UnityEngine;
using UnityEngine.Scripting;

namespace Creation
{
    // Button-driven orbit controls avoid conflict with OneJS graph dragging and touch UI.
    [Preserve]
    [DisallowMultipleComponent]
    [RequireComponent(typeof(Camera))]
    public sealed class CreationCameraController : MonoBehaviour
    {
        [SerializeField] private float defaultDistance = 9f;
        [SerializeField] private float minDistance = 3f;
        [SerializeField] private float maxDistance = 24f;
        [SerializeField] private float defaultYaw = 0f;
        [SerializeField] private float defaultPitch = 18f;
        private Transform focus;
        private float yaw, pitch, distance;
        private Camera cameraComponent;
        [SerializeField] private bool reserveLabPanel = true;
        private Rect originalViewport;
        private bool viewportCaptured;

        public void Focus(Transform target)
        {
            if (target == null) return;
            focus = target;
            ResetView();
        }

        public void ResetView()
        {
            if (focus == null) return;
            yaw = defaultYaw;
            pitch = Mathf.Clamp(defaultPitch, -75f, 75f);
            distance = Mathf.Clamp(defaultDistance, Mathf.Max(0.1f, minDistance),
                Mathf.Max(Mathf.Max(0.1f, minDistance), maxDistance));
            UpdateView();
        }

        private void UpdateView()
        {
            if (focus == null) return;
            var rotation = Quaternion.Euler(pitch, yaw, 0f);
            transform.SetPositionAndRotation(focus.position + rotation * Vector3.back * distance, rotation);
            if (cameraComponent == null) cameraComponent = GetComponent<Camera>();
            if (cameraComponent.orthographic) cameraComponent.orthographicSize = distance * 0.5f;
            UpdateViewport();
        }

        private void UpdateViewport()
        {
            if (!reserveLabPanel)
            {
                RestoreViewport();
                return;
            }
            if (cameraComponent == null || focus == null) return;
            if (!viewportCaptured)
            {
                originalViewport = cameraComponent.rect;
                viewportCaptured = true;
            }
            // OneJS's desktop lab panel is at most 530 UI units; keep at least 40% for the scene.
            var reserved = Mathf.Min(0.6f, 530f / Mathf.Max(1, Screen.width));
            var viewport = new Rect(reserved, 0, 1f - reserved, 1f);
            if (cameraComponent.rect != viewport) cameraComponent.rect = viewport;
        }

        private void LateUpdate()
        {
            if (focus != null) UpdateViewport();
        }

        private void OnDisable() => RestoreViewport();

        private void RestoreViewport()
        {
            if (viewportCaptured && cameraComponent != null) cameraComponent.rect = originalViewport;
            viewportCaptured = false;
        }

        [Preserve]
        public static bool Nudge(float yawDelta, float pitchDelta)
        {
            var controller = FindFirstObjectByType<CreationCameraController>();
            if (!Application.isPlaying || controller == null || controller.focus == null ||
                (float.IsNaN(yawDelta) || float.IsInfinity(yawDelta)) || (float.IsNaN(pitchDelta) || float.IsInfinity(pitchDelta))) return false;
            controller.yaw = Mathf.Repeat(controller.yaw + Mathf.Clamp(yawDelta, -45f, 45f), 360f);
            controller.pitch = Mathf.Clamp(controller.pitch + Mathf.Clamp(pitchDelta, -45f, 45f), -75f, 75f);
            controller.UpdateView();
            return true;
        }

        [Preserve]
        public static bool Zoom(float multiplier)
        {
            var controller = FindFirstObjectByType<CreationCameraController>();
            if (!Application.isPlaying || controller == null || controller.focus == null ||
                (float.IsNaN(multiplier) || float.IsInfinity(multiplier)) || multiplier <= 0f) return false;
            var minimum = Mathf.Max(0.1f, controller.minDistance);
            controller.distance = Mathf.Clamp(controller.distance * multiplier, minimum,
                Mathf.Max(minimum, controller.maxDistance));
            controller.UpdateView();
            return true;
        }

        [Preserve]
        public static bool ResetCamera()
        {
            var controller = FindFirstObjectByType<CreationCameraController>();
            if (!Application.isPlaying || controller == null || controller.focus == null) return false;
            controller.ResetView();
            return true;
        }
    }
}
