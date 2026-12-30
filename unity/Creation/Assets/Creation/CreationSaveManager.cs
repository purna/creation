using System;
using System.IO;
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

        private static string AssessmentPath => Path.Combine(Application.persistentDataPath, "creation-assessment-v1.json");

        [Preserve]
        public static bool SaveAssessment(string json)
        {
            if (!Application.isPlaying || string.IsNullOrEmpty(json) || json.Length > 1048576) return false;
            var temp = AssessmentPath + ".tmp";
            try
            {
                Directory.CreateDirectory(Application.persistentDataPath);
                File.WriteAllText(temp, json);
                if (File.Exists(AssessmentPath)) File.Replace(temp, AssessmentPath, null);
                else File.Move(temp, AssessmentPath);
                return true;
            }
            catch (Exception ex)
            {
                Debug.LogWarning("Creation assessment save failed: " + ex.GetType().Name);
                return false;
            }
        }

        [Preserve]
        public static string LoadAssessment()
        {
            if (!Application.isPlaying) return "";
            try
            {
                if (!File.Exists(AssessmentPath) || new FileInfo(AssessmentPath).Length > 4194304) return "";
                var json = File.ReadAllText(AssessmentPath);
                return json.Length <= 1048576 ? json : "";
            }
            catch (Exception ex)
            {
                Debug.LogWarning("Creation assessment restore failed: " + ex.GetType().Name);
                return "";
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

