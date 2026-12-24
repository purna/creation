using System.Collections.Generic;
using UnityEditor;
using UnityEditor.SceneManagement;
using UnityEngine;
using UnityEngine.SceneManagement;

namespace Creation.Editor
{
    internal static class NativeLabPreviewSetup
    {
        [MenuItem("Creation/Add Native Lab Visuals to Open Scene")]
        private static void AddVisuals()
        {
            var scene = SceneManager.GetActiveScene();
            var bridge = Object.FindFirstObjectByType<LabSceneBridge>();
            var camera = Camera.main;
            if (bridge == null || bridge.gameObject.scene != scene || camera == null ||
                camera.gameObject.scene != scene)
            {
                EditorUtility.DisplayDialog("Creation", "Open the Day 1 preview first.", "OK");
                return;
            }
            var existing = Object.FindFirstObjectByType<CreationManager>();
            if (existing != null && (existing.gameObject.scene != scene || existing.HasConfiguredVisuals))
            {
                EditorUtility.DisplayDialog("Creation", "A Creation Manager already has configured day visuals.", "OK");
                return;
            }
            if (!EditorUtility.DisplayDialog("Creation",
                "Add optional schematic demo visuals and a preview light to this scene? Use a test copy if Orion effects are already configured. Existing objects and events will be retained.", "Add", "Cancel"))
                return;

            Undo.IncrementCurrentGroup();
            var undoGroup = Undo.GetCurrentGroup();
            Undo.SetCurrentGroupName("Add Creation native previews");
            var root = new GameObject("Creation Native Lab Visuals");

            var light = Child(root.transform, "Preview Light");
            light.transform.rotation = Quaternion.Euler(45f, -35f, 0f);
            var lamp = light.AddComponent<Light>();
            lamp.type = LightType.Directional;
            lamp.intensity = 1.1f;

            var visuals = new List<CreationDayVisual>();
            var day1 = Day<StarSimulationController>(root.transform, "Day 1 - Light");
            day1.star = Shape(day1.transform, "Star", PrimitiveType.Sphere, Vector3.zero, Vector3.one * 1.6f).transform;
            day1.starRenderer = day1.star.GetComponent<Renderer>();
            visuals.Add(day1);

            var day2 = Day<AtmosphereController>(root.transform, "Day 2 - Sky and Water");
            day2.water = Shape(day2.transform, "Water globe", PrimitiveType.Sphere, Vector3.zero, Vector3.one * 2f).GetComponent<Renderer>();
            day2.clouds = Child(day2.transform, "Cloud group").transform;
            day2.cloudRenderer = Shape(day2.clouds, "Cloud band", PrimitiveType.Sphere, new Vector3(0, 1.1f, 0),
                new Vector3(2f, 0.35f, 1.3f)).GetComponent<Renderer>();
            visuals.Add(day2);

            var day3 = Day<TerrainSimulationController>(root.transform, "Day 3 - Land");
            day3.planet = Shape(day3.transform, "Land globe", PrimitiveType.Sphere, Vector3.zero, Vector3.one * 2f).transform;
            day3.planetRenderer = day3.planet.GetComponent<Renderer>();
            day3.relief = Child(day3.transform, "Gravity indicator").transform;
            Shape(day3.relief, "Terrain marker", PrimitiveType.Cube, new Vector3(0, 1.1f, 0), new Vector3(0.6f, 0.7f, 0.6f));
            visuals.Add(day3);

            var day4 = Day<OrbitalSystemController>(root.transform, "Day 4 - Sun and Moon");
            day4.sunRenderer = Shape(day4.transform, "Sun", PrimitiveType.Sphere, Vector3.zero, Vector3.one * 1.4f).GetComponent<Renderer>();
            day4.orbitPivot = Child(day4.transform, "Orbit pivot").transform;
            day4.planet = Shape(day4.orbitPivot, "Planet", PrimitiveType.Sphere, Vector3.right * 2f, Vector3.one * 0.45f).transform;
            day4.planetRenderer = day4.planet.GetComponent<Renderer>();
            visuals.Add(day4);

            var day5 = Day<MarineAndBirdController>(root.transform, "Day 5 - Sea and Sky");
            day5.ocean = Shape(day5.transform, "Ocean", PrimitiveType.Sphere, Vector3.zero, Vector3.one * 1.9f).GetComponent<Renderer>();
            day5.marineGroup = Child(day5.transform, "Marine markers").transform;
            day5.birdGroup = Child(day5.transform, "Bird markers").transform;
            for (var i = 0; i < 5; i++)
            {
                var angle = i * Mathf.PI * 2f / 5f;
                var offset = new Vector3(Mathf.Cos(angle), 0, Mathf.Sin(angle));
                Shape(day5.marineGroup, "Marine marker " + (i + 1), PrimitiveType.Capsule,
                    offset * 1.3f + Vector3.down * 0.35f, new Vector3(0.22f, 0.15f, 0.22f));
                Shape(day5.birdGroup, "Bird marker " + (i + 1), PrimitiveType.Cube,
                    offset * 1.4f + Vector3.up * 0.9f, new Vector3(0.4f, 0.08f, 0.18f));
            }
            visuals.Add(day5);

            var day6 = Day<EcosystemController>(root.transform, "Day 6 - Living World");
            day6.ground = Shape(day6.transform, "Ground", PrimitiveType.Cylinder, Vector3.down * 0.3f,
                new Vector3(3.4f, 0.25f, 3.4f)).GetComponent<Renderer>();
            day6.populationMarkers = new GameObject[12];
            for (var i = 0; i < day6.populationMarkers.Length; i++)
            {
                var angle = i * Mathf.PI * 2f / day6.populationMarkers.Length;
                var offset = new Vector3(Mathf.Cos(angle), 0, Mathf.Sin(angle)) * 1.2f;
                day6.populationMarkers[i] = Shape(day6.transform, "Population marker " + (i + 1),
                    PrimitiveType.Capsule, offset + Vector3.up * 0.22f, new Vector3(0.22f, 0.35f, 0.22f));
                day6.populationMarkers[i].SetActive(false);
            }
            visuals.Add(day6);

            foreach (var visual in visuals) visual.gameObject.SetActive(visual.Day == 1);
            Undo.RegisterCreatedObjectUndo(root, "Add native preview root");

            var controller = camera.GetComponent<CreationCameraController>();
            if (controller == null) controller = Undo.AddComponent<CreationCameraController>(camera.gameObject);
            var manager = existing != null ? existing : Undo.AddComponent<CreationManager>(bridge.gameObject);
            Undo.RecordObject(manager, "Configure Creation native previews");
            manager.Configure(visuals.ToArray(), controller);
            EditorUtility.SetDirty(manager);
            EditorSceneManager.MarkSceneDirty(scene);
            Undo.CollapseUndoOperations(undoGroup);
            Selection.activeGameObject = root;
        }

        private static T Day<T>(Transform parent, string name) where T : CreationDayVisual
            => Child(parent, name).AddComponent<T>();

        private static GameObject Child(Transform parent, string name)
        {
            var child = new GameObject(name);
            child.transform.SetParent(parent, false);
            return child;
        }

        private static GameObject Shape(Transform parent, string name, PrimitiveType type,
            Vector3 position, Vector3 scale)
        {
            var shape = GameObject.CreatePrimitive(type);
            shape.name = name;
            shape.transform.SetParent(parent, false);
            shape.transform.localPosition = position;
            shape.transform.localScale = scale;
            var collider = shape.GetComponent<Collider>();
            if (collider != null) Object.DestroyImmediate(collider);
            return shape;
        }
    }
}
