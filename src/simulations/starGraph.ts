import { evaluate, type Node, type Edge } from '../model'
import { validateStar, type StarInput, STAR_SOLVER } from './star'
import { checkSolutionRange } from './solutionRanges'
export const GRAPH_SOLVER = STAR_SOLVER + '-graph-v3'
export const STAR_FIELDS = ['mass', 'radius', 'hydrogen', 'coreMK', 'luminosity'] as const
type Field = (typeof STAR_FIELDS)[number]
const inputLabels: Record<Field, string> = {
  mass: 'Stellar mass (M☉)',
  radius: 'Stellar radius (R☉)',
  hydrogen: 'Hydrogen fraction (0–1)',
  coreMK: 'Core temperature (million K)',
  luminosity: 'Radiated luminosity (L☉)',
}
const formulas = [
  { id: 'gravity', op: 'star-gravity', label: 'Gravity: 274M/R²', inputs: ['mass', 'radius'] },
  { id: 'pressure', op: 'star-pressure', label: 'Compression: M²/R⁴', inputs: ['mass', 'radius'] },
  {
    id: 'core',
    op: 'star-core',
    label: 'Core pressure: MT/(15.7R³)',
    inputs: ['mass', 'coreMK', 'radius'],
  },
  {
    id: 'fusion',
    op: 'star-fusion',
    label: 'Fusion: M²/R³ × (X/0.7)² × (T/15.7)⁴',
    inputs: ['mass', 'radius', 'hydrogen', 'coreMK'],
  },
  { id: 'hydro', op: 'star-hydro', label: 'Hydrostatic residual', inputs: ['pressure', 'core'] },
  {
    id: 'thermal',
    op: 'star-thermal',
    label: 'Thermal residual',
    inputs: ['fusion', 'luminosity'],
  },
  { id: 'stable', op: 'star-stable', label: 'Stability integration', inputs: ['hydro', 'thermal'] },
] as const
export function newStarGraph(): { nodes: Node[]; edges: Edge[] } {
  const values: Record<Field, number> = {
    mass: 1,
    radius: 1,
    hydrogen: 0.7,
    coreMK: 15.7,
    luminosity: 1,
  }
  const nodes: Node[] = [
    ...STAR_FIELDS.map((id, i) => ({
      id,
      kind: 'number' as const,
      op: 'constant',
      label: inputLabels[id],
      x: 20,
      y: 20 + i * 112,
      value: values[id],
      unit:
        id === 'mass'
          ? 'M☉'
          : id === 'radius'
            ? 'R☉'
            : id === 'coreMK'
              ? 'MK'
              : id === 'luminosity'
                ? 'L☉'
                : 'fraction',
    })),
    ...formulas.map((f, i) => ({
      id: f.id,
      kind: 'formula' as const,
      op: f.op,
      label: f.label,
      x: 315 + (i >= 4 ? 280 : 0),
      y: 20 + (i % 4) * 130,
      unit: (
        {
          gravity: 'm/s²',
          pressure: 'relative pressure',
          core: 'relative pressure',
          fusion: 'L☉',
          hydro: 'dimensionless',
          thermal: 'dimensionless',
          stable: 'dimensionless',
        } as Record<string, string>
      )[f.id],
    })),
    {
      id: 'out',
      kind: 'output' as const,
      op: 'display',
      label: 'Stable star result',
      x: 875,
      y: 170,
    },
  ]
  return { nodes, edges: [] }
}
export function graphStarInput(nodes: Node[]): StarInput | null {
  const obj = {} as StarInput
  for (const field of STAR_FIELDS) {
    const n = nodes.find(n => n.id === field && n.kind === 'number' && n.op === 'constant')
    if (!n || typeof n.value !== 'number' || !Number.isFinite(n.value)) return null
    obj[field] = n.value
  }
  return obj
}
export function checkStarGraph(nodes: Node[], edges: Edge[]) {
  const input = graphStarInput(nodes)
  const evaluated = evaluate(nodes, edges)
  const physics = input ? validateStar(input) : null
  const connected = new Set<string>()
  const partialValues: Record<string, number> = { ...evaluated.values }
  const actual = Object.fromEntries(formulas.map(f => [f.id, false])) as Record<string, boolean>
  for (const f of formulas) {
    const n = nodes.find(n => n.id === f.id && n.kind === 'formula' && n.op === f.op)
    if (!n) continue
    const ok = f.inputs.every(
      (source, slot) =>
        edges.some(e => e.to === f.id && e.slot === slot && e.from === source) &&
        nodes.find(n => n.id === source)?.unit ===
          (
            {
              mass: 'M☉',
              radius: 'R☉',
              hydrogen: 'fraction',
              coreMK: 'MK',
              luminosity: 'L☉',
              gravity: 'm/s²',
              pressure: 'relative pressure',
              core: 'relative pressure',
              fusion: 'L☉',
              hydro: 'dimensionless',
              thermal: 'dimensionless',
            } as Record<string, string>
          )[source],
    )
    const probe = evaluate(
      nodes,
      edges.filter(e => e.to !== 'out').concat({ from: f.id, to: 'out', slot: 0 }),
    )
    if (
      Number.isFinite(probe.result) &&
      ok &&
      f.inputs.every(s => STAR_FIELDS.includes(s as Field) || connected.has(s))
    )
      partialValues[f.id] = probe.result!
    if (
      ok &&
      f.inputs.every(s => STAR_FIELDS.includes(s as Field) || connected.has(s)) &&
      Number.isFinite(probe.result)
    ) {
      connected.add(f.id)
      actual[f.id] = true
    }
  }
  const checks =
    physics?.checks.map((c, i) => {
      const needed = [
        ['gravity', 'pressure'],
        ['gravity'],
        ['pressure', 'core'],
        ['fusion'],
        ['hydro'],
        ['thermal'],
        ['stable'],
      ][i]
      const range = checkSolutionRange(c.id, partialValues, input)
      const linked = needed.every(k => actual[k])
      return {
        ...c,
        passed: c.passed && linked && range.passed,
        detail:
          c.detail +
          (linked ? '' : ' · connect required formula inputs') +
          (range.passed ? '' : ' · ' + range.reason),
      }
    }) ?? []
  const outConnected = edges.some(e => e.from === 'stable' && e.to === 'out' && e.slot === 0)
  const required = [
    ...formulas.flatMap(f => f.inputs.map((from, slot) => ({ from, to: f.id, slot }))),
    { from: 'stable', to: 'out', slot: 0 },
  ]
  const exactWiring = required.every(
    r =>
      edges.filter(e => e.to === r.to && e.slot === r.slot).length === 1 &&
      edges.some(e => e.from === r.from && e.to === r.to && e.slot === r.slot),
  )
  const complete =
    !!input &&
    exactWiring &&
    connected.size === formulas.length &&
    checks.length === 7 &&
    checks.every(c => c.passed) &&
    outConnected &&
    Number.isFinite(evaluated.result) &&
    evaluated.errors.length === 0
  return {
    input,
    checks,
    complete,
    values: evaluated.values,
    errors: evaluated.errors,
    connected: actual,
    solverVersion: GRAPH_SOLVER,
  }
}
export const STAR_FORMULAS = formulas

export function newStarChallengeGraph() {
  const g = newStarGraph()
  g.nodes.find(n => n.id === 'coreMK')!.value = 9
  g.nodes.find(n => n.id === 'luminosity')!.value = 1.6
  return g
}

/** Hard: assess stability under independent measurement perturbations.
 * Easy uses the ordinary one-zone graph and its seven checks. */
export function checkStarGraphAtLevel(nodes: Node[], edges: Edge[], level: 2 | 3 = 2) {
  const base = checkStarGraph(nodes, edges)
  if (level === 2 || !base.complete || !base.input)
    return {
      ...base,
      robustness: level === 2 ? undefined : { passed: false, scenarios: 0, maxResidual: Infinity },
    }
  let scenarios = 0,
    maxResidual = 0
  for (const field of STAR_FIELDS)
    for (const factor of [0.995, 1.005]) {
      const modified = nodes.map(n =>
        n.id === field ? { ...n, value: Number(n.value) * factor } : n,
      )
      const input = graphStarInput(modified)
      if (!input)
        return {
          ...base,
          complete: false,
          robustness: { passed: false, scenarios, maxResidual: Infinity },
        }
      const result = validateStar(input)
      scenarios++
      maxResidual = Math.max(maxResidual, result.hydroResidual, result.thermalResidual)
      if (!result.stable)
        return { ...base, complete: false, robustness: { passed: false, scenarios, maxResidual } }
    }
  return { ...base, robustness: { passed: true, scenarios, maxResidual } }
}
