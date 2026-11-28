import { describe, it, expect } from 'vitest'
import { scoreAttempt, bestValidAttempt } from './catalog'
describe('multi-objective score', () => {
  it('scores full points', () =>
    expect(
      scoreAttempt({ feasibility: 100, stability: 100, efficiency: 100, resilience: 100 }),
    ).toBe(100))
  it('ignores invalid high scores', () =>
    expect(
      bestValidAttempt([
        { score: 99, valid: false },
        { score: 70, valid: true },
      ])?.score,
    ).toBe(70))
})
