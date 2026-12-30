import { Button, Label, ScrollView, TextField, View } from 'onejs-react'
import { useEffect, useState } from 'react'
import { arity, evaluate, type Edge } from '../../../../../../../src/model'
import { challengeDefinitions } from '../../../../../../../src/simulations/challengeGraphEngine'
import { earthRule } from '../../../../../../../src/simulations/earthValidation'
import { addNode, assess, decodeSession, editGraph, getGraph, keyFor, operations, progress, starter,
  type Graph, type Level, type Session } from '../../../../../../../src/simulations/nativeAssessment'
import { makeSnapshot } from './nativeSession'
import { SettingsPanel } from './SettingsPanel'

const text = { color: '#e3edff', whiteSpace: 'normal' as const }
const row = { flexDirection: 'row' as const, flexWrap: 'wrap' as const }
const card = { padding: 10, marginBottom: 8, backgroundColor: '#182944' }
export function AssessmentWorkspace({ session, setSession, back }: {
  session: Session; setSession: (s: Session) => void; back: () => void
}) {
  const [level,setLevel] = useState<Level>(2)
  const [day,setDay] = useState(0)
  const [id,setId] = useState('')
  const [slot,setSlot] = useState<Pick<Edge,'to'|'slot'> | null>(null)
  const [drafts,setDrafts] = useState<Record<string,string>>({})
  const [notice,setNotice] = useState('')
  const status = progress(session,level)
  const key = keyFor(day, id || undefined)
  const graph = getGraph(session,level,key)
  const rule = day > 0 ? earthRule(key) : undefined
  const playing = () => CS.UnityEngine.Application.isPlaying
  function clearVisual() { if (playing()) CS.Creation.SimulationDataBridge.Clear() }
  useEffect(() => {
    clearVisual()
    if (playing()) CS.Creation.LabSceneBridge.SelectDay(day + 1)
  },[day,level])
  function selectDay(d: number) {
    if (!status[d].unlocked) { setNotice('Complete all earlier days first.'); return }
    setDay(d); setId(''); setSlot(null); setDrafts({}); setNotice('')
  }
  function update(next: Graph) {
    clearVisual()
    setSession(editGraph(session,level,key,next))
  }
  function check() {
    const next = assess(session,level,key)
    setSession(next)
    const result = progress(next,level)[day]
    setNotice(result.complete ? 'Day complete. The next day is unlocked.' : 'Assessment recorded. Review the results below.')
    if (playing()) {
      if (day === 0 && graph.nodes.every(n => n.kind !== 'number' || Number.isFinite(n.value))) {
        const snapshot = makeSnapshot(day,level,graph,result.complete,evaluate(graph.nodes,graph.edges).values)
        CS.Creation.SimulationDataBridge.Publish(JSON.stringify(snapshot))
      }
      // A partial challenge pass must not trigger the whole-day success animation.
      if (result.complete) CS.Creation.LabSceneBridge.TryPlayResult(day + 1,true)
    }
  }
  function save() {
    if (playing()) setNotice(CS.Creation.CreationSaveManager.SaveAssessment(JSON.stringify(session)) ? 'Assessment saved locally.' : 'Save failed.')
  }
  function restore() {
    if (!playing()) return
    const restored = decodeSession(CS.Creation.CreationSaveManager.LoadAssessment())
    if (!restored) { setNotice('No compatible assessment save.'); return }
    clearVisual(); setSession(restored); setDay(0); setId(''); setSlot(null); setDrafts({}); setNotice('Assessment restored and revalidated.')
  }
  return <View style={{ flexGrow: 1, alignItems: 'flex-start' }}>
    <View style={{ width: '100%', maxWidth: 530, flexGrow: 1, backgroundColor: '#101c33' }}>
      <View style={card}>
        <Label text="Creation · Assessment" style={{ ...text, fontSize: 23 }} />
        <View style={row}>
          <Button text="Explore labs" onClick={back} />
          <Button text="Save assessment" onClick={save} />
          <Button text="Restore assessment" onClick={restore} />
        </View>
        <SettingsPanel />
        <Label text={'Course: ' + (level === 2 ? 'GCSE' : 'A Level')} style={text} />
        <View style={row}>
          {([2,3] as const).map(l => <Button key={l} text={l === 2 ? 'GCSE' : 'A Level'} onClick={() => {
            clearVisual(); setLevel(l); setDay(0); setId(''); setSlot(null); setDrafts({}); setNotice('')
          }} />)}
        </View>
        <Label text={status.reduce((n,d) => n + (d.unlocked ? d.count : 0),0) + '/65 validated · ' + session.courses[level].history.length + ' recorded attempts'} style={text} />
        <View style={row}>
          {status.map(d => <Button key={d.day} text={'Day ' + (d.day+1) + (d.unlocked ? ' · ' + d.count + '/' + d.total : ' · Locked')} onClick={() => selectDay(d.day)} />)}
        </View>
      </View>
      <ScrollView style={{ flexGrow: 1, flexShrink: 1 }}>
        <View style={{ padding: 10 }}>
          {notice && <Label text={notice} style={text} />}
          <Label text={day === 0 ? 'Day 1 · Master stellar graph' : 'Choose a challenge'} style={{ ...text, fontSize: 18 }} />
          {day > 0 && <View style={card}>
            {challengeDefinitions(day).map(c => <Button key={c.id}
              text={c.title + ' · ' + (status[day].results.find(r => r.id === c.id)?.state ?? 'unchecked')}
              onClick={() => { setId(c.id); setSlot(null); setDrafts({}); setNotice(''); clearVisual() }} />)}
          </View>}
          {rule && <View style={card}>
            <Label text={challengeDefinitions(day).find(c => c.id === key)?.title ?? key} style={text} />
            <Label text={rule.description ?? 'Compute the required classroom result.'} style={text} />
            <Label text={'Equation: ' + (rule.expression ?? rule.op) + ' · Target: ' + rule.min + '–' + rule.max + ' ' + (rule.unit ?? '')} style={text} />
            {level === 3 && <View>
              <Label text="Add inputs and choose your own formula. Enter the expression if required." style={text} />
              <View style={row}>
                {(['a','b'] as const).filter(n => !graph.nodes.some(x => x.id === n)).map(n => <Button key={n} text={'Add input ' + n.toUpperCase()} onClick={() => update(addNode(graph,key,n))} />)}
                {operations.map(op => <Button key={op} text={'Formula: ' + op} onClick={() => { update(addNode(graph,key,'calc',op)); setSlot(null) }} />)}
              </View>
            </View>}
          </View>}
          <Button text="Reset this graph" onClick={() => { update(starter(key,level)); setDrafts({}); setSlot(null) }} />
          {graph.nodes.filter(n => n.kind === 'number').map(n => <View key={n.id} style={card}>
            <Label text={n.label} style={text} />
            <TextField value={drafts[n.id] ?? (Number.isFinite(n.value) ? String(n.value) : '')} onChange={e => {
              const raw = e.value
              setDrafts({ ...drafts, [n.id]: raw })
              update({ ...graph, nodes: graph.nodes.map(x => x.id === n.id ? { ...x, value: raw.trim() ? Number(raw) : NaN } : x) })
            }} />
          </View>)}
          {graph.nodes.filter(n => n.kind === 'formula' || n.kind === 'output').map(n => <View key={n.id} style={card}>
            <Label text={n.label} style={text} />
            {level === 3 && day > 0 && n.op === 'expression' && <TextField value={n.expression ?? ''} onChange={e => update({ ...graph,nodes: graph.nodes.map(x => x.id === n.id ? { ...x, expression: e.value } : x) })} />}
            {Array.from({length:n.kind === 'output' ? 1 : arity[n.op] ?? 0},(_,i) => {
              const edge = graph.edges.find(e => e.to === n.id && e.slot === i)
              return <View key={i}>
                <Button text={'Input ' + (i+1) + ' · ' + (edge?.from ?? 'Unconnected')} onClick={() => setSlot({to:n.id,slot:i})} />
                {slot?.to === n.id && slot.slot === i && <View>
                  {graph.nodes.filter(x => x.id !== n.id && x.kind !== 'output').map(x => <Button key={x.id} text={x.label} onClick={() => {
                    update({ ...graph, edges: [...graph.edges.filter(e => e.to !== n.id || e.slot !== i), {from:x.id,to:n.id,slot:i}] });setSlot(null)
                  }} />)}
                  <Button text="Disconnect" onClick={() => { update({ ...graph,edges:graph.edges.filter(e => e.to !== n.id || e.slot !== i) });setSlot(null) }} />
                </View>}
              </View>
            })}
          </View>)}
          <Button text="Run assessment" onClick={check} />
          {status[day].results.filter(r => day === 0 || r.id === key).map(r => <View key={r.id} style={card}>
            <Label text={r.title + ' · ' + r.state} style={{ ...text, color: r.state === 'passed' ? '#9df3ca' : '#e3edff' }} />
            <Label text={r.reason} style={text} />
            {typeof r.value === 'number' && Number.isFinite(r.value) && <Label text={'Result: ' + r.value.toPrecision(5)} style={text} />}
          </View>)}
        </View>
      </ScrollView>
    </View>
  </View>
}

