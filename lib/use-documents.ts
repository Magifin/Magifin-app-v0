"use client"

import { useEffect, useState } from "react"
import { addDocument, deleteDocument, listDocuments, type DocumentCategory } from "@/lib/documents"
import { moveWaitingFiles } from "@/lib/move-waiting-files"
import type { StoredDocument } from "@/lib/supabase/types"

export type UserDocuments = ReturnType<typeof useDocuments>

/** The files that the signed-in user keeps in Magifin. A visitor has none. */
export function useDocuments(isSignedIn = true) {
  const [documents, setDocuments] = useState<StoredDocument[] | null>(null)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    if (!isSignedIn) return
    let active = true
    moveWaitingFiles()
      .then(listDocuments)
      .then((loaded) => active && setDocuments(loaded))
      .catch((e: Error) => active && setError(e.message))
    return () => {
      active = false
    }
  }, [isSignedIn])

  return {
    /** Null until they are loaded */
    documents,
    error,
    add: async (file: File, category: DocumentCategory, year: number | null) => {
      const added = await addDocument(file, category, year)
      setDocuments((current) => [added, ...(current ?? [])])
      return added
    },
    remove: async (document: StoredDocument) => {
      await deleteDocument(document)
      setDocuments((current) => current?.filter((other) => other.id !== document.id) ?? null)
    },
  }
}
