"use client"

import { useEffect, useState } from "react"
import { addDocument, deleteDocument, listDocuments, type DocumentCategory } from "@/lib/documents"
import type { StoredDocument } from "@/lib/supabase/types"

/** The files that the signed-in user keeps in Magifin */
export function useDocuments() {
  const [documents, setDocuments] = useState<StoredDocument[] | null>(null)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    let active = true
    listDocuments()
      .then((loaded) => active && setDocuments(loaded))
      .catch((e: Error) => active && setError(e.message))
    return () => {
      active = false
    }
  }, [])

  return {
    /** Null until they are loaded */
    documents,
    error,
    add: async (file: File, category: DocumentCategory, year: number | null) => {
      const added = await addDocument(file, category, year)
      setDocuments((current) => [added, ...(current ?? [])])
    },
    remove: async (document: StoredDocument) => {
      await deleteDocument(document)
      setDocuments((current) => current?.filter((other) => other.id !== document.id) ?? null)
    },
  }
}
