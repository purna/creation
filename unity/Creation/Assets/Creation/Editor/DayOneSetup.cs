using System.IO;
using OneJS;
using UnityEditor;
using UnityEditor.SceneManagement;
using UnityEngine;
using UnityEngine.SceneManagement;

namespace Creation.Editor
{
    internal static class DayOneSetup
    {
        private const string ScenePath = "Assets/Scenes/Day1.unity";

        [MenuItem("Creation/Open Day 1 Preview")]
        private static void OpenPreview()
        {
            if (EditorSceneManager.SaveCurrentModifiedScenesIfUserWantsTo())
                CreatePreview();
        }

        // Also callable in batch mode before OneJS.Editor.ProjectSetup.Initialize.
        public static void CreatePreview()
        {
            var exists = File.Exists(ScenePath);
            var scene = exists
                ? EditorSceneManager.OpenScene(ScenePath)
                : EditorSceneManager.NewScene(NewSceneSetup.EmptyScene, NewSceneMode.Single);

            if (!exists)
            {
                var camera = new GameObject("Main Camera", typeof(Camera), typeof(AudioListener))
                    .GetComponent<Camera>();
                camera.tag = "MainCamera";
                camera.transform.position = new Vector3(0, 0, -10);
                camera.clearFlags = CameraClearFlags.SolidColor;
                camera.backgroundColor = new Color(0.025f, 0.035f, 0.08f);
            }

            var changed = !exists;
            if (FindInScene<LabSceneBridge>(scene) == null)
            {
                var legacyBridge = FindInScene<StarVisualBridge>(scene);
                var target = legacyBridge != null ? legacyBridge.gameObject : new GameObject("Lab Visuals");
                target.AddComponent<LabSceneBridge>();
                changed = true;
            }

            if (FindInScene<OrionSceneController>(scene) == null)
            {
                FindInScene<LabSceneBridge>(scene).gameObject.AddComponent<OrionSceneController>();
                changed = true;
            }

            if (FindInScene<OrionDaySceneRouter>(scene) == null)
            {
                FindInScene<LabSceneBridge>(scene).gameObject.AddComponent<OrionDaySceneRouter>();
                changed = true;
            }

            if (FindInScene<CreationAudioManager>(scene) == null)
            {
                FindInScene<LabSceneBridge>(scene).gameObject.AddComponent<CreationAudioManager>();
                changed = true;
            }

            if (FindInScene<JSRunner>(scene) == null)
            {
                var app = System.Array.Find(scene.GetRootGameObjects(), root => root.name == "App");
                (app ?? new GameObject("App")).AddComponent<JSRunner>();
                changed = true;
            }

            if (changed && !EditorSceneManager.SaveScene(scene, ScenePath))
                throw new IOException("Could not save " + ScenePath);
        }

        private static T FindInScene<T>(Scene scene) where T : Component
        {
            foreach (var root in scene.GetRootGameObjects())
            {
                var component = root.GetComponentInChildren<T>(true);
                if (component != null)
                    return component;
            }

            return null;
        }
    }
}

