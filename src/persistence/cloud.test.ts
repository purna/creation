import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

const authState = vi.hoisted(() => ({ currentUser: null as { uid: string } | null }))

vi.mock('firebase/app', () => ({
  getApps: vi.fn(() => []),
  initializeApp: vi.fn(() => ({ name: 'test' })),
}))

vi.mock('firebase/auth', () => ({
  getAuth: vi.fn(() => authState),
  GoogleAuthProvider: class {},
  GithubAuthProvider: class {},
  onAuthStateChanged: vi.fn((_auth: unknown, cb: (u: unknown) => void) => {
    cb(authState.currentUser)
    return () => {}
  }),
  signInWithPopup: vi.fn(async () => ({ user: { uid: 'popup' } })),
  signInWithRedirect: vi.fn(async () => undefined),
  getRedirectResult: vi.fn(async () => null),
  signOut: vi.fn(async () => undefined),
}))

vi.mock('firebase/firestore', () => ({
  getFirestore: vi.fn(() => ({ app: { name: 'test' } })),
  doc: vi.fn((db: unknown, ...segments: string[]) => ({ db, path: segments.join('/') })),
  getDoc: vi.fn(async () => ({ exists: () => false, data: () => null })),
  setDoc: vi.fn(async () => undefined),
}))

import { getApps, initializeApp } from 'firebase/app'
import { getRedirectResult, signInWithPopup, signInWithRedirect, signOut } from 'firebase/auth'
import { getDoc, setDoc } from 'firebase/firestore'

const FIREBASE_VARS = {
  VITE_FIREBASE_API_KEY: 'key',
  VITE_FIREBASE_AUTH_DOMAIN: 'test.firebaseapp.com',
  VITE_FIREBASE_PROJECT_ID: 'test',
  VITE_FIREBASE_APP_ID: 'app-1',
}
type CloudModule = typeof import('./cloud')

/** cloud.ts reads import.meta.env at module load, so each scenario re-imports a fresh instance. */
async function importCloud(configured: boolean): Promise<CloudModule> {
  vi.resetModules()
  if (configured) {
    for (const [k, v] of Object.entries(FIREBASE_VARS)) vi.stubEnv(k, v)
  } else vi.unstubAllEnvs()
  return import('./cloud')
}

const world = {
  schemaVersion: 2 as const,
  updatedAt: 1,
  revision: 1,
  graphs: {},
  star: { mass: 1, radius: 1, hydrogen: 0.7, coreMK: 15.7, luminosity: 1 },
}

beforeEach(() => {
  authState.currentUser = null
  vi.mocked(getDoc).mockClear()
  vi.mocked(setDoc).mockClear()
  vi.mocked(signInWithPopup).mockClear()
  vi.mocked(signInWithRedirect).mockClear()
  vi.mocked(initializeApp).mockClear()
})

afterEach(() => {
  vi.unstubAllEnvs()
})

describe('cloud configuration', () => {
  it('is disabled without Firebase env vars', async () => {
    const cloud = await importCloud(false)
    expect(cloud.cloudConfigured).toBe(false)
    expect(initializeApp).not.toHaveBeenCalled()
  })

  it('initialises Firebase from env vars exactly once when configured', async () => {
    const cloud = await importCloud(true)
    expect(cloud.cloudConfigured).toBe(true)
    expect(getApps).toHaveBeenCalled()
    expect(initializeApp).toHaveBeenCalledWith(
      expect.objectContaining({
        apiKey: 'key',
        authDomain: 'test.firebaseapp.com',
        projectId: 'test',
        appId: 'app-1',
      }),
    )
  })
})

describe('auth (unconfigured fallbacks)', () => {
  it('observeUser reports no user and gives an unsubscribe that is safe to call', async () => {
    const cloud = await importCloud(false)
    let seen: unknown = 'unset'
    const stop = cloud.observeUser(u => {
      seen = u
    })
    expect(seen).toBeNull()
    expect(() => stop()).not.toThrow()
  })

  it('login explains that Firebase is not configured', async () => {
    const cloud = await importCloud(false)
    await expect(cloud.login('google')).rejects.toThrow(/Firebase is not configured/)
  })
})

describe('auth (configured)', () => {
  it('login uses Google popup by default', async () => {
    const cloud = await importCloud(true)
    await cloud.login('google')
    expect(signInWithPopup).toHaveBeenCalledTimes(1)
  })

  it('login falls back to redirect when the popup is blocked', async () => {
    const cloud = await importCloud(true)
    vi.mocked(signInWithPopup).mockRejectedValueOnce({ code: 'auth/popup-blocked' })
    await cloud.login('github')
    expect(signInWithRedirect).toHaveBeenCalledTimes(1)
  })

  it('login rethrows unexpected errors', async () => {
    const cloud = await importCloud(true)
    vi.mocked(signInWithPopup).mockRejectedValueOnce(new Error('network'))
    await expect(cloud.login('google')).rejects.toThrow('network')
  })

  it('finishRedirect and logout delegate to Firebase', async () => {
    const cloud = await importCloud(true)
    await cloud.finishRedirect()
    await cloud.logout()
    expect(getRedirectResult).toHaveBeenCalledTimes(1)
    expect(signOut).toHaveBeenCalledTimes(1)
  })
})

describe('read/write guards', () => {
  it('readCloud returns null when not signed in', async () => {
    const cloud = await importCloud(true)
    await expect(cloud.readCloud('someone')).resolves.toBeNull()
    expect(getDoc).not.toHaveBeenCalled()
  })

  it('writeCloud throws when not signed in', async () => {
    const cloud = await importCloud(true)
    await expect(cloud.writeCloud('someone', world)).rejects.toThrow('Not signed in')
    expect(setDoc).not.toHaveBeenCalled()
  })
})

describe('signed-in storage shape', () => {
  it('writeCloud stores the full schema-v2 world under saves/main', async () => {
    const cloud = await importCloud(true)
    authState.currentUser = { uid: 'u1' }
    await cloud.writeCloud('u1', world)
    expect(setDoc).toHaveBeenCalledTimes(1)
    const [ref, payload] = vi.mocked(setDoc).mock.calls[0]
    expect((ref as { path: string }).path).toBe('users/u1/saves/main')
    expect(payload).toMatchObject({
      schemaVersion: 2,
      updatedAt: 1,
      revision: 1,
      graphs: {},
      star: world.star,
    })
  })

  it('readCloud returns the stored world when it exists', async () => {
    const cloud = await importCloud(true)
    authState.currentUser = { uid: 'u1' }
    vi.mocked(getDoc).mockResolvedValueOnce({ exists: () => true, data: () => world } as never)
    await expect(cloud.readCloud('u1')).resolves.toEqual(world)
    const [ref] = vi.mocked(getDoc).mock.calls[0]
    expect((ref as { path: string }).path).toBe('users/u1/saves/main')
  })
})
