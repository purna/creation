using UnityEngine;
using UnityEngine.Scripting;

namespace Creation
{
    [Preserve]
    public static class CreationSettings
    {
        private const string Prefix = "creation.unity.settings.v1.";
        private static float volume = 1f;
        private static bool muted;
        public static bool ReducedMotion { get; private set; }

        [RuntimeInitializeOnLoadMethod(RuntimeInitializeLoadType.BeforeSceneLoad)]
        private static void Initialize()
        {
            volume = Mathf.Clamp01(PlayerPrefs.GetFloat(Prefix + "volume", 1f));
            if (float.IsNaN(volume)) volume = 1f;
            muted = PlayerPrefs.GetInt(Prefix + "muted", 0) == 1;
            ReducedMotion = PlayerPrefs.GetInt(Prefix + "reducedMotion", 0) == 1;
            Apply();
        }

        private static void Apply() => AudioListener.volume = muted ? 0f : volume;
        [Preserve] public static float GetVolume() => volume;
        [Preserve] public static bool GetMuted() => muted;
        [Preserve] public static bool GetReducedMotion() => ReducedMotion;

        [Preserve]
        public static void SetVolume(float value)
        {
            if (!Application.isPlaying || float.IsNaN(value) || float.IsInfinity(value)) return;
            volume = Mathf.Clamp01(value);
            Apply();
            PlayerPrefs.SetFloat(Prefix + "volume", volume);
            PlayerPrefs.Save();
        }

        [Preserve]
        public static void SetMuted(bool value)
        {
            if (!Application.isPlaying) return;
            muted = value;
            Apply();
            PlayerPrefs.SetInt(Prefix + "muted", muted ? 1 : 0);
            PlayerPrefs.Save();
        }

        [Preserve]
        public static void SetReducedMotion(bool value)
        {
            if (!Application.isPlaying) return;
            ReducedMotion = value;
            PlayerPrefs.SetInt(Prefix + "reducedMotion", value ? 1 : 0);
            PlayerPrefs.Save();
        }
    }
}

