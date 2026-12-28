"use client"

import type { ReactNode } from "react"
import Link from "next/link"
import { CircleAlert, ExternalLink, FileCheck2 } from "lucide-react"
import { StatusLine } from "@/components/documents/document-status"
import { Button } from "@/components/ui/button"
import { buildImportUrl } from "@/lib/resume-url"
import { useWaitingFiles } from "@/lib/use-waiting-files"
import type { WizardAnswers } from "@/lib/wizard-store"

const TAX_RETURN = "Votre déclaration MyMinfin"

/** The file is only in this browser, so there is no address to link to */
function openFile(file: File) {
  const url = URL.createObjectURL(file)
  window.open(url, "_blank")
  setTimeout(() => URL.revokeObjectURL(url), 60_000)
}

const Row = ({ name, text, children }: { name: string; text: string; children: ReactNode }) => (
  <li className="flex flex-wrap items-center justify-between gap-x-6 gap-y-3 py-4">
    <div className="min-w-0 flex-1 basis-60">
      <p className="text-sm font-medium text-card-foreground">{name}</p>
      <p className="text-sm break-words text-muted-foreground">{text}</p>
    </div>
    <div className="flex flex-wrap items-center gap-3">{children}</div>
  </li>
)

/** Shows a visitor that the documents they added are still here, and that they go along to the account */
export function VisitorDocuments({ answers }: { answers: WizardAnswers }) {
  const files = useWaitingFiles(answers)
  if (!files) return null
  const taxReturnIds = answers.keptDocuments.taxReturn ?? []
  const hasTaxReturn = files.some(({ id }) => taxReturnIds.includes(id))
  const importUrl = buildImportUrl(undefined, "results")

  return (
    <section className="rounded-2xl border border-border bg-card p-6 shadow-sm">
      <h2 className="font-[family-name:var(--font-heading)] text-lg font-bold text-card-foreground">Vos documents</h2>
      <ul className="mt-1 divide-y divide-border">
        {!hasTaxReturn && (
          <Row
            name={TAX_RETURN}
            text={
              answers.importedYear
                ? "Vos montants sont repris, mais le PDF n'est plus sur cet appareil."
                : "Ajoutez le PDF : vos réponses se remplissent toutes seules."
            }
          >
            {answers.importedYear && <StatusLine icon={CircleAlert} tone="todo" label="PDF à ajouter" />}
            <Button size="sm" variant="outline" asChild>
              <Link href={importUrl}>Ajouter le PDF</Link>
            </Button>
          </Row>
        )}
        {files.map(({ id, file }) => {
          const isTaxReturn = taxReturnIds.includes(id)
          return (
            <Row key={id} name={isTaxReturn ? TAX_RETURN : "Votre fiche"} text={file.name}>
              <StatusLine icon={FileCheck2} tone="done" label={isTaxReturn ? "PDF ajouté" : "Fiche ajoutée"} />
              <Button size="sm" variant="outline" aria-label={`Ouvrir ${file.name}`} onClick={() => openFile(file)}>
                <ExternalLink className="h-4 w-4" />
                Ouvrir
              </Button>
              {isTaxReturn && (
                <Button size="sm" variant="outline" asChild>
                  <Link href={importUrl}>Remplacer le PDF</Link>
                </Button>
              )}
            </Row>
          )
        })}
      </ul>
      {files.length > 0 && (
        <p className="text-sm text-muted-foreground">
          Créez votre compte gratuit dans les 24&nbsp;heures&nbsp;:{" "}
          {files.length > 1 ? "ces documents y seront ajoutés" : "ce document y sera ajouté"} automatiquement.
        </p>
      )}
    </section>
  )
}
