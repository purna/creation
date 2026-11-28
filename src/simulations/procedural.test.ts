import { describe, expect, it } from 'vitest'
import {
  fbm,
  keplerPeriod,
  lSystem,
  mulberry32,
  seedClouds,
  stepBoids,
  stepClouds,
  valueNoise,
  voronoiRegions,
  voronoiSites,
} from './procedural'

describe('seeded PRNG', () => {
  it('is deterministic for a given seed', () => {
    const a = mulberry32(42)
    const b = mulberry32(42)
    for (let i = 0; i < 10; i++) expect(a()).toBe(b())
  })
  it('produces values in [0,1)', () => {
    const rnd = mulberry32(7)
    for (let i = 0; i < 1000; i++) {
      const v = rnd()
      expect(v).toBeGreaterThanOrEqual(0)
      expect(v).toBeLessThan(1)
    }
  })
})

describe('value noise and fbm', () => {
  it('stays in [0,1] and is continuous', () => {
    for (let i = 0; i < 200; i++) {
      const x = i * 0.137
      const v = valueNoise(x, x * 0.31, 123)
      expect(v).toBeGreaterThanOrEqual(0)
      expect(v).toBeLessThanOrEqual(1)
      expect(Math.abs(v - valueNoise(x + 0.001, x * 0.31, 123))).toBeLessThan(0.02)
    }
  })
  it('wraps seamlessly across the horizontal period on the unit circle', () => {
    const a = fbm(0, 0.5, 9, 4)
    const b = fbm(1, 0.5, 9, 4)
    expect(Math.abs(a - b)).toBeLessThan(1e-9)
  })
  it('varies with the seed', () => {
    expect(fbm(0.3, 0.4, 1)).not.toBeCloseTo(fbm(0.3, 0.4, 2), 6)
  })
})

describe('cloud cellular automaton', () => {
  it('keeps dense cloud cores and evolves edges', () => {
    const grid = seedClouds(64, 32, 5)
    const before = grid.state.reduce((a, b) => a + b, 0)
    expect(before).toBeGreaterThan(0)
    const rnd = mulberry32(11)
    let after = 0
    for (let step = 0; step < 5; step++) {
      const next = stepClouds(grid, rnd)
      grid.state.set(next.state)
    }
    after = grid.state.reduce((a, b) => a + b, 0)
    // Semi-stable rule: clouds persist rather than die or flood the sky.
    expect(after).toBeGreaterThan(before * 0.25)
    expect(after).toBeLessThan(64 * 32)
  })
  it('is deterministic for the same random sequence', () => {
    const g1 = seedClouds(32, 16, 3)
    const g2 = seedClouds(32, 16, 3)
    const n1 = stepClouds(g1, mulberry32(99))
    const n2 = stepClouds(g2, mulberry32(99))
    expect([...n1.state]).toEqual([...n2.state])
  })
})

describe('voronoi regions', () => {
  it('assigns every pixel to a site and wraps horizontally', () => {
    const sites = voronoiSites(3, 2, 40, mulberry32(4))
    expect(sites.length).toBe(6)
    const map = voronoiRegions(60, 40, sites)
    expect(map.length).toBe(60 * 40)
    for (const v of map) expect(v).toBeLessThan(6)
    // Wrapped x=0 and x=59 prefer the same site when no site sits on the seam.
    expect(map[0]).toBe(map[59])
  })
})

describe('l-systems', () => {
  it('expands the Koch-style bush deterministically', () => {
    const rules = [{ match: 'F', produce: 'F[+F]F[-F]F' }]
    const one = lSystem('F', rules, 1)
    expect(one).toBe('F[+F]F[-F]F')
    expect(lSystem('F', rules, 2)).toBe(one.replace(/F/g, 'F[+F]F[-F]F'))
  })
})

describe('boids', () => {
  it('moves the school and keeps it inside bounds', () => {
    const rnd = mulberry32(8)
    const boids = Array.from({ length: 30 }, (_, i) => ({
      x: (i * 7) % 100,
      y: 50,
      vx: 1,
      vy: 0,
    }))
    for (let s = 0; s < 20; s++) {
      stepBoids(boids, 100, 100, {
        radius: 12,
        separation: 4,
        cohesion: 1,
        alignment: 1,
        speed: 1.4,
        rnd,
      })
      for (const b of boids) {
        expect(b.x).toBeGreaterThanOrEqual(0)
        expect(b.x).toBeLessThan(100)
        expect(b.y).toBeGreaterThanOrEqual(0)
        expect(b.y).toBeLessThan(100)
      }
    }
  })
  it('is deterministic for the same random sequence', () => {
    const make = () => Array.from({ length: 12 }, (_, i) => ({ x: i * 3, y: i, vx: 1, vy: 0.5 }))
    const a = make(),
      b = make()
    const opts = {
      radius: 10,
      separation: 3,
      cohesion: 1,
      alignment: 1,
      speed: 1.2,
      rnd: mulberry32(2),
    }
    stepBoids(a, 100, 50, opts)
    stepBoids(b, 100, 50, { ...opts, rnd: mulberry32(2) })
    expect(a).toEqual(b)
  })
})

describe('kepler periods', () => {
  it('matches 1 year at 1 AU around a solar mass', () => {
    expect(keplerPeriod(1, 1)).toBeCloseTo(1, 6)
  })
  it('scales as a^1.5', () => {
    expect(keplerPeriod(4, 1)).toBeCloseTo(8, 6)
  })
})
