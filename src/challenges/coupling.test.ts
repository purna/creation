import { describe, it, expect } from 'vitest'
import { deriveWorld, effectivePopulationCapacity } from './coupling'
import { newStarGraph } from '../simulations/starGraph'
describe('cross-day coupling', () => {
  it('uses solar reference', () => expect(deriveWorld({}).stellarFlux).toBeCloseTo(1361))
  it('responds to Day 1 luminosity', () => {
    const g = newStarGraph()
    g.nodes.find(n => n.id === 'luminosity')!.value = 2
    expect(deriveWorld({ 1: g }).stellarFlux).toBeCloseTo(2722)
  })
  it('responds to Day 4 orbit', () => {
    const g = {
      nodes: [
        {
          id: 'distance',
          kind: 'number' as const,
          op: 'constant',
          label: 'Distance',
          x: 0,
          y: 0,
          value: 2,
        },
      ],
      edges: [],
    }
    expect(deriveWorld({ 4: g }).stellarFlux).toBeCloseTo(340.25)
  })
  it('reduces carrying capacity', () => {
    const g = {
      nodes: [
        {
          id: 'distance',
          kind: 'number' as const,
          op: 'constant',
          label: 'Distance',
          x: 0,
          y: 0,
          value: 4,
        },
      ],
      edges: [],
    }
    expect(effectivePopulationCapacity(1000, deriveWorld({ 4: g }))).toBeLessThan(1000)
  })
})
