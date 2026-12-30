import { describe, it, expect } from 'vitest'
import { challengeDefinitions } from './challengeGraphEngine'
import { cheatStarGraph, cheatEarthGraph } from './cheatSolutions'
import { assess, decodeSession, editGraph, getGraph, keyFor, newSession, progress } from './nativeAssessment'

describe('Unity assessment session', () => {
  it('does not unlock later days or award credit before checks', () => {
    const s = newSession()
    expect(progress(s,2).map(d => d.unlocked)).toEqual([true,false,false,false,false,false])
    expect(assess(s,2,'d2-1')).toBe(s)
  })
  it('requires the final stellar output, not merely the physical formula checks', () => {
    const g = cheatStarGraph()
    g.edges = g.edges.filter(e => e.to !== 'out')
    const s = assess(editGraph(newSession(),2,keyFor(0),g),2,keyFor(0))
    expect(progress(s,2)[0].complete).toBe(false)
  })
  for (const level of [2,3] as const) {
    it('can complete the 65 registered challenges at level ' + level, () => {
      let s = newSession()
      for (let d = 0; d < 6; d++) {
        if (!d) {
          s = assess(editGraph(s,level,keyFor(0),cheatStarGraph()),level,keyFor(0))
        } else {
          for (const c of challengeDefinitions(d)) {
            s = assess(editGraph(s,level,c.id,cheatEarthGraph(c.id,level)),level,c.id)
          }
        }
        expect(progress(s,level)[d].complete).toBe(true)
      }
      expect(progress(s,level).reduce((n,d) => n+d.count,0)).toBe(65)
      expect(progress(s,level === 2 ? 3 : 2)[0].complete).toBe(false)
      const restored = decodeSession(JSON.stringify(s))
      expect(restored).not.toBeNull()
      expect(progress(restored!,level).every(d => d.complete)).toBe(true)
      const g = getGraph(s,level,keyFor(0))
      s = editGraph(s,level,keyFor(0),{ ...g, edges: [] })
      expect(progress(s,level)[1].unlocked).toBe(false)
      expect(progress(s,level)[1].results.every(r => r.state === 'stale')).toBe(true)
    })
  }
  it('rejects invalid save data', () => {
    expect(decodeSession('{"version":2}')).toBeNull()
  })
})

