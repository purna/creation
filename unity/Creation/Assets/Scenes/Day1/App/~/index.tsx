import { Button, Label, render, ScrollView, TextField, View } from 'onejs-react'
import { useEffect, useState } from 'react'
import { AssessmentWorkspace } from './AssessmentWorkspace'
import { SettingsPanel } from './SettingsPanel'
import { newSession } from '../../../../../../../src/simulations/nativeAssessment'
import { evaluate, stages, type Edge, type Node } from '../../../../../../../src/model'
import {
  labCheck,
  labPreset,
  labSpec,
  type Preset,
} from '../../../../../../../src/simulations/dayLabs'
import { makeDay1Demo } from '../../../../../../../src/simulations/demoPresets'
import {
  checkStarGraphAtLevel,
  newStarChallengeGraph,
  STAR_FORMULAS,
} from '../../../../../../../src/simulations/starGraph'

import { makeSnapshot, encodeSession, decodeSession, type Graph } from './nativeSession'

type Slot = Pick<Edge, 'to' | 'slot'>
type Feedback = { passed: boolean; summary: string; details: string[] }

const dayNames = ['Light', 'Sky & Water', 'Land', 'Sun & Moon', 'Sea & Sky', 'Living World']
const presets: [Preset, string][] = [
  ['working', 'Working'],
  ['nearly', 'Near miss'],
  ['broken', 'Broken'],
]
const ink = '#e3edff'
const muted = '#b6cae6'
const button = { minHeight: 34, marginBottom: 4 }
const wrap = { whiteSpace: 'normal' as const, color: muted }
const row = { flexDirection: 'row' as const, flexWrap: 'wrap' as const }
const card = { backgroundColor: '#182944', padding: 10, marginBottom: 8 }
const selectedButton = { ...button, backgroundColor: '#355783', color: '#ffffff' }

function starter(day: number): Graph {
  return day === 0 ? newStarChallengeGraph() : { nodes: stages[day].nodes, edges: [] }
}

function inputCount(day: number, graph: Graph, node: Node) {
  if (node.kind === 'output') return 1
  if (day === 0) return STAR_FORMULAS.find(formula => formula.id === node.id)?.inputs.length ?? 0
  return graph.nodes.filter(input => input.kind === 'number').length
}

function validate(day: number, graph: Graph, level: 2 | 3): Feedback {
  if (graph.nodes.some(node => node.kind === 'number' && !Number.isFinite(node.value))) {
    return { passed: false, summary: 'Enter a valid number in every input.', details: [] }
  }
  if (day !== 0) {
    const result = labCheck(day, graph.nodes, graph.edges)
    return {
      passed: result.passed,
      summary: result.reason,
      details: Number.isFinite(result.value) ? [`Output: ${result.value?.toPrecision(4)}`] : [],
    }
  }
  const result = checkStarGraphAtLevel(graph.nodes, graph.edges, level)
  const details = result.checks.map(
    check => `${check.passed ? 'Pass' : 'Review'} · ${check.detail}`,
  )
  if (result.robustness) {
    details.push(
      result.robustness.passed
        ? `A Level robustness passed across ${result.robustness.scenarios} scenarios.`
        : 'A Level requires a stable graph under measurement variation.',
    )
  }
  return {
    passed: result.complete,
    summary: result.complete
      ? 'Stable star graph'
      : 'Review the graph connections and star checks.',
    details: [...result.errors, ...details],
  }
}

function LabWorkspace() {
  const [assessmentMode, setAssessmentMode] = useState(false)
  const [assessmentSession, setAssessmentSession] = useState(newSession)
  const [day, setDay] = useState(0)
  const [level, setLevel] = useState<2 | 3>(2)
  const [graphs, setGraphs] = useState<Graph[]>(() => dayNames.map((_, index) => starter(index)))
  const [slot, selectSlot] = useState<Slot | null>(null)
  const [feedback, setFeedback] = useState<Feedback | null>(null)
  const [sceneMessage, setSceneMessage] = useState('')
  const [saveMessage, setSaveMessage] = useState('')
  const [cameraMessage, setCameraMessage] = useState('')
  const graph = graphs[day]
  const spec = labSpec(day)

  useEffect(() => {
    if (CS.UnityEngine.Application.isPlaying) CS.Creation.LabSceneBridge.SelectDay(day + 1)
  }, [day])

  function clearResult() {
    setFeedback(null)
    setSceneMessage('')
    setCameraMessage('')
    if (CS.UnityEngine.Application.isPlaying) CS.Creation.SimulationDataBridge.Clear()
  }

  function updateGraph(next: Graph) {
    setGraphs(current => current.map((entry, index) => (day === index ? next : entry)))
    clearResult()
  }

  function resetGraph(next: Graph) {
    updateGraph(next)
    selectSlot(null)
  }

  function changeValue(node: Node, raw: string) {
    const value = raw.trim() ? Number(raw) : NaN
    updateGraph({
      ...graph,
      nodes: graph.nodes.map(input => (input.id === node.id ? { ...input, value } : input)),
      drafts: { ...graph.drafts, [node.id]: raw },
    })
  }

  function connect(from?: string) {
    if (!slot) return
    const edges = graph.edges.filter(edge => edge.to !== slot.to || edge.slot !== slot.slot)
    if (from) edges.push({ ...slot, from })
    updateGraph({ ...graph, edges })
    selectSlot(null)
  }

  function play(feedback: Feedback) {
    if (!CS.UnityEngine.Application.isPlaying) return
    const calculated = graph.nodes.filter(n => n.kind === 'number').every(n => Number.isFinite(n.value))
      ? evaluate(graph.nodes, graph.edges).values : {}
    const snapshot = makeSnapshot(day, level, graph, feedback.passed, calculated)
    CS.Creation.LabSceneBridge.SelectDay(day + 1)
    const mapped = CS.Creation.SimulationDataBridge.Publish(JSON.stringify(snapshot))
    const played = CS.Creation.LabSceneBridge.TryPlayResult(day + 1, feedback.passed)
    setSceneMessage(played || mapped ? '' : 'No visual is configured for this result.')
  }

  function cameraAction(action: () => boolean) {
    if (!CS.UnityEngine.Application.isPlaying) return
    if (!action()) setCameraMessage('No native camera focus is configured.')
    else setCameraMessage('')
  }

  function save() {
    if (!CS.UnityEngine.Application.isPlaying) return
    setSaveMessage(CS.Creation.CreationSaveManager.Save(encodeSession(day, level, graphs))
      ? 'Starter labs saved on this device.' : 'Could not save starter labs.')
  }

  function restore() {
    if (!CS.UnityEngine.Application.isPlaying) return
    const json = CS.Creation.CreationSaveManager.Load()
    const session = json ? decodeSession(json, starter, inputCount) : null
    if (!session) {
      setSaveMessage('No compatible saved starter labs found.')
      return
    }
    clearResult()
    selectSlot(null)
    setDay(session.day)
    setLevel(session.level)
    setGraphs(session.graphs)
    setSaveMessage('Starter labs restored. Run a new check to update visuals.')
  }

  if (assessmentMode) return <AssessmentWorkspace session={assessmentSession} setSession={setAssessmentSession} back={() => {
    setAssessmentMode(false)
    clearResult()
    if (CS.UnityEngine.Application.isPlaying) CS.Creation.LabSceneBridge.SelectDay(day + 1)
  }} />

  return (
    <View style={{ flexGrow: 1, alignItems: 'flex-start' }}>
      <View style={{ width: '100%', maxWidth: 530, flexGrow: 1, backgroundColor: '#101c33' }}>
        <View style={{ padding: 12, backgroundColor: '#172946' }}>
          <Label text="Creation · Lab workspace" style={{ fontSize: 24, color: ink }} />
          <Button text="Assessment mode" style={button} onClick={() => { clearResult(); setAssessmentMode(true) }} />
          <SettingsPanel />
          <View style={row}>
            <Button text="Save labs" style={button} onClick={save} />
            <Button text="Restore labs" style={button} onClick={restore} />
          </View>
          {saveMessage && <Label text={saveMessage} style={wrap} />}
          <View style={row}>
            <Button text="Orbit left" style={button} onClick={() => cameraAction(() => CS.Creation.CreationCameraController.Nudge(-20, 0))} />
            <Button text="Orbit right" style={button} onClick={() => cameraAction(() => CS.Creation.CreationCameraController.Nudge(20, 0))} />
            <Button text="Tilt up" style={button} onClick={() => cameraAction(() => CS.Creation.CreationCameraController.Nudge(0, 15))} />
            <Button text="Tilt down" style={button} onClick={() => cameraAction(() => CS.Creation.CreationCameraController.Nudge(0, -15))} />
            <Button text="Zoom in" style={button} onClick={() => cameraAction(() => CS.Creation.CreationCameraController.Zoom(0.8))} />
            <Button text="Zoom out" style={button} onClick={() => cameraAction(() => CS.Creation.CreationCameraController.Zoom(1.25))} />
            <Button text="Reset view" style={button} onClick={() => cameraAction(() => CS.Creation.CreationCameraController.ResetCamera())} />
          </View>
          {cameraMessage && <Label text={cameraMessage} style={wrap} />}
          <View style={row}>
            {dayNames.map((name, index) => (
              <Button
                key={name}
                text={`${index + 1} · ${name}`}
                style={index === day ? selectedButton : button}
                onClick={() => {
                  setDay(index)
                  selectSlot(null)
                  clearResult()
                }}
              />
            ))}
          </View>
        </View>
        <ScrollView style={{ flexGrow: 1, flexShrink: 1 }}>
          <View style={{ padding: 12 }}>
            <Label
              text={spec?.title ?? 'Build a stable star'}
              style={{ fontSize: 20, color: ink }}
            />
            <Label
              text={
                spec?.concept ??
                'Connect the stellar equations and balance fusion with radiated luminosity.'
              }
              style={wrap}
            />
            {spec && <Label text={`Target: ${spec.target}`} style={wrap} />}
            {day === 0 && (
              <View style={row}>
                {([2, 3] as const).map(course => (
                  <Button
                    key={course}
                    text={course === 2 ? 'GCSE' : 'A Level'}
                    style={course === level ? selectedButton : button}
                    onClick={() => {
                      setLevel(course)
                      clearResult()
                    }}
                  />
                ))}
              </View>
            )}
            <View style={row}>
              <Button text="Reset lab" style={button} onClick={() => resetGraph(starter(day))} />
              {presets.map(([preset, label]) => (
                <Button
                  key={preset}
                  text={label}
                  style={button}
                  onClick={() =>
                    resetGraph(
                      day === 0 ? makeDay1Demo(preset) : labPreset(day, stages[day], preset),
                    )
                  }
                />
              ))}
            </View>

            <Button
              text="Run check"
              style={button}
              onClick={() => {
                const result = validate(day, graph, level)
                setFeedback(result)
                play(result)
              }}
            />
            {feedback && (
              <View style={card}>
                <Label
                  text={feedback.summary}
                  style={{ ...wrap, color: feedback.passed ? '#9df3ca' : '#ffd0a3' }}
                />
                {feedback.details.map((detail, index) => (
                  <Label key={index} text={detail} style={wrap} />
                ))}
                <Button text="Replay visual" style={button} onClick={() => play(feedback)} />
                {sceneMessage && <Label text={sceneMessage} style={wrap} />}
              </View>
            )}

            <Label text="Inputs" style={{ color: ink, fontSize: 17 }} />
            <View style={card}>
              {graph.nodes
                .filter(node => node.kind === 'number')
                .map(node => (
                  <View key={node.id} style={{ marginBottom: 8 }}>
                    <Label text={node.label} style={wrap} />
                    <TextField
                      value={graph.drafts?.[node.id] ?? String(node.value ?? '')}
                      onChange={event => changeValue(node, event.value)}
                      style={{ minHeight: 34 }}
                    />
                  </View>
                ))}
            </View>

            <Label text="Connections" style={{ color: ink, fontSize: 17 }} />
            <Label
              text="Select an input on a formula or output, then choose its source."
              style={wrap}
            />
            {graph.nodes
              .filter(node => node.kind === 'formula' || node.kind === 'output')
              .map(node => (
                <View key={node.id} style={card}>
                  <Label text={node.label} style={{ ...wrap, color: ink }} />
                  {Array.from({ length: inputCount(day, graph, node) }, (_, index) => {
                    const edge = graph.edges.find(
                      item => item.to === node.id && item.slot === index,
                    )
                    const source = graph.nodes.find(item => item.id === edge?.from)
                    const active = slot?.to === node.id && slot.slot === index
                    return (
                      <View key={index}>
                        <Button
                          text={`Input ${index + 1} · ${source?.label ?? 'Unconnected'}`}
                          style={active ? selectedButton : button}
                          onClick={() => selectSlot(active ? null : { to: node.id, slot: index })}
                        />
                        {active && (
                          <View style={{ paddingLeft: 12 }}>
                            {graph.nodes
                              .filter(
                                candidate =>
                                  candidate.id !== node.id && candidate.kind !== 'output',
                              )
                              .map(candidate => (
                                <Button
                                  key={candidate.id}
                                  text={candidate.label}
                                  style={candidate.id === source?.id ? selectedButton : button}
                                  onClick={() => connect(candidate.id)}
                                />
                              ))}
                            {edge && (
                              <Button text="Disconnect" style={button} onClick={() => connect()} />
                            )}
                          </View>
                        )}
                      </View>
                    )
                  })}
                </View>
              ))}
          </View>
        </ScrollView>
      </View>
    </View>
  )
}

render(<LabWorkspace />, __root)

