"use client"

import { useRef, useState } from "react"
import { ExternalLink, Loader2, Paperclip } from "lucide-react"
import { useKeepCopy } from "@/components/documents/keep-copy"
import { Button } from "@/components/ui/button"
import { ACCEPTED_FILES, FREE_DOCUMENTS, type DocumentCategory } from "@/lib/documents"
import type { StoredDocument } from "@/lib/supabase/types"
import type { UserDocuments } from "@/lib/use-documents"

const fileLink = ({ id, name }: StoredDocument) => ({
  href: `/api/documents/${id}/file`,
  target: "_blank",
  rel: "noopener noreferrer",
  title: name,
})

/** The kept copies of one paper, without the ones that were deleted. Null until they are loaded. */
const getCopies = (ids: string[], { documents }: UserDocuments) =>
  documents && documents.filter((document) => ids.includes(document.id))

interface CopiesProps {
  ids: string[]
  files: UserDocuments
}

/** The name of a paper. A click opens the copy, when there is one. */
export function PaperName({ ids, files, children }: CopiesProps & { children: string }) {
  const [copy] = getCopies(ids, files) ?? []
  if (!copy) return children
  return (
    <a {...fileLink(copy)} className="underline-offset-4 hover:text-primary hover:underline">
      {children}
    </a>
  )
}

interface OpenFilesProps extends CopiesProps {
  /** For a paper that was read without keeping it: where its copy belongs, and how to link it */
  attach?: { category: DocumentCategory; year: number; onAttach: (documentId: string) => Promise<void> }
}

/** Opens the kept copies of one paper in a new tab, or adds the copy that is missing */
export function OpenFiles({ ids, files, attach }: OpenFilesProps) {
  const copies = getCopies(ids, files)
  if (!copies) return null
  if (copies.length === 0) return attach ? <AttachCopy files={files} {...attach} /> : null
  return copies.map((copy, index) => (
    <Button key={copy.id} variant="outline" size="sm" asChild>
      <a {...fileLink(copy)} aria-label={`Ouvrir ${copy.name}`}>
        <ExternalLink className="mr-2 h-4 w-4" />
        {copies.length > 1 ? `Ouvrir ${index + 1}` : "Ouvrir"}
      </a>
    </Button>
  ))
}

type AttachCopyProps = { files: UserDocuments } & NonNullable<OpenFilesProps["attach"]>

function AttachCopy({ files, category, year, onAttach }: AttachCopyProps) {
  const copy = useKeepCopy(files)
  const input = useRef<HTMLInputElement>(null)
  const [isSaving, setIsSaving] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const save = async (file: File) => {
    setIsSaving(true)
    setError(null)
    try {
      const id = await copy.keep(file, category, year)
      if (id) await onAttach(id)
      else {
        setError(
          copy.isFree
            ? `Vos ${FREE_DOCUMENTS} fichiers gratuits sont utilisés.`
            : "Votre espace est plein. Supprimez d'abord un fichier.",
        )
      }
    } catch (e) {
      setError(e instanceof Error ? e.message : "La copie n'a pas été gardée. Réessayez.")
    } finally {
      setIsSaving(false)
    }
  }

  return (
    <>
      <input
        ref={input}
        type="file"
        accept={ACCEPTED_FILES}
        className="hidden"
        aria-label="Choisir la copie à garder"
        onChange={(event) => {
          const file = event.target.files?.[0]
          event.target.value = ""
          if (file) void save(file)
        }}
      />
      <Button
        variant="outline"
        size="sm"
        disabled={isSaving}
        title="Magifin a lu ce document sans en garder de copie"
        onClick={() => input.current?.click()}
      >
        {isSaving ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <Paperclip className="mr-2 h-4 w-4" />}
        Garder une copie
      </Button>
      {error && (
        <p role="alert" className="w-full text-sm text-destructive">
          {error}
        </p>
      )}
    </>
  )
}
