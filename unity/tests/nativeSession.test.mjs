import test from 'node:test'
import assert from 'node:assert/strict'
import { makeSnapshot, encodeSession, decodeSession } from '../Creation/Assets/Scenes/Day1/App/~/nativeSession.ts'

const starter = () => ({
  nodes: [
    { id: 'mass', kind: 'number', op: 'constant', value: 1, unit: 'M☉' },
    { id: 'calc', kind: 'formula', op: 'gravity' },
    { id: 'out', kind: 'output', op: 'display' },
  ],
  edges: [],
})
const arity = () => 1
const graphs = () => Array.from({ length: 6 }, starter)

test('snapshot preserves finite inputs, computed values and units with a one-based day', () => {
  const payload = makeSnapshot(2, 3, starter(), true, { calc: 9.81, out: 9.81 })
  assert.equal(payload.day, 3)
  assert.equal(payload.level, 3)
  assert.deepEqual(payload.metrics, [
    { id: 'mass', role: 'input', unit: 'M☉', value: 1 },
    { id: 'calc', role: 'output', unit: 'm/s²', value: 9.81 },
    { id: 'out', role: 'output', unit: 'm/s²', value: 9.81 },
  ])
})
test('snapshot omits nonfinite values and calculated outputs when inputs are invalid', () => {
  const graph = starter()
  graph.nodes[0].value = NaN
  assert.deepEqual(makeSnapshot(0, 2, graph, false, { out: 0 }).metrics, [])
  assert.equal(makeSnapshot(0, 2, starter(), false, { out: Infinity }).metrics.length, 1)
})
test('session round-trips all six labs, level, selected day and invalid drafts', () => {
  const labs = graphs()
  labs[0].drafts = { mass: 'not a number' }
  labs[0].nodes[0].value = NaN
  labs[1].nodes[0].value = 2.5
  labs[1].edges = [{ from: 'mass', to: 'calc', slot: 0 }, { from: 'calc', to: 'out', slot: 0 }]
  const restored = decodeSession(encodeSession(2, 3, labs), starter, arity)
  assert.equal(restored.day, 2)
  assert.equal(restored.level, 3)
  assert.equal(restored.graphs.length, 6)
  assert.equal(restored.graphs[0].drafts.mass, 'not a number')
  assert.ok(Number.isNaN(restored.graphs[0].nodes[0].value))
  assert.equal(restored.graphs[1].nodes[0].value, 2.5)
  assert.deepEqual(restored.graphs[1].edges, labs[1].edges)
})
test('malformed save, unsupported version, invalid edge, duplicate slot and unknown input are rejected', () => {
  assert.equal(decodeSession('{', starter, arity), null)
  for (const mutate of [
    data => { data.version = 2 },
    data => { data.graphs[0].edges = [{ from: 'unknown', to: 'out', slot: 0 }] },
    data => { data.graphs[0].edges = Array(2).fill({ from: 'mass', to: 'calc', slot: 0 }) },
    data => { data.graphs[0].inputs[0].id = 'unknown' },
    data => { data.graphs[0].edges = [{ from: 'mass', to: 'calc', slot: 5 }] },
  ]) {
    const payload = JSON.parse(encodeSession(0, 2, graphs()))
    mutate(payload)
    assert.equal(decodeSession(JSON.stringify(payload), starter, arity), null)
  }
})

test('all six native visual controllers receive the exact output units and day indexes', () => {
  const contracts = [
    ['radius', 'R☉', 'dimensionless', 0.03],
    ['pressure', 'atm', 'phase code', 1],
    ['radius', 'R⊕', 'm/s²', 9.81],
    ['distance', 'AU', 'km/s', 29.8],
    ['luminosity', 'L☉', 'W/m²', 1361],
    ['capacity', 'organisms', 'organisms', 950],
  ]
  for (const [day, [id, unit, outputUnit, value]] of contracts.entries()) {
    const graph = {
      nodes: [
        { id, kind: 'number', value: 1, unit },
        { id: 'out', kind: 'output' },
      ],
      edges: [],
    }
    const snapshot = makeSnapshot(day, 2, graph, false, { out: value })
    assert.equal(snapshot.day, day + 1)
    assert.equal(snapshot.passed, false)
    assert.deepEqual(snapshot.metrics, [
      { id, role: 'input', unit, value: 1 },
      { id: 'out', role: 'output', unit: outputUnit, value },
    ])
    const disconnected = makeSnapshot(day, 2, graph, false, {})
    assert.equal(disconnected.metrics.length, 1)
  }
})
