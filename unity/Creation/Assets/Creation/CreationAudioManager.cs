using UnityEngine;

namespace Creation
{
    [DisallowMultipleComponent]
    public sealed class CreationAudioManager : MonoBehaviour
    {
        [SerializeField] private AudioSource ambienceSource;
        [SerializeField] private AudioSource feedbackSource;
        [SerializeField] private AudioClip[] dayAmbience = new AudioClip[6];
        [SerializeField] private AudioClip passCue;
        [SerializeField] private AudioClip retryCue;
        private int currentDay;

        private void Awake()
        {
            Prepare(ambienceSource, true);
            if (feedbackSource != ambienceSource) Prepare(feedbackSource, false);
        }
        private static void Prepare(AudioSource source, bool loop)
        {
            if (source == null) return;
            source.Stop();
            source.playOnAwake = false;
            source.spatialBlend = 0f;
            source.loop = loop;
        }
        private void Start() { if (currentDay == 0) SelectDay(1); }
        public void SelectDay(int day)
        {
            if (day < 1 || day > 6 || day == currentDay) return;
            currentDay = day;
            if (feedbackSource != null && feedbackSource != ambienceSource) feedbackSource.Stop();
            if (ambienceSource == null) return;
            ambienceSource.Stop();
            ambienceSource.clip = dayAmbience != null && day <= dayAmbience.Length ? dayAmbience[day - 1] : null;
            if (ambienceSource.clip != null) ambienceSource.Play();
        }
        public void PlayResult(bool passed)
        {
            var clip = passed ? passCue : retryCue;
            if (feedbackSource == null || feedbackSource == ambienceSource || clip == null) return;
            feedbackSource.Stop();
            feedbackSource.clip = clip;
            feedbackSource.Play();
        }
        private void OnDisable()
        {
            if (ambienceSource != null) ambienceSource.Stop();
            if (feedbackSource != null) feedbackSource.Stop();
            currentDay = 0;
        }
    }
}

