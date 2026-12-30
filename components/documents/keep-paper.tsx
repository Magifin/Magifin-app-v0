"use client"

import { useState } from "react"
import Link from "next/link"
import { useKeepCopy } from "@/components/documents/keep-copy"
import { isWithoutFile } from "@/components/documents/open-files"
import { PdfDropzone } from "@/components/documents/pdf-dropzone"
import { Button } from "@/components/ui/button"
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { linkPaper, type NeededDocument } from "@/lib/dashboard-items"
import { FREE_DOCUMENTS, getFileProblem } from "@/lib/documents"
import { PRICES, buildOffersUrl } from "@/lib/offers"
import type { UserDocuments } from "@/lib/use-documents"
import type { ChangeAnswers } from "@/lib/wizard/answers"

interface KeepPaperProps {
  paper: NeededDocument
  files: UserDocuments
  taxYear: number
  simulationId: string
  /** Saves the link between the declaration and the file */
  onChange: ChangeAnswers
  /** Outlined when something else comes first */
  variant?: "default" | "outline"
}

function KeepPaperDialog({
  paper,
  files,
  taxYear,
  simulationId,
  onChange,
  onClose,
}: KeepPaperProps & { onClose: () => void }) {
  const copy = useKeepCopy(files)
  const [isSaving, setIsSaving] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const save = async (file: File) => {
    const problem = getFileProblem(file)
    setError(problem)
    if (problem) return
    setIsSaving(true)
    try {
      const fileId = await copy.keep(file, paper.group === "income" ? "income" : "advantages", taxYear - 1)
      if (!fileId) throw new Error("Votre espace est plein. Supprimez un fichier pour en ajouter un autre.")
      await onChange((answers) => linkPaper(answers, paper.id, fileId))
      onClose()
    } catch (e) {
      setError(e instanceof Error ? e.message : "Le document n'a pas été gardé. Veuillez réessayer.")
      setIsSaving(false)
    }
  }

  return (
    <Dialog open onOpenChange={(open) => !open && !isSaving && onClose()}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{paper.name}</DialogTitle>
          <DialogDescription>
            Gardez ce document ici, au cas où l&apos;administration le demande. Magifin ne le lit pas : vos montants ne
            changent pas.
          </DialogDescription>
        </DialogHeader>
        {copy.isFull && copy.isFree ? (
          <>
            <p className="text-sm text-foreground">
              Vos {FREE_DOCUMENTS} fichiers gratuits sont utilisés. Débloquez votre déclaration pour en garder plus.
            </p>
            <Button asChild>
              <Link href={buildOffersUrl({ simulationId, tab: "documents", taxYear, offer: "declaration" })}>
                Débloquer pour {PRICES.declaration}&nbsp;€
              </Link>
            </Button>
          </>
        ) : (
          <PdfDropzone label={paper.name} isReading={isSaving} busyText="Envoi de votre document…" onFile={save} withPhotos />
        )}
        {error && (
          <p role="alert" className="text-sm text-destructive">
            {error}
          </p>
        )}
      </DialogContent>
    </Dialog>
  )
}

/** Adds the file of a paper that Magifin can't read. Nothing when the file is already here. */
export function KeepPaper(props: KeepPaperProps) {
  const { paper, files, variant } = props
  const [isOpen, setIsOpen] = useState(false)
  if (paper.isReadable || !isWithoutFile(paper.fileIds, files)) return null
  return (
    <>
      <Button size="sm" variant={variant} className="min-w-24" onClick={() => setIsOpen(true)} aria-label={`Ajouter : ${paper.name}`}>
        Ajouter
      </Button>
      {isOpen && <KeepPaperDialog {...props} onClose={() => setIsOpen(false)} />}
    </>
  )
}
