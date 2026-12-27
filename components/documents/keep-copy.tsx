"use client"

import { useState } from "react"
import { Checkbox } from "@/components/ui/checkbox"
import { FREE_DOCUMENTS, maxDocuments, type DocumentCategory } from "@/lib/documents"
import type { UserDocuments } from "@/lib/use-documents"
import { useUnlockedYears } from "@/lib/use-unlocked-years"

/** Whether a document that was read is also kept. `files` is missing for a visitor, who can't keep any. */
export function useKeepCopy(files: UserDocuments | undefined) {
  const unlockedYears = useUnlockedYears(files !== undefined)
  const [isWanted, setIsWanted] = useState(true)
  const isFull = unlockedYears !== null && (files?.documents?.length ?? 0) >= maxDocuments(unlockedYears)

  /** The id of the copy, or null when there is none. A file that is already kept is not kept twice. */
  const keep = async (file: File, category: DocumentCategory, year: number): Promise<string | null> => {
    if (!files || !isWanted) return null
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
      throw new Error("La copie n'a pas été gardée. Réessayez, ou décochez la case pour continuer sans copie.")
    }
  }

  return { isPossible: files !== undefined, isFull, isFree: unlockedYears?.length === 0, isWanted, setIsWanted, keep }
}

interface KeepCopyProps {
  copy: ReturnType<typeof useKeepCopy>
  text: string
}

/** The choice to keep the document, next to the button that confirms its amounts */
export function KeepCopy({ copy, text }: KeepCopyProps) {
  if (!copy.isPossible) return null
  if (copy.isFull) {
    return (
      <p className="text-sm text-muted-foreground">
        {copy.isFree
          ? `Vos ${FREE_DOCUMENTS} fichiers gratuits sont utilisés : les montants sont repris, mais sans garder de copie.`
          : "Votre espace est plein : les montants sont repris, mais sans garder de copie."}
      </p>
    )
  }
  return (
    <label className="flex cursor-pointer items-start gap-3 text-sm">
      <Checkbox
        className="mt-0.5"
        checked={copy.isWanted}
        onCheckedChange={(checked) => copy.setIsWanted(checked === true)}
      />
      <span>
        <span className="block font-medium text-foreground">Garder une copie dans mes documents</span>
        <span className="block text-muted-foreground">{text}</span>
      </span>
    </label>
  )
}
