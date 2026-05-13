import { openDB, type DBSchema, type IDBPDatabase } from 'idb'
import { sha256 } from './hash'

export type StoredFile = {
  id: string
  name: string
  originalMd: string
  html: string
  contentHash?: string
  uploadedAt: number
  updatedAt: number
}

export type AppState = {
  id: 'state'
  activeFileId: string | null
  fileOrder: string[]
}

interface MdViewerDB extends DBSchema {
  files: {
    key: string
    value: StoredFile
    indexes: { 'by-hash': string }
  }
  state: {
    key: 'state'
    value: AppState
  }
}

const DB_NAME = 'md-viewer'
const DB_VERSION = 4

let dbPromise: Promise<IDBPDatabase<MdViewerDB>> | null = null

function getDB() {
  if (!dbPromise) {
    dbPromise = openDB<MdViewerDB>(DB_NAME, DB_VERSION, {
      upgrade(db, oldVersion, _newVersion, tx) {
        if (oldVersion < 3) {
          for (const name of Array.from(db.objectStoreNames)) {
            db.deleteObjectStore(name)
          }
          const filesStore = db.createObjectStore('files', { keyPath: 'id' })
          filesStore.createIndex('by-hash', 'contentHash')
          db.createObjectStore('state', { keyPath: 'id' })
        } else if (oldVersion < 4) {
          const filesStore = tx.objectStore('files')
          if (!filesStore.indexNames.contains('by-hash')) {
            filesStore.createIndex('by-hash', 'contentHash')
          }
        }
      },
    })
  }
  return dbPromise
}

export async function listFiles(): Promise<StoredFile[]> {
  const db = await getDB()
  return db.getAll('files')
}

export async function getFile(id: string): Promise<StoredFile | undefined> {
  const db = await getDB()
  return db.get('files', id)
}

export async function findFileByHash(hash: string): Promise<StoredFile | undefined> {
  const db = await getDB()
  return db.getFromIndex('files', 'by-hash', hash)
}

export async function addFile(file: Omit<StoredFile, 'id'>): Promise<StoredFile> {
  const db = await getDB()
  const id = crypto.randomUUID()
  const rec: StoredFile = { ...file, id }
  await db.put('files', rec)
  return rec
}

export async function updateFile(
  id: string,
  updates: Partial<Omit<StoredFile, 'id'>>,
): Promise<void> {
  const db = await getDB()
  const f = await db.get('files', id)
  if (!f) return
  await db.put('files', { ...f, ...updates, updatedAt: Date.now() })
}

export async function updateFileHtml(id: string, html: string): Promise<void> {
  await updateFile(id, { html })
}

export async function purgeFile(id: string): Promise<void> {
  const db = await getDB()
  await db.delete('files', id)
}

export async function getState(): Promise<AppState> {
  const db = await getDB()
  const s = await db.get('state', 'state')
  return s ?? { id: 'state', activeFileId: null, fileOrder: [] }
}

export async function saveState(state: Omit<AppState, 'id'>): Promise<void> {
  const db = await getDB()
  await db.put('state', { ...state, id: 'state' })
}

export async function clearAll(): Promise<void> {
  const db = await getDB()
  const tx = db.transaction(['files', 'state'], 'readwrite')
  await tx.objectStore('files').clear()
  await tx.objectStore('state').clear()
  await tx.done
}

export async function backfillHashes(): Promise<StoredFile[]> {
  const db = await getDB()
  const all = await db.getAll('files')
  const updated: StoredFile[] = []
  for (const f of all) {
    if (!f.contentHash) {
      const contentHash = await sha256(f.originalMd)
      const next = { ...f, contentHash }
      await db.put('files', next)
      updated.push(next)
    } else {
      updated.push(f)
    }
  }
  return updated
}
