import { describe, it, expect } from 'vitest'
import { resolveNodeLesson, type NodeLibrary } from './nodeLibrary'
const lesson = (title: string) => ({
  title,
  meaning: 'Description',
  unit: 'unit',
  examples: [],
  experiment: 'Try',
  modelLimitations: 'Approximation',
})
const library: NodeLibrary = {
  schemaVersion: 1,
  locale: 'en',
  lookup: {
    'day-1': { pressure: 'stellar-pressure' },
    'day-2': { pressure: 'atmospheric-pressure' },
    'day-3': { mass: 'planet-mass' },
  },
  nodes: {
    'stellar-pressure': lesson('Stellar pressure'),
    'atmospheric-pressure': lesson('Atmospheric pressure'),
    'planet-mass': lesson('Planet mass'),
    mass: lesson('Stellar mass'),
    add: lesson('Addition'),
  },
}
describe('node lesson lookup', () => {
  it('distinguishes same node id across days', () => {
    expect(resolveNodeLesson(library, 0, { id: 'pressure', op: 'constant' })?.title).toBe(
      'Stellar pressure',
    )
    expect(resolveNodeLesson(library, 1, { id: 'pressure', op: 'constant' })?.title).toBe(
      'Atmospheric pressure',
    )
  })
  it('uses planet mass on day 3', () =>
    expect(resolveNodeLesson(library, 2, { id: 'mass', op: 'constant' })?.title).toBe(
      'Planet mass',
    ))
  it('falls back to operation', () =>
    expect(resolveNodeLesson(library, 4, { id: 'custom', op: 'add' })?.title).toBe('Addition'))
  it('handles unavailable lessons', () =>
    expect(resolveNodeLesson(null, 0, { id: 'mass', op: 'constant' })).toBeNull())
})
