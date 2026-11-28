import 'fake-indexeddb/auto'
import { afterEach, describe, expect, it } from 'vitest'
import { readLocal, writeLocal, type SavedWorld } from './local'

const sample: SavedWorld = {
  schemaVersion: 2,
  updatedAt: 1,
  revision: 3,
  graphs: { '0': { nodes: [], edges: [] } },
  star: { mass: 1, radius: 1, hydrogen: 0.7, coreMK: 15.7, luminosity: 1 },
}

afterEach(async () => {
  // fresh DB per test
  indexedDB = new IDBFactory()
})

describe('local persistence (IndexedDB)', () => {
  it('round-trips a saved world', async () => {
    await writeLocal(sample)
    await expect(readLocal()).resolves.toEqual(sample)
  })

  it('overwrites the previous save keyed as main', async () => {
    await writeLocal(sample)
    const newer = { ...sample, revision: 4, updatedAt: 2 }
    await writeLocal(newer)
    const read = await readLocal()
    expect(read?.revision).toBe(4)
    expect(read?.updatedAt).toBe(2)
  })

  it('returns null when nothing has been saved', async () => {
    await expect(readLocal()).resolves.toBeNull()
  })

  it('preserves optional day1Evidence', async () => {
    const withEvidence = {
      ...sample,
      day1Evidence: { solverVersion: 'v1', signature: 'sig', completedAt: 9 },
    }
    await writeLocal(withEvidence)
    await expect(readLocal()).resolves.toEqual(withEvidence)
  })
})
