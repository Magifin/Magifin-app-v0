"use client"

import { FREE_DOCUMENTS, findSameDocument, maxDocuments, type DocumentCategory } from "@/lib/documents"
import type { UserDocuments } from "@/lib/use-documents"
import { useUnlockedYears } from "@/lib/use-unlocked-years"
import { keepWaiting } from "@/lib/waiting-files"

/**
 * Keeps a document that was read, as long as there is room. `files` is missing for a visitor: the document
 * then waits in this browser until there is an account.
 */
export function useKeepCopy(files: UserDocuments | undefined) {
  const unlockedYears = useUnlockedYears(files !== undefined)
  const isFull = unlockedYears !== null && (files?.documents?.length ?? 0) >= maxDocuments(unlockedYears)

  /** The id of the copy, or null when there is none. A file that is already kept is not kept twice. */
  const keep = async (file: File, category: DocumentCategory, year: number): Promise<string | null> => {
    if (!files) return keepWaiting(file, category, year)
    const same = findSameDocument(files.documents ?? [], file, category, year)
    if (same) return same.id
    if (isFull) return null
    try {
      return (await files.add(file, category, year)).id
    } catch {
      throw new Error("Le document n'a pas été gardé. Veuillez réessayer.")
    }
  }

  return { isVisitor: files === undefined, isFull, isFree: unlockedYears?.length === 0, keep }
}

/** Says what happens to the document, next to the button that confirms its amounts */
export function KeepCopyNote({ copy }: { copy: ReturnType<typeof useKeepCopy> }) {
  const full = copy.isFree ? `Vos ${FREE_DOCUMENTS} fichiers gratuits sont utilisés` : "Votre espace est plein"
  return (
    <p className="text-sm text-muted-foreground">
      {copy.isVisitor
        ? "Le document reste sur cet appareil. Créez votre compte gratuit dans les 24 heures : il sera gardé dans votre espace privé."
        : copy.isFull
          ? `${full} : les montants sont repris, mais le document n'est pas gardé.`
          : "Le document est gardé dans votre espace privé. Vous pouvez l'ouvrir ou le supprimer quand vous voulez."}
    </p>
  )
}
