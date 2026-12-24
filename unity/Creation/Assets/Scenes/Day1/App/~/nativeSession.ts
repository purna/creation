import type { Edge, Node } from '../../../../../../../src/model'

export type Graph = { nodes: Node[]; edges: Edge[]; drafts?: Record<string, string> }
type Metric = { id: string; role: 'input' | 'output'; unit: string; value: number }
const outputUnits = ['dimensionless', 'phase code', 'm/s²', 'km/s', 'W/m²', 'organisms']

export function makeSnapshot(day: number, level: 2 | 3, graph: Graph, passed: boolean,
  calculated: Record<string, number>) {
  const metrics: Metric[] = []
  const validInputs = graph.nodes.filter(n => n.kind === 'number').every(n => Number.isFinite(n.value))
  for (const node of graph.nodes) {
    const input = node.kind === 'number'
    const value = input ? node.value : validInputs ? calculated[node.id] : undefined
    if (typeof value !== 'number' || !Number.isFinite(value)) continue
    metrics.push({
      id: node.id, role: input ? 'input' : 'output',
      unit: node.unit ?? ((node.id === 'out' || node.id === 'calc') ? outputUnits[day] : ''),
      value,
    })
  }
  return { version: 1, day: day + 1, level, passed, metrics }
}

export function encodeSession(day: number, level: 2 | 3, graphs: Graph[]) {
  return JSON.stringify({
    version: 1, day, level,
    graphs: graphs.map(graph => ({
      inputs: graph.nodes.filter(n => n.kind === 'number').map(n => ({
        id: n.id, raw: graph.drafts?.[n.id] ?? String(n.value ?? ''),
      })),
      edges: graph.edges,
    })),
  })
}

// Restore only editable fields into trusted, current starter definitions.
export function decodeSession(json: string, starter: (day: number) => Graph,
  inputCount: (day: number, graph: Graph, node: Node) => number):
    { day: number; level: 2 | 3; graphs: Graph[] } | null {
  try {
    const data = JSON.parse(json)
    if (!data || data.version !== 1 || !Number.isInteger(data.day) || data.day < 0 ||
      data.day > 5 || (data.level !== 2 && data.level !== 3) ||
      !Array.isArray(data.graphs) || data.graphs.length !== 6) return null
    const graphs: Graph[] = []
    for (let day = 0; day < 6; day++) {
      const base = starter(day)
      const saved = data.graphs[day]
      if (!saved || !Array.isArray(saved.inputs) || !Array.isArray(saved.edges)) return null
      const numbers = base.nodes.filter(n => n.kind === 'number')
      if (saved.inputs.length !== numbers.length || saved.edges.length > 256) return null
      const drafts: Record<string, string> = {}
      for (const input of saved.inputs) {
        if (!input || typeof input.id !== 'string' || typeof input.raw !== 'string' ||
          input.raw.length > 256 || !numbers.some(n => n.id === input.id) ||
          Object.prototype.hasOwnProperty.call(drafts, input.id)) return null
        drafts[input.id] = input.raw
      }
      const edges: Edge[] = []
      for (const edge of saved.edges) {
        if (!edge || typeof edge.from !== 'string' || typeof edge.to !== 'string' ||
          !Number.isInteger(edge.slot) || edge.slot < 0) return null
        const source = base.nodes.find(n => n.id === edge.from)
        const target = base.nodes.find(n => n.id === edge.to)
        if (!source || !target || source.id === target.id || source.kind === 'output' ||
          (target.kind !== 'output' && target.kind !== 'formula') ||
          edge.slot >= inputCount(day, base, target) ||
          edges.some(e => e.to === edge.to && e.slot === edge.slot)) return null
        edges.push({ from: source.id, to: target.id, slot: edge.slot })
      }
      graphs.push({
        nodes: base.nodes.map(n => n.kind === 'number' ?
          { ...n, value: drafts[n.id].trim() ? Number(drafts[n.id]) : NaN } : { ...n }),
        edges, drafts,
      })
    }
    return { day: data.day, level: data.level, graphs }
  } catch { return null }
}
