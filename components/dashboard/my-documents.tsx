import Link from "next/link"
import { Check, FileText } from "lucide-react"
import { SpaceCard, SpaceList, SpaceRow } from "@/components/dashboard/space-card"
import { DocumentStatus } from "@/components/documents/document-status"
import { KeepPaper } from "@/components/documents/keep-paper"
import { OpenFiles, isWithoutFile, stateWithFile } from "@/components/documents/open-files"
import { Button } from "@/components/ui/button"
import type { NeededDocument } from "@/lib/dashboard-items"
import { buildImportUrl, buildResumeUrl } from "@/lib/resume-url"
import type { UserDocuments } from "@/lib/use-documents"
import type { ChangeAnswers, WizardAnswers } from "@/lib/wizard/answers"

interface MyDocumentsProps {
  simulationId: string
  taxYear: number
  answers: WizardAnswers
  documents: NeededDocument[]
  files: UserDocuments
  /** Opens the window that reads a certificate */
  onAdd: () => void
  onChange: ChangeAnswers
}

/** The others are on the page Documents */
const MAX_ROWS = 4

/** The papers of this declaration, each with its state and the one thing to do with it */
export function MyDocuments({ simulationId, taxYear, answers, documents, files, onAdd, onChange }: MyDocumentsProps) {
  const { importedYear, keptDocuments } = answers
  const taxReturnIds = keptDocuments.taxReturn ?? []
  const isTaxReturnHere = Boolean(importedYear) && !isWithoutFile(taxReturnIds, files)
  // A paper whose amount is known only has to be kept, so it does not ask for anything here
  const isSettled = (doc: NeededDocument) => doc.filledIn && !doc.fileIds.length
  const settled = documents.filter(isSettled)
  const shown = documents.filter((doc) => !isSettled(doc)).slice(0, MAX_ROWS)
  return (
    <SpaceCard
      title="Mes documents"
      footer={
        <Button variant="outline" className="w-full" asChild>
          <Link href="/dashboard/documents">
            <FileText className="h-4 w-4" />
            Voir tous mes documents{documents.length > shown.length && ` (${documents.length + 1})`}
          </Link>
        </Button>
      }
    >
      <SpaceList>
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
            <Button size="sm" className="min-w-24" asChild>
              <Link href={buildImportUrl(simulationId, "dashboard")} aria-label="Ajouter : déclaration MyMinfin">
                Ajouter
              </Link>
            </Button>
          )}
        </SpaceRow>
        {shown.map((doc) => {
          const state = stateWithFile(doc, files)
          return (
            <SpaceRow key={doc.id} title={doc.name} status={<DocumentStatus state={state} className="text-xs" />}>
              <OpenFiles ids={doc.fileIds} files={files} />
              {doc.isReadable && state !== "certificate" ? (
                <Button
                  size="sm"
                  className="min-w-24"
                  onClick={onAdd}
                  aria-label={`Ajouter : ${doc.name}`}
                >
                  Ajouter
                </Button>
              ) : state === "missing" ? (
                <Button size="sm" asChild>
                  <Link href={buildResumeUrl(doc.stepId, simulationId)} aria-label={`Saisir le montant : ${doc.name}`}>
                    Saisir le montant
                  </Link>
                </Button>
              ) : (
                <KeepPaper paper={doc} {...{ files, taxYear, simulationId, onChange }} />
              )}
            </SpaceRow>
          )
        })}
        {settled.length > 0 && (
          <SpaceRow
            title="À garder chez vous"
            status={
              <>
                Montants déjà remplis, rien à faire.
                <ul className="mt-3 space-y-2.5">
                  {settled.map(({ id, name }) => (
                    <li key={id} className="flex items-center gap-2 text-sm text-card-foreground">
                      <Check className="h-4 w-4 shrink-0 text-primary" aria-hidden />
                      {name}
                    </li>
                  ))}
                </ul>
              </>
            }
          />
        )}
      </SpaceList>
    </SpaceCard>
  )
}
