import { ExternalLink } from "lucide-react"
import { Button } from "@/components/ui/button"
import type { NeededDocument } from "@/lib/dashboard-items"
import type { StoredDocument } from "@/lib/supabase/types"
import type { UserDocuments } from "@/lib/use-documents"

const fileLink = ({ id, name }: StoredDocument) => ({
  href: `/api/documents/${id}/file`,
  target: "_blank",
  rel: "noopener noreferrer",
  title: name,
})

/** The kept copies of one paper, without the ones that were deleted. Null until they are loaded. */
export const getCopies = (ids: string[], { documents }: UserDocuments) =>
  documents && documents.filter((document) => ids.includes(document.id))

interface CopiesProps {
  ids: string[]
  files: UserDocuments
}

/** The amounts were read, but the file itself is not here: no room was left, or it was deleted */
export const isWithoutFile = (ids: string[], files: UserDocuments) => getCopies(ids, files)?.length === 0

/** Where the amount of a paper comes from. A certificate only counts as added when its file is here. */
export function stateWithFile({ state, fileIds, isReadable }: NeededDocument, files: UserDocuments) {
  if (state === "certificate") return isWithoutFile(fileIds, files) ? "read" : state
  const isKept = !isReadable && state !== "missing" && Boolean(getCopies(fileIds, files)?.length)
  return isKept ? "kept" : state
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

/** Opens the kept copies of one paper in a new tab */
export function OpenFiles({ ids, files }: CopiesProps) {
  const copies = getCopies(ids, files) ?? []
  return copies.map((copy, index) => (
    <Button key={copy.id} variant="outline" size="sm" className="min-w-24" asChild>
      <a {...fileLink(copy)} aria-label={`Ouvrir ${copy.name}`}>
        <ExternalLink className="h-4 w-4" />
        {copies.length > 1 ? `Ouvrir ${index + 1}` : "Ouvrir"}
      </a>
    </Button>
  ))
}
