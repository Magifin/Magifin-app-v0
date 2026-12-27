"use client"

import { useState } from "react"
import Link from "next/link"
import { useRouter } from "next/navigation"
import { ArrowRight } from "lucide-react"
import { CertificateDialog } from "@/components/documents/certificate-dialog"
import { DocumentStatus } from "@/components/documents/document-status"
import { OpenFiles, PaperName } from "@/components/documents/open-files"
import { Button } from "@/components/ui/button"
import type { NeededDocument } from "@/lib/dashboard-items"
import { getDefaultTaxYear } from "@/lib/fiscal/tax-year"
import { buildImportUrl, buildResumeUrl, type FolderTab } from "@/lib/resume-url"
import { useDocuments } from "@/lib/use-documents"
import type { ChangeAnswers, WizardAnswers } from "@/lib/wizard/answers"
import { addCopy } from "@/lib/wizard/certificate"

interface DocumentsTabProps {
  answers: WizardAnswers
  documents: NeededDocument[]
  simulationId: string
  onChangeAnswers: ChangeAnswers
  onOpenTab: (tab: FolderTab) => void
}

/** The papers this declaration needs. The files themselves are kept on the page Documents. */
export function DocumentsTab({ answers, documents, simulationId, onChangeAnswers, onOpenTab }: DocumentsTabProps) {
  const router = useRouter()
  const files = useDocuments()
  const { importedYear, keptDocuments } = answers
  const importUrl = buildImportUrl(simulationId, "folderDocuments")
  const taxYear = answers.taxYear ?? getDefaultTaxYear()
  const [isReaderOpen, setIsReaderOpen] = useState(false)
  return (
    <div className="space-y-8">
      <section className="flex flex-col items-start gap-4 rounded-2xl bg-accent/10 p-6 sm:flex-row sm:items-center sm:justify-between">
        <div className="max-w-md">
          <h2 className="font-[family-name:var(--font-heading)] text-lg font-bold text-foreground">
            Votre déclaration MyMinfin
          </h2>
          <p className="mt-1 text-sm text-foreground">
            {importedYear
              ? "Magifin en a repris les montants."
              : "Importez le PDF pré-rempli : vos réponses se remplissent toutes seules."}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-3">
          {importedYear && <DocumentStatus state="return" label={`Déclaration ${importedYear} ajoutée`} />}
          {importedYear && (
            <OpenFiles
              ids={keptDocuments.taxReturn ?? []}
              files={files}
              attach={{
                category: "official",
                year: importedYear - 1,
                onAttach: (id) => onChangeAnswers((current) => addCopy(current, "taxReturn", id)),
              }}
            />
          )}
          <Button variant={importedYear ? "outline" : "default"} size={importedYear ? "sm" : "default"} asChild>
            <Link href={importUrl}>{importedYear ? "Remplacer le PDF" : "Importer le PDF"}</Link>
          </Button>
        </div>
      </section>

      <section>
        <h2 className="font-[family-name:var(--font-heading)] text-lg font-bold text-foreground">
          Fiches et attestations à réunir
        </h2>
        {documents.length > 0 && (
          <p className="mt-1 max-w-2xl text-sm text-muted-foreground">
            Gardez ces papiers : ils prouvent les montants de votre déclaration. Vous voyez aussi d&apos;où vient
            chaque montant.
          </p>
        )}
        {documents.length === 0 ? (
          <p className="mt-2 text-sm text-muted-foreground">
            Aucun document n&apos;est nécessaire selon vos réponses.
          </p>
        ) : (
          <ul className="mt-3 divide-y divide-border border-y border-border">
            {documents.map((doc) => (
              <li key={doc.id} className="flex min-h-16 flex-wrap items-center justify-between gap-x-4 gap-y-2 py-3">
                <span>
                  <span className="block font-semibold text-card-foreground">
                    <PaperName ids={doc.fileIds} files={files}>
                      {doc.name}
                    </PaperName>
                  </span>
                  <span className="block text-sm text-muted-foreground">{doc.category}</span>
                </span>
                <span className="flex flex-wrap items-center gap-3">
                  <DocumentStatus state={doc.state} />
                  <OpenFiles
                    ids={doc.fileIds}
                    files={files}
                    attach={
                      doc.copyKey && doc.state === "certificate"
                        ? {
                            category: doc.group === "income" ? "income" : "advantages",
                            year: taxYear - 1,
                            onAttach: (id) => onChangeAnswers((current) => addCopy(current, doc.copyKey!, id)),
                          }
                        : undefined
                    }
                  />
                  {doc.isReadable && doc.state !== "certificate" && (
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => setIsReaderOpen(true)}
                      aria-label={`Ajouter la fiche : ${doc.name}`}
                    >
                      Ajouter la fiche
                    </Button>
                  )}
                  {doc.state === "missing" && (
                    <Button variant="outline" size="sm" asChild>
                      <Link href={buildResumeUrl(doc.stepId, simulationId)} aria-label={`Saisir le montant : ${doc.name}`}>
                        Saisir le montant
                      </Link>
                    </Button>
                  )}
                </span>
              </li>
            ))}
          </ul>
        )}
        <div className="mt-5 flex flex-wrap justify-between gap-3">
          <Button variant="outline" asChild>
            <Link href="/dashboard/documents">Voir tous mes documents</Link>
          </Button>
          <Button onClick={() => onOpenTab("remplir")}>
            Remplir ma déclaration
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
