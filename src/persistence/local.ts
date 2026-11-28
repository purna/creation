export type SavedWorld = {
  schemaVersion: 2
  updatedAt: number
  revision: number
  graphs: Record<string, { nodes: unknown[]; edges: unknown[] }>
  star: import('../simulations/star').StarInput
  day1Evidence?: { solverVersion: string; signature: string; completedAt: number }
}
const NAME = 'before-adam-creation',
  STORE = 'saves',
  KEY = 'main'
function openDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(NAME, 2)
    request.onupgradeneeded = () => {
      const db = request.result
      if (!db.objectStoreNames.contains(STORE)) db.createObjectStore(STORE)
    }
    request.onsuccess = () => resolve(request.result)
    request.onerror = () => reject(request.error)
  })
}
export async function readLocal(): Promise<SavedWorld | null> {
  const db = await openDb()
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE, 'readonly'),
      q = tx.objectStore(STORE).get(KEY)
    q.onsuccess = () => resolve(q.result ?? null)
    q.onerror = () => reject(q.error)
    tx.oncomplete = () => db.close()
  })
}
export async function writeLocal(save: SavedWorld): Promise<void> {
  const db = await openDb()
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE, 'readwrite')
    tx.objectStore(STORE).put(save, KEY)
    tx.oncomplete = () => {
      db.close()
      resolve()
    }
    tx.onerror = () => reject(tx.error)
  })
}
