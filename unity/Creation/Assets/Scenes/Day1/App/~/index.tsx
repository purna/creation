import { Button, Label, render, View } from 'onejs-react'
import { useState } from 'react'
import {
  defaultStar,
  validateStar,
  type StarResult,
} from '../../../../../../../src/simulations/star'

const presets = [
  { label: 'Solar reference', input: defaultStar },
  { label: 'Cooler core', input: { ...defaultStar, coreMK: 12 } },
]

function StarPreview() {
  const [selected, setSelected] = useState(0)
  const [result, setResult] = useState<StarResult | null>(null)
  const [sceneMessage, setSceneMessage] = useState('')
  const preset = presets[selected]

  return (
    <View style={{ padding: 20, alignItems: 'flex-start' }}>
      <View style={{ padding: 16, backgroundColor: '#101c33', maxWidth: 400 }}>
        <Label text="Day 1 • Star lab preview" style={{ fontSize: 24, color: '#fff' }} />
        {presets.map((item, index) => (
          <Button
            key={item.label}
            text={item.label}
            onClick={() => {
              setSelected(index)
              setResult(null)
              setSceneMessage('')
            }}
          />
        ))}
        <Label
          text={`${preset.label} · Core ${preset.input.coreMK} million K`}
          style={{ color: '#cbdcf7', marginTop: 8 }}
        />
        <Button
          text="Run star check"
          onClick={() => {
            const current = validateStar(preset.input)
            setResult(current)
            if (CS.UnityEngine.Application.isPlaying) {
              const played = CS.Creation.StarVisualBridge.TryPlayResult(current.stable)
              setSceneMessage(played ? '' : 'Star Visuals is missing from this scene.')
            }
          }}
        />
        {result && (
          <View>
            <Label
              text={
                result.stable ? 'Stable in the classroom model' : 'Unstable in the classroom model'
              }
              style={{ color: result.stable ? '#9df3ca' : '#ffd0a3' }}
            />
            <Label
              text={`Thermal residual: ${(result.thermalResidual * 100).toFixed(1)}%`}
              style={{ color: '#cbdcf7' }}
            />
          </View>
        )}
        {sceneMessage && <Label text={sceneMessage} style={{ color: '#ffd0a3' }} />}
      </View>
    </View>
  )
}

render(<StarPreview />, __root)
