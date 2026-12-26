import Link from "next/link"
import { ArrowRight } from "lucide-react"
import { DocumentStatus } from "@/components/documents/document-status"
import { Button } from "@/components/ui/button"
import type { NeededDocument } from "@/lib/dashboard-items"
import { buildImportUrl, buildResumeUrl, type FolderTab } from "@/lib/resume-url"

interface DocumentsTabProps {
  documents: NeededDocument[]
  simulationId: string
  onOpenTab: (tab: FolderTab) => void
}

/** The papers this declaration needs. The files themselves are kept on the page Documents. */
export function DocumentsTab({ documents, simulationId, onOpenTab }: DocumentsTabProps) {
  return (
    <div className="space-y-8">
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
          <Link href={buildImportUrl(simulationId, "folder")}>Importer le PDF</Link>
        </Button>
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
                  <span className="block font-semibold text-card-foreground">{doc.name}</span>
                  <span className="block text-sm text-muted-foreground">{doc.category}</span>
                </span>
                <span className="flex flex-wrap items-center gap-3">
                  <DocumentStatus state={doc.state} />
                  {doc.state === "missing" && (
                    <Button variant="outline" size="sm" asChild>
                      <Link href={buildResumeUrl(doc.stepId, simulationId)} aria-label={`Ajouter : ${doc.name}`}>
                        Ajouter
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
            <Link href="/dashboard/documents">Ajouter une fiche ou un fichier</Link>
          </Button>
          <Button onClick={() => onOpenTab("remplir")}>
            Remplir ma déclaration
            <ArrowRight className="ml-2 h-4 w-4" />
          </Button>
        </div>
      </section>
    </div>
  )
}
