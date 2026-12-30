import { Button, Label, View } from 'onejs-react'
import { useState } from 'react'

export function SettingsPanel() {
  const [open, setOpen] = useState(false)
  const [volume, setVolume] = useState(1)
  const [muted, setMuted] = useState(false)
  const [reduced, setReduced] = useState(false)
  const playing = () => CS.UnityEngine.Application.isPlaying
  function toggle() {
    if (playing()) {
      setVolume(CS.Creation.CreationSettings.GetVolume())
      setMuted(CS.Creation.CreationSettings.GetMuted())
      setReduced(CS.Creation.CreationSettings.GetReducedMotion())
    }
    setOpen(!open)
  }
  function changeVolume(delta: number) {
    if (!playing()) return
    const next = Math.max(0, Math.min(1, volume + delta))
    CS.Creation.CreationSettings.SetVolume(next)
    setVolume(next)
  }
  return <View>
    <Button text={open ? 'Close settings' : 'Settings'} onClick={toggle} />
    {open && <View style={{ padding: 8, backgroundColor: '#182944' }}>
      <Label text={'Master volume: ' + Math.round(volume * 100) + '%'} style={{ color: '#e3edff' }} />
      <View style={{ flexDirection: 'row', flexWrap: 'wrap' }}>
        <Button text="Volume −" onClick={() => changeVolume(-0.1)} />
        <Button text="Volume +" onClick={() => changeVolume(0.1)} />
        <Button text={muted ? 'Unmute' : 'Mute'} onClick={() => {
          if (!playing()) return
          CS.Creation.CreationSettings.SetMuted(!muted); setMuted(!muted)
        }} />
        <Button text={reduced ? 'Reduced motion: on' : 'Reduced motion: off'} onClick={() => {
          if (!playing()) return
          CS.Creation.CreationSettings.SetReducedMotion(!reduced); setReduced(!reduced)
        }} />
      </View>
    </View>}
  </View>
}

