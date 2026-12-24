using UnityEngine;

namespace Creation
{
    // Optional native target for testing bindings before Orion is installed.
    [DisallowMultipleComponent]
    public sealed class VisualParameterTarget : MonoBehaviour
    {
        [SerializeField] private Transform scaleTarget;
        [SerializeField] private Light lightTarget;
        private Vector3 initialScale;
        private float initialIntensity;

        private void Awake()
        {
            if (scaleTarget == null) scaleTarget = transform;
            initialScale = scaleTarget.localScale;
            if (lightTarget != null) initialIntensity = lightTarget.intensity;
        }

        public void SetScale(float multiplier)
        {
            if (scaleTarget != null) scaleTarget.localScale = initialScale * Mathf.Max(0f, multiplier);
        }

        public void SetIntensity(float intensity)
        {
            if (lightTarget != null) lightTarget.intensity = Mathf.Max(0f, intensity);
        }

        public void ResetScale()
        {
            if (scaleTarget != null) scaleTarget.localScale = initialScale;
        }

        public void ResetIntensity()
        {
            if (lightTarget != null) lightTarget.intensity = initialIntensity;
        }
    }
}
