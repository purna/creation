import { arity, type Node, type Edge } from '../model'
import { challengeDefinitions, evaluateDayGraphs } from './challengeGraphEngine'
import { earthRule, newEarthChallengeGraph, newEarthGraph, validateEarthChallenge } from './earthValidation'
import { newStarChallengeGraph } from './starGraph'

export type Level = 2 | 3
export type Graph = { nodes: Node[]; edges: Edge[] }
type Attempt = { key: string; at: number; passed: boolean; count: number; total: number }
type Course = { graphs: Record<string, Graph>; checked: Record<string,string>; stale: string[]; history: Attempt[] }
export type Session = { version: 1; courses: Record<Level, Course> }
export type Result = { id: string; title: string; state: 'unchecked' | 'stale' | 'failed' | 'passed'; reason: string; value?: number }
const master = 'd1-master'
const definitions = Array.from({ length: 6 }, (_, d) => challengeDefinitions(d))
const keys = [master, ...definitions.slice(1).flatMap(ds => ds.map(c => c.id))]
const dayOf = (key: string) => Number(key[1]) - 1
const empty = (): Course => ({ graphs: {}, checked: {}, stale: [], history: [] })
export const newSession = (): Session => ({ version: 1, courses: { 2: empty(), 3: empty() } })
export const operations = ['add', 'multiply', 'divide', 'sqrt', 'gravity', 'phase', 'flux', 'orbit', 'population', 'expression']
export const keyFor = (day: number, id?: string) => day === 0 ? master : id ?? definitions[day][0].id
export const starter = (key: string, level: Level) => key === master ? newStarChallengeGraph() : newEarthChallengeGraph(key, level)
export const getGraph = (s: Session, level: Level, key: string) => s.courses[level].graphs[key] ?? starter(key, level)
export function fingerprint(g: Graph) {
  return JSON.stringify({
    nodes: g.nodes.map(n => [n.id,n.kind,n.op,n.value,n.expression,n.unit]).sort((a,b) => String(a[0]).localeCompare(String(b[0]))),
    edges: g.edges.map(e => [e.from,e.to,e.slot]).sort((a,b) => JSON.stringify(a).localeCompare(JSON.stringify(b))),
  })
}
function validate(key: string, level: Level, g: Graph): Result[] {
  const defs = key === master ? definitions[0] : definitions[dayOf(key)].filter(c => c.id === key)
  if (g.nodes.some(n => n.kind === 'number' && !Number.isFinite(n.value)))
    return defs.map(c => ({ ...c, state: 'failed', reason: 'Enter finite numerical inputs' }))
  if (key === master) {
    const day = evaluateDayGraphs(0, g, level)
    return day.challenges.map((c, i) => ({
      ...c,
      state: c.state === 'passed' && (i !== day.challenges.length - 1 || day.complete) ? 'passed' : 'failed',
      reason: i === day.challenges.length - 1 && !day.complete
        ? c.reason + ' · Complete the master graph and final output.' : c.reason,
    }))
  }
  const result = validateEarthChallenge(key, g, level)
  return defs.map(c => ({ ...c, state: result.passed ? 'passed' : 'failed', reason: result.reason, value: result.value }))
}
export function progress(s: Session, level: Level) {
  const c = s.courses[level]
  let unlocked = true
  return definitions.map((defs, day) => {
    const results: Result[] = (day === 0 ? [master] : defs.map(d => d.id)).flatMap(key => {
      const g = getGraph(s, level, key)
      if (c.checked[key] === fingerprint(g)) return validate(key, level, g)
      return (key === master ? defs : defs.filter(d => d.id === key)).map(d => ({
        ...d, state: c.stale.includes(key) ? 'stale' as const : 'unchecked' as const,
        reason: c.stale.includes(key) ? 'Earlier work changed; reassess this graph.' : 'Not yet assessed.',
      }))
    })
    const count = results.filter(r => r.state === 'passed').length
    const complete = unlocked && results.length > 0 && count === results.length
    const status = { day, unlocked, complete, count, total: results.length, results }
    unlocked = complete
    return status
  })
}
function update(s: Session, level: Level, c: Course): Session {
  return { ...s, courses: { ...s.courses, [level]: c } }
}
function dependent(key: string, upstream: string, visited = new Set<string>()): boolean {
  if (key === upstream) return true
  if (visited.has(key)) return false
  visited.add(key)
  return definitions[dayOf(key)]?.find(c => c.id === key)?.dependsOn.some(id => dependent(id, upstream, visited)) ?? false
}
export function editGraph(s: Session, level: Level, key: string, g: Graph) {
  if (!keys.includes(key) || !progress(s,level)[dayOf(key)].unlocked || fingerprint(getGraph(s,level,key)) === fingerprint(g)) return s
  const c = s.courses[level], checked = { ...c.checked }, stale = new Set(c.stale)
  for (const id of Object.keys(checked))
    if (id === key || dayOf(id) > dayOf(key) || dependent(id,key)) {
      delete checked[id]
      stale.add(id)
    }
  return update(s,level,{ ...c, graphs: { ...c.graphs, [key]: g }, checked, stale: [...stale] })
}
export function assess(s: Session, level: Level, key: string) {
  if (!keys.includes(key) || !progress(s,level)[dayOf(key)].unlocked) return s
  const c = s.courses[level], g = getGraph(s,level,key), results = validate(key,level,g)
  const count = results.filter(r => r.state === 'passed').length
  return update(s,level,{ ...c, checked: { ...c.checked, [key]: fingerprint(g) }, stale: c.stale.filter(id => id !== key),
    history: [...c.history, { key, at: Date.now(), passed: count === results.length, count, total: results.length }].slice(-500) })
}

export function addNode(g: Graph, key: string, id: 'a' | 'b' | 'calc', op = 'add'): Graph {
  if (key === master || (id === 'calc' && !operations.includes(op))) return g
  if (id !== 'calc' && g.nodes.some(n => n.id === id)) return g
  const template = id === 'calc' ? newEarthGraph(key,3) : newEarthChallengeGraph(key,2)
  const n = template.nodes.find(n => n.id === id)
  if (!n) return g
  return { nodes: [...g.nodes.filter(x => x.id !== id), id === 'calc' ? { ...n, op, label: op, expression: op === 'expression' ? '' : undefined } : n],
    edges: g.edges.filter(e => e.from !== id && e.to !== id) }
}

// Rebuild current trusted node definitions; ignore stored pass flags and revalidate on restore.
function restoreGraph(key: string, level: Level, raw: any): Graph | null {
  if (!raw || !Array.isArray(raw.nodes) || !Array.isArray(raw.edges) || raw.edges.length > 256) return null
  const base = key === master ? newStarChallengeGraph() : newEarthGraph(key,level)
  if (raw.nodes.length > base.nodes.length) return null
  const nodes: Node[] = []
  for (const saved of raw.nodes) {
    const n = base.nodes.find(x => x.id === saved?.id)
    if (!n || saved.kind !== n.kind || nodes.some(x => x.id === n.id)) return null
    if (n.kind === 'number') {
      if (saved.value !== null && (typeof saved.value !== 'number' || !Number.isFinite(saved.value))) return null
      nodes.push({ ...n, value: saved.value === null ? NaN : saved.value })
    } else if (key !== master && level === 3 && n.id === 'calc') {
      if (!operations.includes(saved.op) || (saved.op === 'expression' && (typeof saved.expression !== 'string' || saved.expression.length > 256))) return null
      nodes.push({ ...n, op: saved.op, label: saved.op, expression: saved.op === 'expression' ? saved.expression : undefined })
    } else nodes.push(n)
  }
  if (base.nodes.some(n => !(key !== master && level === 3 && ['a','b','calc'].includes(n.id)) && !nodes.some(x => x.id === n.id))) return null
  const edges: Edge[] = []
  for (const edge of raw.edges) {
    const from = nodes.find(n => n.id === edge?.from), to = nodes.find(n => n.id === edge?.to)
    const count = to?.kind === 'output' ? 1 : to?.kind === 'formula' ? arity[to.op] ?? 0 : 0
    if (!from || !to || from.id === to.id || from.kind === 'output' || !Number.isInteger(edge.slot) || edge.slot < 0 ||
        edge.slot >= count || edges.some(e => e.to === to.id && e.slot === edge.slot)) return null
    edges.push({ from: from.id, to: to.id, slot: edge.slot })
  }
  return { nodes, edges }
}
export function decodeSession(json: string): Session | null {
  try {
    const raw = JSON.parse(json)
    if (raw?.version !== 1 || !raw.courses) return null
    const s = newSession()
    for (const level of [2,3] as const) {
      const c = raw.courses[level], target = s.courses[level]
      if (!c?.graphs || !c.checked || !Array.isArray(c.stale) || !Array.isArray(c.history)) return null
      for (const [key,g] of Object.entries(c.graphs)) {
        if (!keys.includes(key) || (key !== master && !earthRule(key))) return null
        const restored = restoreGraph(key,level,g)
        if (!restored) return null
        target.graphs[key] = restored
      }
      for (const key of keys)
        if (typeof c.checked[key] === 'string' && c.checked[key] === fingerprint(getGraph(s,level,key)))
          target.checked[key] = c.checked[key]
      target.stale = keys.filter(k => c.stale.includes(k) && !target.checked[k])
      target.history = c.history.filter((a: any) => a && keys.includes(a.key) && typeof a.passed === 'boolean' &&
        Number.isFinite(a.at) && Number.isInteger(a.count) && Number.isInteger(a.total) && a.total > 0 && a.total <= 7 && a.count >= 0 && a.count <= a.total).slice(-500)
    }
    return s
  } catch { return null }
}

