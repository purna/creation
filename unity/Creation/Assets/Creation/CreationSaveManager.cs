using System;
using UnityEngine;
using UnityEngine.Scripting;

namespace Creation
{
    // Separate preview-only slot; never writes web assessment evidence.
    [Preserve]
    public static class CreationSaveManager
    {
        private const string Key = "creation.unity.starter-labs.v1";
        private const int MaxLength = 131072;

        [Preserve]
        public static bool Save(string json)
        {
            if (!Application.isPlaying || string.IsNullOrEmpty(json) || json.Length > MaxLength)
                return false;
            try
            {
                PlayerPrefs.SetString(Key, json);
                PlayerPrefs.Save();
                return true;
            }
            catch (Exception ex)
            {
                Debug.LogWarning("Creation: could not save starter labs (" + ex.GetType().Name + ").");
                return false;
            }
        }

        [Preserve]
        public static string Load()
        {
            if (!Application.isPlaying) return "";
            try
            {
                var json = PlayerPrefs.GetString(Key, "");
                return json.Length <= MaxLength ? json : "";
            }
            catch (Exception ex)
            {
                Debug.LogWarning("Creation: could not load starter labs (" + ex.GetType().Name + ").");
                return "";
            }
        }
    }
}
