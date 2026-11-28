import { describe, it, expect } from 'vitest'
import { newStarGraph } from '../simulations/starGraph'
import { makeDay1Demo } from '../simulations/demoPresets'
import { assess, reconcile, signature, type Ledger } from './engine'
describe('challenge evidence and revalidation', () => {
  it('has seven Day 1 checks', () => {
    const g = makeDay1Demo('working')
    expect(assess(1, 2, g)).toHaveLength(7)
  })
  it('does not invent validators for future days', () => {
    const g = newStarGraph()
    expect(assess(6, 3, g).filter(x => x.status === 'unimplemented').length).toBeGreaterThan(0)
  })
  it('detects changes to inputs', () => {
    const g = newStarGraph()
    const before = signature(g)
    g.nodes[0].value = 4
    expect(signature(g)).not.toBe(before)
  })
  it('stales downstream evidence', () => {
    const g = newStarGraph()
    const ledger: Ledger = {
      schemaVersion: 1,
      evidence: {
        'd2-1:2': {
          id: 'd2-1',
          day: 2,
          level: 2,
          status: 'validated',
          score: 80,
          reason: '',
          fingerprint: 'old',
          solver: 'x',
          updatedAt: 1,
        },
      },
      best: {},
      history: [],
    }
    expect(reconcile(ledger, 1, 2, g).evidence['d2-1:2'].status).toBe('stale')
  })
})
