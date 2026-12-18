import {
  RETENTION,
  SNAPSHOT_KINDS,
  isReadable,
  keyOf,
  keysToPrune,
  type SnapshotKind,
  type SnapshotKinds,
} from '../lib/snapshots'
import { isMockMode, mockMonthlyHistory } from './mock'

/**
 * Shared snapshot store (B-21 monthly records, B-16 daily snapshots): one
 * IndexedDB database with an object store per kind, keyed by the record's
 * date key. Best-effort like the event cache: with no IndexedDB (node tests,
 * private modes that refuse it) it falls back to memory, and a failed write is
 * dropped, not thrown. Puts prune each kind to its RETENTION cap.
 *
 * Mock mode never touches the real history: it gets a memory store seeded with
 * a fixture year, so demos and tests show trends without polluting real data.
 */
export interface SnapshotStore {
  get<K extends SnapshotKind>(kind: K, key: string): Promise<SnapshotKinds[K] | undefined>
  /** Ascending by key; unreadable (other schema version) rows are skipped. */
  list<K extends SnapshotKind>(kind: K): Promise<SnapshotKinds[K][]>
  put<K extends SnapshotKind>(kind: K, rec: SnapshotKinds[K]): Promise<void>
  remove(kind: SnapshotKind, key: string): Promise<void>
}

/** Raw key/value access per kind; the store adds ordering, validation and pruning. */
interface Backend {
  get(kind: SnapshotKind, key: string): Promise<unknown>
  entries(kind: SnapshotKind): Promise<[string, unknown][]>
  put(kind: SnapshotKind, key: string, value: unknown): Promise<void>
  remove(kind: SnapshotKind, keys: string[]): Promise<void>
}

function memoryBackend(): Backend {
  const maps = new Map<SnapshotKind, Map<string, unknown>>(SNAPSHOT_KINDS.map((k) => [k, new Map()]))
  return {
    get: async (kind, key) => maps.get(kind)!.get(key),
    entries: async (kind) => [...maps.get(kind)!.entries()],
    put: async (kind, key, value) => {
      maps.get(kind)!.set(key, value)
    },
    remove: async (kind, keys) => {
      for (const k of keys) maps.get(kind)!.delete(k)
    },
  }
}

// Its own database, not the event cache's: two modules sharing one DB would have
// to coordinate version bumps, and a stale opener would fail with VersionError.
const DB_NAME = 'scheddy-history'
const DB_VERSION = 1

function idbBackend(factory: IDBFactory): Backend {
  let dbp: Promise<IDBDatabase> | null = null
  const open = () =>
    (dbp ??= new Promise((resolve, reject) => {
      const req = factory.open(DB_NAME, DB_VERSION)
      req.onupgradeneeded = () => {
        for (const kind of SNAPSHOT_KINDS) {
          if (!req.result.objectStoreNames.contains(kind)) req.result.createObjectStore(kind)
        }
      }
      req.onsuccess = () => resolve(req.result)
      req.onerror = () => reject(req.error)
    }))
  const run = <T>(kind: SnapshotKind, mode: IDBTransactionMode, fn: (s: IDBObjectStore) => IDBRequest<T> | void) =>
    open().then(
      (db) =>
        new Promise<T | undefined>((resolve, reject) => {
          const tx = db.transaction(kind, mode)
          const req = fn(tx.objectStore(kind))
          tx.oncomplete = () => resolve(req ? req.result : undefined)
          tx.onerror = () => reject(tx.error)
          tx.onabort = () => reject(tx.error)
        }),
    )
  return {
    get: (kind, key) => run(kind, 'readonly', (s) => s.get(key)),
    entries: async (kind) => {
      const out: [string, unknown][] = []
      await run(kind, 'readonly', (s) => {
        const req = s.openCursor()
        req.onsuccess = () => {
          const c = req.result
          if (!c) return
          out.push([String(c.key), c.value])
          c.continue()
        }
      })
      return out
    },
    put: async (kind, key, value) => {
      await run(kind, 'readwrite', (s) => s.put(value, key))
    },
    remove: async (kind, keys) => {
      await run(kind, 'readwrite', (s) => {
        for (const k of keys) s.delete(k)
      })
    },
  }
}

export function createSnapshotStore(backend: Backend): SnapshotStore {
  return {
    async get(kind, key) {
      const v = await backend.get(kind, key).catch(() => undefined)
      return isReadable(kind, v) ? v : undefined
    },
    async list(kind) {
      const rows = await backend.entries(kind).catch(() => [] as [string, unknown][])
      return rows
        .sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0))
        .map(([, v]) => v)
        .filter((v): v is SnapshotKinds[typeof kind] => isReadable(kind, v))
    },
    async put(kind, rec) {
      try {
        await backend.put(kind, keyOf(kind, rec), rec)
        const keys = (await backend.entries(kind)).map(([k]) => k)
        const drop = keysToPrune(keys, RETENTION[kind])
        if (drop.length) await backend.remove(kind, drop)
      } catch {
        // Best-effort history: a refused write (quota, private mode) is dropped.
      }
    },
    async remove(kind, key) {
      await backend.remove(kind, [key]).catch(() => undefined)
    },
  }
}

/** A fresh in-memory store (tests, fallback). */
export const createMemorySnapshotStore = (): SnapshotStore => createSnapshotStore(memoryBackend())

let instance: SnapshotStore | null = null
let instanceMock: boolean | null = null
let override: SnapshotStore | null = null

/** The app's store: IndexedDB when available, memory otherwise; a seeded memory store in mock mode. */
export function getSnapshotStore(): SnapshotStore {
  if (override) return override
  const mock = isMockMode()
  if (instance && instanceMock === mock) return instance
  instanceMock = mock
  if (mock) {
    const store = createMemorySnapshotStore()
    const seeded = mockMonthlyHistory().map((r) => store.put('monthly', r))
    const ready = Promise.all(seeded)
    // Reads wait for the seed so the first list() already sees the fixture year.
    instance = {
      get: (kind, key) => ready.then(() => store.get(kind, key)),
      list: (kind) => ready.then(() => store.list(kind)),
      put: (kind, rec) => ready.then(() => store.put(kind, rec)),
      remove: (kind, key) => ready.then(() => store.remove(kind, key)),
    }
  } else if (typeof indexedDB !== 'undefined') {
    instance = createSnapshotStore(idbBackend(indexedDB))
  } else {
    instance = createMemorySnapshotStore()
  }
  return instance
}

/** Test hook: force a store (null restores the default choice, rebuilt fresh). */
export function _setSnapshotStore(store: SnapshotStore | null): void {
  override = store
  instance = null
  instanceMock = null
}
