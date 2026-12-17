/** Tiny IndexedDB wrapper: one store for app data, one for generated documents. */
const DB_NAME = 'pracolog'
let dbp: Promise<IDBDatabase> | null = null

function open(): Promise<IDBDatabase> {
  if (!dbp) {
    dbp = new Promise((resolve, reject) => {
      const req = indexedDB.open(DB_NAME, 1)
      req.onupgradeneeded = () => {
        const db = req.result
        if (!db.objectStoreNames.contains('kv')) db.createObjectStore('kv')
        if (!db.objectStoreNames.contains('docs')) db.createObjectStore('docs', { keyPath: 'id' })
      }
      req.onsuccess = () => resolve(req.result)
      req.onerror = () => reject(req.error)
    })
  }
  return dbp
}

function tx<T>(store: string, mode: IDBTransactionMode, fn: (s: IDBObjectStore) => IDBRequest<T>): Promise<T> {
  return open().then((db) => new Promise<T>((resolve, reject) => {
    const t = db.transaction(store, mode)
    const r = fn(t.objectStore(store))
    t.oncomplete = () => resolve(r.result)
    t.onerror = () => reject(t.error)
    t.onabort = () => reject(t.error)
  }))
}

export const kvGet = <T>(key: string) => tx<T | undefined>('kv', 'readonly', (s) => s.get(key) as IDBRequest<T | undefined>)
export const kvSet = (key: string, value: unknown) => tx('kv', 'readwrite', (s) => s.put(value, key))

export interface StoredDoc {
  id: string
  title: string
  fileName: string
  format: 'DOCX' | 'PDF'
  docType: 'REPORT' | 'NOTICE' | 'ABSENCE'
  year: number
  month: number
  params: string
  createdAt: number
  blob: Blob
}
/** Safari cannot always store Blobs in IndexedDB – documents are stored as raw bytes. */
type RawDoc = Omit<StoredDoc, 'blob'> & { bytes: ArrayBuffer; mime: string }
export const docsAll = async (): Promise<StoredDoc[]> => {
  const raw = await tx<RawDoc[]>('docs', 'readonly', (s) => s.getAll() as IDBRequest<RawDoc[]>)
  return raw.map(({ bytes, mime, ...rest }) => ({ ...rest, blob: new Blob([bytes], { type: mime }) }))
}
export const docPut = async (d: StoredDoc) => {
  const { blob, ...rest } = d
  const raw: RawDoc = { ...rest, bytes: await blob.arrayBuffer(), mime: blob.type }
  return tx('docs', 'readwrite', (s) => s.put(raw))
}
export const docDelete = (id: string) => tx('docs', 'readwrite', (s) => s.delete(id))

/** Ask the browser to keep our data (not evicted under storage pressure). */
export async function persist() {
  try { if (navigator.storage?.persist) await navigator.storage.persist() } catch { /* ignore */ }
}
