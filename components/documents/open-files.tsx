import { ExternalLink } from "lucide-react"
import { Button } from "@/components/ui/button"
import type { StoredDocument } from "@/lib/supabase/types"

interface OpenFilesProps {
  ids: string[]
  /** Null until they are loaded. A file that was deleted has no button any more. */
  documents: StoredDocument[] | null
}

/** Opens the kept copies of one paper, each in a new tab */
export function OpenFiles({ ids, documents }: OpenFilesProps) {
  const files = documents?.filter((document) => ids.includes(document.id)) ?? []
  return files.map((file, index) => (
    <Button key={file.id} variant="outline" size="sm" asChild>
      <a
        href={`/api/documents/${file.id}/file`}
        target="_blank"
        rel="noopener noreferrer"
        title={file.name}
        aria-label={`Ouvrir ${file.name}`}
      >
        <ExternalLink className="mr-2 h-4 w-4" />
        {files.length > 1 ? `Ouvrir ${index + 1}` : "Ouvrir"}
      </a>
    </Button>
  ))
}
