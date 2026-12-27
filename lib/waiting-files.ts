import type { DocumentCategory } from "@/lib/documents"

/*
 * A visitor has no private space yet. The documents they add wait in this browser, so that they are still
 * there when they open an account. Nothing is sent to Magifin before that.
 */

export interface WaitingFile {
  /** Stands in the answers until the file has its place in the account */
  id: string
  file: File
  category: DocumentCategory
  year: number
  addedAt: number
}

/** What the browser stores: the bytes themselves. A `File` only points to the disk, and stops working once it is moved. */
interface StoredFile extends Omit<WaitingFile, "file"> {
  name: string
  type: string
  data: ArrayBuffer
}

/** Not the name of the first version: a tab opened before an update still runs the old code, which erased these files */
const DATABASE = "magifin_waiting_files"
const STORE = "waiting"
const MAX_AGE = 24 * 60 * 60 * 1000

/** Runs one request. Null when this browser can't store files, for example in some private windows. */
function run<T>(mode: IDBTransactionMode, action: (store: IDBObjectStore) => IDBRequest<T>): Promise<T | null> {
  if (typeof indexedDB === "undefined") return Promise.resolve(null)
  return new Promise((resolve) => {
    const opening = indexedDB.open(DATABASE, 1)
    opening.onupgradeneeded = () => opening.result.createObjectStore(STORE, { keyPath: "id" })
    opening.onerror = () => resolve(null)
    opening.onsuccess = () => {
      const database = opening.result
      const finish = (value: T | null) => {
        database.close()
        resolve(value)
      }
      try {
        const transaction = database.transaction(STORE, mode)
        const request = action(transaction.objectStore(STORE))
        transaction.oncomplete = () => finish(request.result)
        transaction.onabort = () => finish(null)
      } catch {
        finish(null)
      }
    }
  })
}

/** Returns the id to put in the answers, or null when the file can't be kept */
export async function keepWaiting(file: File, category: DocumentCategory, year: number): Promise<string | null> {
  const data = await file.arrayBuffer().catch(() => null)
  if (!data) return null
  const { name, type } = file
  const waiting: StoredFile = { id: crypto.randomUUID(), name, type, data, category, year, addedAt: Date.now() }
  return (await run("readwrite", (store) => store.put(waiting))) === null ? null : waiting.id
}

export async function listWaitingFiles(): Promise<WaitingFile[]> {
  const files = (await run<StoredFile[]>("readonly", (store) => store.getAll())) ?? []
  return files
    .filter(({ data, addedAt }) => data && Date.now() - addedAt < MAX_AGE)
    .map(({ name, type, data, ...rest }) => ({ ...rest, file: new File([data], name, { type }) }))
}

export async function removeWaitingFile(id: string): Promise<void> {
  await run("readwrite", (store) => store.delete(id))
}

/**
 * Erases these files, and everything older than a day. Only a tab that knows a file may erase it: other tabs share
 * the same storage, and get the news of a sign-in too.
 */
export async function eraseWaitingFiles(ids: string[]): Promise<void> {
  const stored = (await run("readonly", (store) => store.getAllKeys())) ?? []
  if (!stored.length) return
  const recent = (await listWaitingFiles()).map(({ id }) => id)
  for (const id of stored.map(String)) {
    if (ids.includes(id) || !recent.includes(id)) await removeWaitingFile(id)
  }
}
