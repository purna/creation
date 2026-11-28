import { describe, expect, it } from 'vitest'
import { readFileSync, readdirSync } from 'node:fs'
import { fileURLToPath } from 'node:url'

/**
 * Drift guard between the two challenge datasets:
 * - src/data/examples/*.json — bundled, drives validators/completion (challengeCriteria.ts)
 * - public/challenges/**     — fetched, drives the challenge panel (catalog.ts)
 * They use different schemas by design, but every runtime challenge must have a
 * bundled validator spec with the same id, and counts must stay aligned.
 */
const repoRoot = fileURLToPath(new URL('../..', import.meta.url))
const bundledDir = `${repoRoot}src/data/examples`
const publicDir = `${repoRoot}public/challenges`

const expectedCounts: Record<number, number> = { 1: 7, 2: 8, 3: 12, 4: 12, 5: 12, 6: 14 }
const expectedTotal = Object.values(expectedCounts).reduce((a, b) => a + b, 0)

function readJson(path: string) {
  return JSON.parse(readFileSync(path, 'utf8')) as Record<string, unknown>
}

const bundledIds = new Map<string, { day: number }>()
describe('challenge data consistency (src/data/examples vs public/challenges)', () => {
  it('bundled validator specs are unique, complete and schema-compatible', () => {
    const files = readdirSync(bundledDir).filter(f => f.endsWith('.json'))
    expect(files.length).toBe(expectedTotal)
    for (const file of files) {
      const spec = readJson(`${bundledDir}/${file}`) as {
        id: string
        day: number
        criteria: unknown[]
        minimumRequired: { level2: number; level3: number }
      }
      const base = file.replace('.json', '')
      expect(spec.id, file).toBe(base)
      expect(spec.day, file).toBe(Number(base.slice(1).split('-')[0]))
      expect(Array.isArray(spec.criteria) && spec.criteria.length > 0, file).toBe(true)
      expect(bundledIds.has(spec.id), `duplicate bundled id ${spec.id}`).toBe(false)
      bundledIds.set(spec.id, { day: spec.day })
    }
  })

  it('runtime manifest totals match the expected 65 challenges', () => {
    const manifest = readJson(`${publicDir}/manifest.json`) as {
      challengeCount: number
      days: { day: number; count: number }[]
    }
    expect(manifest.challengeCount).toBe(expectedTotal)
    for (const d of manifest.days) expect(d.count).toBe(expectedCounts[d.day])
  })

  for (const level of [2, 3]) {
    it(`every public level-${level} challenge file has a bundled validator spec with the same id`, () => {
      for (const day of Object.keys(expectedCounts)) {
        const dir = `${publicDir}/day-${day}/level-${level}`
        for (const file of readdirSync(dir).filter(f => f.endsWith('.json'))) {
          const base = file.replace('.json', '')
          const challenge = readJson(`${dir}/${file}`) as { id: string; day: number; level: number }
          expect(challenge.id, `${dir}/${file}`).toBe(base)
          expect(challenge.day, `${dir}/${file}`).toBe(Number(day))
          expect(challenge.level, `${dir}/${file}`).toBe(level)
          expect(bundledIds.has(base), `no bundled spec for ${base}`).toBe(true)
          expect(bundledIds.get(base)?.day, `day mismatch for ${base}`).toBe(Number(day))
        }
      }
    })
  }

  it('bundled specs have no ids missing from the runtime data', () => {
    const publicIds = new Set<string>()
    for (const day of Object.keys(expectedCounts)) {
      for (const level of [2, 3]) {
        for (const file of readdirSync(`${publicDir}/day-${day}/level-${level}`).filter(f =>
          f.endsWith('.json'),
        )) {
          publicIds.add(file.replace('.json', ''))
        }
      }
    }
    const orphans = [...bundledIds.keys()].filter(id => !publicIds.has(id))
    expect(orphans, `bundled ids with no runtime challenge: ${orphans.join(', ')}`).toEqual([])
  })
})
