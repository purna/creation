using UnityEngine;
using UnityEngine.Playables;

namespace Creation
{
    [DisallowMultipleComponent]
    [RequireComponent(typeof(PlayableDirector))]
    public sealed class LabTimelinePlayback : MonoBehaviour
    {
        public void Replay()
        {
            var director = GetComponent<PlayableDirector>();
            if (director.playableAsset == null)
                return;

            director.Stop();
            director.time = 0;
            director.Play();
        }

        public void Stop()
        {
            GetComponent<PlayableDirector>().Stop();
        }
    }
}
