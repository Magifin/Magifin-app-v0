"use client"

import { useState, type ReactNode } from "react"
import Link from "next/link"
import { useRouter } from "next/navigation"
import { ArrowRight } from "lucide-react"
import { CertificateDialog } from "@/components/documents/certificate-dialog"
import { DocumentStatus } from "@/components/documents/document-status"
import { KeepPaper } from "@/components/documents/keep-paper"
import { OpenFiles, PaperName, isWithoutFile, stateWithFile } from "@/components/documents/open-files"
import { Button } from "@/components/ui/button"
import type { NeededDocument } from "@/lib/dashboard-items"
import { getDefaultTaxYear } from "@/lib/fiscal/tax-year"
import { buildImportUrl, buildResumeUrl, type FolderTab } from "@/lib/resume-url"
import { useDocuments, type UserDocuments } from "@/lib/use-documents"
import { cn } from "@/lib/utils"
import type { ChangeAnswers, WizardAnswers } from "@/lib/wizard/answers"

interface DocumentsTabProps {
  answers: WizardAnswers
  documents: NeededDocument[]
  simulationId: string
  onChangeAnswers: ChangeAnswers
  onOpenTab: (tab: FolderTab) => void
}

interface PaperRowProps {
  ids: string[]
  files: UserDocuments
  name: string
  text: string
  children: ReactNode
}

const PaperRow = ({ ids, files, name, text, children }: PaperRowProps) => (
  <li className="flex min-h-16 flex-wrap items-center justify-between gap-x-4 gap-y-2 py-3">
    <span>
      <span className="block font-semibold text-card-foreground">
        <PaperName ids={ids} files={files}>
          {name}
        </PaperName>
      </span>
      <span className="block text-sm text-muted-foreground">{text}</span>
    </span>
    <span className="flex flex-wrap items-center gap-3">{children}</span>
  </li>
)

/** The papers this declaration needs. The files themselves are kept on the page Documents. */
export function DocumentsTab({ answers, documents, simulationId, onChangeAnswers, onOpenTab }: DocumentsTabProps) {
  const router = useRouter()
  const files = useDocuments()
  const { importedYear, keptDocuments } = answers
  const importUrl = buildImportUrl(simulationId, "folderDocuments")
  const taxYear = answers.taxYear ?? getDefaultTaxYear()
  const taxReturnIds = keptDocuments.taxReturn ?? []
  const isTaxReturnHere = Boolean(importedYear) && !isWithoutFile(taxReturnIds, files)
  const hasRows = Boolean(importedYear) || documents.length > 0
  const stateOf = (doc: NeededDocument) => stateWithFile(doc, files)
  const [isReaderOpen, setIsReaderOpen] = useState(false)
  return (
    <div className="space-y-8">
      {!importedYear && (
        <section className="flex flex-col items-start gap-4 rounded-2xl bg-accent/10 p-6 sm:flex-row sm:items-center sm:justify-between">
          <div className="max-w-md">
            <h2 className="font-[family-name:var(--font-heading)] text-lg font-bold text-foreground">
              Votre déclaration MyMinfin
            </h2>
            <p className="mt-1 text-sm text-foreground">
              Importez le PDF pré-rempli : vos réponses se remplissent toutes seules.
            </p>
          </div>
          <Button asChild>
            <Link href={importUrl}>Importer le PDF</Link>
          </Button>
        </section>
      )}

      <section>
        <h2
          className={cn(
            importedYear
              ? "sr-only"
              : "mb-3 font-[family-name:var(--font-heading)] text-lg font-bold text-foreground",
          )}
        >
          {importedYear ? "Documents de cette déclaration" : "Fiches et attestations à réunir"}
        </h2>
        {!hasRows ? (
          <p className="text-sm text-muted-foreground">
            Aucun document n&apos;est nécessaire selon vos réponses.
          </p>
        ) : (
          <ul className={cn("divide-y divide-border border-b border-border", !importedYear && "border-t")}>
            {importedYear && (
              <PaperRow ids={taxReturnIds} files={files} name="Déclaration MyMinfin" text={`Déclaration ${importedYear}`}>
                <DocumentStatus
                  state={isTaxReturnHere ? "return" : "read"}
                  label={isTaxReturnHere ? "PDF ajouté" : "PDF à ajouter"}
                />
                <OpenFiles ids={taxReturnIds} files={files} />
                <Button variant="outline" size="sm" asChild>
                  <Link href={importUrl}>{isTaxReturnHere ? "Remplacer le PDF" : "Ajouter le PDF"}</Link>
                </Button>
              </PaperRow>
            )}
            {documents.map((doc) => (
              <PaperRow key={doc.id} ids={doc.fileIds} files={files} name={doc.name} text={doc.category}>
                <DocumentStatus state={stateOf(doc)} />
                <OpenFiles ids={doc.fileIds} files={files} />
                {doc.isReadable && stateOf(doc) !== "certificate" && (
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => setIsReaderOpen(true)}
                    aria-label={`Ajouter la fiche : ${doc.name}`}
                  >
                    Ajouter la fiche
                  </Button>
                )}
                <KeepPaper
                  paper={doc}
                  {...{ files, taxYear, simulationId }}
                  onChange={onChangeAnswers}
                  variant="outline"
                />
                {doc.state === "missing" && (
                  <Button variant="outline" size="sm" asChild>
                    <Link href={buildResumeUrl(doc.stepId, simulationId)} aria-label={`Saisir le montant : ${doc.name}`}>
                      Saisir le montant
                    </Link>
                  </Button>
                )}
              </PaperRow>
            ))}
          </ul>
        )}
        <div className="mt-5 flex flex-wrap justify-between gap-3">
          <Button variant="outline" asChild>
            <Link href="/dashboard/documents">Voir tous mes documents</Link>
          </Button>
          <Button onClick={() => onOpenTab("remplir")}>
            Finaliser ma déclaration
            <ArrowRight className="ml-2 h-4 w-4" />
          </Button>
        </div>
      </section>

      {isReaderOpen && (
        <CertificateDialog
          answers={answers}
          taxYear={taxYear}
          simulationId={simulationId}
          importUrl={importUrl}
          onClose={() => setIsReaderOpen(false)}
          onApply={onChangeAnswers}
          onOpenStep={(stepId) => router.push(buildResumeUrl(stepId, simulationId))}
          files={files}
        />
      )}
    </div>
  )
}
