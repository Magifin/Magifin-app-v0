"use client"

import { FREE_DOCUMENTS, maxDocuments, type DocumentCategory } from "@/lib/documents"
import type { UserDocuments } from "@/lib/use-documents"
import { useUnlockedYears } from "@/lib/use-unlocked-years"

/** Keeps a document that was read, as long as there is room. `files` is missing for a visitor, who can't keep any. */
export function useKeepCopy(files: UserDocuments | undefined) {
  const unlockedYears = useUnlockedYears(files !== undefined)
  const isFull = unlockedYears !== null && (files?.documents?.length ?? 0) >= maxDocuments(unlockedYears)

  /** The id of the copy, or null when there is none. A file that is already kept is not kept twice. */
  const keep = async (file: File, category: DocumentCategory, year: number): Promise<string | null> => {
    if (!files) return null
    const same = files.documents?.find(
      (other) =>
        other.name === file.name.slice(-200) &&
        other.size === file.size &&
        other.category === category &&
        other.tax_year === year,
    )
    if (same) return same.id
    if (isFull) return null
    try {
      return (await files.add(file, category, year)).id
    } catch {
      throw new Error("Le document n'a pas été gardé. Veuillez réessayer.")
    }
  }

  return { isPossible: files !== undefined, isFull, isFree: unlockedYears?.length === 0, keep }
}

/** Says what happens to the document, next to the button that confirms its amounts */
export function KeepCopyNote({ copy }: { copy: ReturnType<typeof useKeepCopy> }) {
  if (!copy.isPossible) return null
  const full = copy.isFree ? `Vos ${FREE_DOCUMENTS} fichiers gratuits sont utilisés` : "Votre espace est plein"
  return (
    <p className="text-sm text-muted-foreground">
      {copy.isFull
        ? `${full} : les montants sont repris, mais le document n'est pas gardé.`
        : "Le document est gardé dans votre espace privé. Vous pouvez l'ouvrir ou le supprimer quand vous voulez."}
    </p>
  )
}
