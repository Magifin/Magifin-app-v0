import Link from "next/link"
import { FileText } from "lucide-react"
import { SpaceCard, SpaceRow } from "@/components/dashboard/space-card"
import { DocumentStatus } from "@/components/documents/document-status"
import { OpenFiles, isWithoutFile, stateWithFile } from "@/components/documents/open-files"
import { Button } from "@/components/ui/button"
import type { NeededDocument } from "@/lib/dashboard-items"
import { buildImportUrl, buildResumeUrl } from "@/lib/resume-url"
import type { UserDocuments } from "@/lib/use-documents"
import type { WizardAnswers } from "@/lib/wizard/answers"

interface MyDocumentsProps {
  simulationId: string
  answers: WizardAnswers
  documents: NeededDocument[]
  files: UserDocuments
  /** Opens the window that reads a certificate */
  onAdd: () => void
}

/** The papers of this declaration, each with its state and the one thing to do with it */
export function MyDocuments({ simulationId, answers, documents, files, onAdd }: MyDocumentsProps) {
  const { importedYear, keptDocuments } = answers
  const taxReturnIds = keptDocuments.taxReturn ?? []
  const isTaxReturnHere = Boolean(importedYear) && !isWithoutFile(taxReturnIds, files)
  return (
    <SpaceCard title="Mes documents">
      <ul className="flex flex-col gap-4">
        <SpaceRow
          title="Déclaration MyMinfin"
          status={
            <DocumentStatus
              state={isTaxReturnHere ? "return" : importedYear ? "read" : "absent"}
              label={isTaxReturnHere ? "PDF ajouté" : importedYear ? "PDF à ajouter" : undefined}
              className="text-xs"
            />
          }
        >
          {isTaxReturnHere ? (
            <OpenFiles ids={taxReturnIds} files={files} />
          ) : (
            <Button size="sm" asChild>
              <Link href={buildImportUrl(simulationId, "dashboard")} aria-label="Ajouter : déclaration MyMinfin">
                Ajouter
              </Link>
            </Button>
          )}
        </SpaceRow>
        {documents.map((doc) => {
          const state = stateWithFile(doc, files)
          return (
            <SpaceRow key={doc.id} title={doc.name} status={<DocumentStatus state={state} className="text-xs" />}>
              <OpenFiles ids={doc.fileIds} files={files} />
              {doc.isReadable && state !== "certificate" ? (
                <Button size="sm" onClick={onAdd} aria-label={`Ajouter : ${doc.name}`}>
                  Ajouter
                </Button>
              ) : (
                state === "missing" && (
                  <Button size="sm" asChild>
                    <Link href={buildResumeUrl(doc.stepId, simulationId)} aria-label={`Saisir le montant : ${doc.name}`}>
                      Saisir le montant
                    </Link>
                  </Button>
                )
              )}
            </SpaceRow>
          )
        })}
      </ul>
      <Button variant="outline" className="mt-6 w-full" asChild>
        <Link href="/dashboard/documents">
          <FileText className="h-4 w-4" />
          Voir tous mes documents
        </Link>
      </Button>
    </SpaceCard>
  )
}
