"use client"

import { useState, type ReactNode } from "react"
import Link from "next/link"
import { useRouter } from "next/navigation"
import { Check, FileText } from "lucide-react"
import { CertificateDialog } from "@/components/documents/certificate-dialog"
import { AddOtherFile, FileActions, FileSpace } from "@/components/documents/file-space"
import { KeepPaper } from "@/components/documents/keep-paper"
import { getCopies, stateWithFile } from "@/components/documents/open-files"
import { BackLink } from "@/components/dashboard/back-link"
import { DashboardHeader } from "@/components/dashboard/header"
import { UnsavedSimulationBanner } from "@/components/unsaved-simulation-banner"
import { Button } from "@/components/ui/button"
import { Fold } from "@/components/ui/fold"
import { IconCircle } from "@/components/ui/icon-circle"
import { changeSimulation } from "@/lib/change-simulation"
import { getNeededDocuments, getProofs, type NeededDocument } from "@/lib/dashboard-items"
import { DOCUMENT_CATEGORIES } from "@/lib/documents"
import { getDefaultTaxYear } from "@/lib/fiscal/tax-year"
import { formatDeclarationYear } from "@/lib/format-declaration-year"
import { buildFolderUrl, buildImportUrl, buildResumeUrl } from "@/lib/resume-url"
import type { StoredDocument } from "@/lib/supabase/types"
import { useCurrentSimulation } from "@/lib/use-current-simulation"
import { useDocuments } from "@/lib/use-documents"
import { useUnlockedYears } from "@/lib/use-unlocked-years"
import { withDefaultAnswers, type WizardAnswers } from "@/lib/wizard/answers"

/** Where an amount comes from, once it is known */
const AMOUNT_TEXTS: Record<ReturnType<typeof stateWithFile>, string> = {
  missing: "",
  estimated: "",
  typed: "Montant déjà enregistré",
  certificate: "Montants repris de votre fiche",
  return: "Montants repris de votre déclaration",
  filled: "Montant déjà enregistré",
  read: "Montants repris, le fichier n'est pas gardé",
  kept: "Montant déjà enregistré",
}

const Section = ({ title, children }: { title: string; children: ReactNode }) => (
  <section>
    <h2 className="font-[family-name:var(--font-heading)] text-lg font-bold text-foreground">{title}</h2>
    <ul className="mt-4 flex flex-col gap-3">{children}</ul>
  </section>
)

interface RowProps {
  name: string
  text: string
  /** Where to find the paper */
  source?: string
  /** What the paper is about, small and grey */
  theme: string
  /** Orange: an amount is missing. Green: the file is here. Grey: only the file is missing. */
  tone: "todo" | "done" | "file"
  children?: ReactNode
}

const Row = ({ name, text, source, theme, tone, children }: RowProps) => (
  <li className="flex flex-wrap items-center gap-x-4 gap-y-3 rounded-xl border border-border bg-card px-5 py-4 shadow-sm">
    <IconCircle
      icon={tone === "done" ? Check : FileText}
      tone={tone === "done" ? "done" : "todo"}
      className={tone === "file" ? "bg-muted text-muted-foreground" : undefined}
    />
    <div className="min-w-0 flex-1 basis-52">
      <p className="font-medium break-words text-card-foreground">{name}</p>
      <p className="text-sm text-muted-foreground">
        {theme} · {tone === "todo" ? <span className="font-medium text-amber-800">{text}</span> : text}
        {source && ` · ${source}`}
      </p>
    </div>
    <div className="flex flex-wrap items-center gap-2 max-sm:w-full">{children}</div>
  </li>
)

export default function DocumentsPage() {
  const { simulation, loading, failed, update } = useCurrentSimulation()
  const files = useDocuments()
  const unlockedYears = useUnlockedYears()
  const router = useRouter()
  const [isReaderOpen, setIsReaderOpen] = useState(false)

  const isLoading = loading || (!files.documents && !files.error)
  const answers = simulation && withDefaultAnswers(simulation.wizard_answers)
  const documents = simulation ? getNeededDocuments(simulation.wizard_answers) : []
  const proofs = simulation ? getProofs(simulation.wizard_answers) : []
  const taxYear = simulation?.tax_year ?? getDefaultTaxYear()
  const importUrl = simulation ? buildImportUrl(simulation.id, "documents") : "/import?from=documents"

  const taxReturnIds = answers?.keptDocuments.taxReturn ?? []
  const taxReturns = getCopies(taxReturnIds, files) ?? []
  const importedYear = answers?.importedYear
  const copiesOf = (doc: NeededDocument) => getCopies(doc.fileIds, files) ?? []

  // An amount based on the payslip of one month still asks for the certificate of the year
  const isFilled = ({ state }: NeededDocument) => state !== "missing" && state !== "estimated"
  const isKept = (doc: NeededDocument) => doc.state !== "estimated" && copiesOf(doc).length > 0
  const withoutAmount = documents.filter((doc) => !isFilled(doc))
  const kept = documents.filter(isKept)
  // Papers whose amount is missing come first
  const toAdd = documents.filter((doc) => !isKept(doc)).sort((a, b) => Number(isFilled(a)) - Number(isFilled(b)))
  const isComplete = withoutAmount.length === 0
  const isTaxReturnHere = Boolean(importedYear) && taxReturns.length > 0

  const keptCount = kept.length + (isTaxReturnHere ? 1 : 0)
  // The MyMinfin return counts as one proof
  const proofCount = documents.length + 1

  const linkedIds = [...taxReturnIds, ...documents.flatMap((doc) => doc.fileIds)]
  const others = files.documents?.filter(({ id }) => !linkedIds.includes(id)) ?? []
  const isThisYear = (file: StoredDocument) => file.tax_year === null || file.tax_year === taxYear - 1
  const otherYears = others.filter((file) => !isThisYear(file))
  const othersHere = others.filter(isThisYear)

  const change = async (next: (answers: WizardAnswers) => WizardAnswers) => {
    if (simulation) update(await changeSimulation(simulation, next))
  }

  const keepPaper = (doc: NeededDocument) =>
    simulation && (
      <KeepPaper
        paper={doc}
        files={files}
        taxYear={simulation.tax_year}
        simulationId={simulation.id}
        onChange={change}
        variant="outline"
      />
    )
  const openStep = (doc: NeededDocument, label: string, variant: "default" | "outline" | "ghost") => (
    <Button variant={variant} size="sm" asChild>
      <Link href={buildResumeUrl(doc.stepId, simulation?.id)} aria-label={`${label} : ${doc.name}`}>
        {label}
      </Link>
    </Button>
  )
  const openReader = (doc: NeededDocument, label: string, variant: "default" | "outline") => (
    <Button
      variant={variant}
      size="sm"
      className="min-w-24"
      onClick={() => setIsReaderOpen(true)}
      aria-label={`${label} : ${doc.name}`}
    >
      {label}
    </Button>
  )
  const fileRow = (file: StoredDocument) => (
    <Row
      key={file.id}
      tone="done"
      name={file.name}
      theme={DOCUMENT_CATEGORIES.find(({ value }) => value === file.category)?.label ?? "Autres documents"}
      text={file.tax_year ? `Revenus de ${file.tax_year}` : "Toutes les années"}
    >
      <FileActions copies={[file]} files={files} />
    </Row>
  )

  const amountText = (doc: NeededDocument) =>
    doc.state === "missing"
      ? "Il manque le montant"
      : doc.state === "estimated"
        ? "Montant estimé avec votre fiche de paie"
        : AMOUNT_TEXTS[stateWithFile(doc, files)]

  return (
    <div>
      <UnsavedSimulationBanner />
      {simulation ? (
        <BackLink href={buildFolderUrl(simulation.id, "documents")}>{`Retour à « ${simulation.name} »`}</BackLink>
      ) : (
        <BackLink />
      )}
      <DashboardHeader
        title="Documents"
        description={
          simulation
            ? `Pour « ${simulation.name} », ${formatDeclarationYear(simulation.tax_year - 1)}.`
            : "Tous les documents de votre déclaration, au même endroit."
        }
      />

      {isLoading && (
        <div className="flex justify-center py-20">
          <div className="h-6 w-6 animate-spin rounded-full border-2 border-primary border-t-transparent" />
        </div>
      )}
      {(failed || files.error) && (
        <p role="alert" className="mb-6 text-sm text-destructive">
          Vos documents n&apos;ont pas pu être chargés. Rechargez la page pour réessayer.
        </p>
      )}

      {!isLoading && (
        <div className="flex flex-col gap-10">
          {!failed && !simulation && (
            <div className="rounded-2xl border border-border bg-card p-8 text-center">
              <p className="text-sm text-muted-foreground">
                La liste dépend de vos réponses. Commencez une simulation pour la voir.
              </p>
              <Button className="mt-6" asChild>
                <Link href="/wizard?new=true">Commencer une simulation</Link>
              </Button>
            </div>
          )}

          {simulation && (
            <>
              <section className="flex flex-wrap items-center gap-x-8 gap-y-5 rounded-2xl border border-border bg-card p-6 shadow-sm">
                <div className="min-w-0 flex-1 basis-72">
                  <h2 className="font-[family-name:var(--font-heading)] text-xl font-bold text-foreground">
                    {`${keptCount} preuve${keptCount > 1 ? "s" : ""} gardée${keptCount > 1 ? "s" : ""} sur ${proofCount}`}
                  </h2>
                  <p className="mt-1 text-sm text-balance text-muted-foreground">
                    L&apos;administration peut vous demander vos preuves pendant 7&nbsp;ans. Gardez-les ici, prêtes à montrer.
                  </p>
                  {!isComplete && (
                    <p className="mt-2 text-sm font-medium text-amber-800">
                      {`Il manque encore ${withoutAmount.length} montant${withoutAmount.length > 1 ? "s" : ""} pour votre calcul.`}
                    </p>
                  )}
                  <div className="mt-4 h-2 max-w-md overflow-hidden rounded-full bg-border" aria-hidden>
                    <div
                      className="h-full rounded-full bg-primary transition-[width]"
                      style={{ width: `${(keptCount / proofCount) * 100}%` }}
                    />
                  </div>
                </div>
                <div className="flex flex-wrap gap-3 max-sm:w-full max-sm:flex-col">
                  <Button
                    variant={isComplete ? "outline" : "default"}
                    className={isComplete ? "order-last" : undefined}
                    onClick={() => setIsReaderOpen(true)}
                  >
                    Ajouter un document
                  </Button>
                  <Button variant={isComplete ? "default" : "outline"} asChild>
                    <Link href={buildFolderUrl(simulation.id, "remplir")}>Finaliser ma déclaration</Link>
                  </Button>
                </div>
              </section>

              {keptCount < proofCount && (
                <Section title="Preuves à ajouter">
                  {toAdd.map((doc) => (
                    <Row
                      key={doc.id}
                      tone={isFilled(doc) ? "file" : "todo"}
                      name={doc.name}
                      theme={doc.theme}
                      text={amountText(doc)}
                      source={isFilled(doc) ? undefined : doc.source}
                    >
                      <FileActions copies={copiesOf(doc)} files={files} />
                      {doc.state === "missing" && openStep(doc, "Écrire le montant", "ghost")}
                      {doc.state === "typed" && openStep(doc, "Modifier le montant", "ghost")}
                      {doc.isReadable ? openReader(doc, "Ajouter", isFilled(doc) ? "outline" : "default") : keepPaper(doc)}
                    </Row>
                  ))}
                  {!isTaxReturnHere && (
                    <Row
                      name="Votre déclaration MyMinfin"
                      theme="Déclaration"
                      tone="file"
                      text={importedYear ? "Montants repris, le PDF n'est pas gardé" : "Le PDF pré-rempli, à télécharger sur MyMinfin"}
                    >
                      <Button variant="outline" size="sm" className="min-w-24" asChild>
                        <Link href={importUrl} aria-label="Ajouter : votre déclaration MyMinfin">
                          Ajouter
                        </Link>
                      </Button>
                    </Row>
                  )}
                </Section>
              )}
            </>
          )}

          {(keptCount > 0 || othersHere.length > 0) && (
            <Section title="Preuves gardées">
              {isTaxReturnHere && (
                <Row tone="done" name="Votre déclaration MyMinfin" theme="Déclaration" text="Montants repris de votre PDF">
                  <Button variant="outline" size="sm" asChild>
                    <Link href={importUrl}>Remplacer le PDF</Link>
                  </Button>
                  <FileActions copies={taxReturns} files={files} />
                </Row>
              )}
              {kept.map((doc) => (
                <Row
                  key={doc.id}
                  tone={isFilled(doc) ? "done" : "todo"}
                  name={doc.name}
                  theme={doc.theme}
                  text={amountText(doc)}
                >
                  {!isFilled(doc) && openStep(doc, "Écrire le montant", "default")}
                  {doc.isReadable && openReader(doc, "Ajouter une autre fiche", "outline")}
                  <FileActions copies={copiesOf(doc)} files={files} />
                </Row>
              ))}
              {othersHere.map(fileRow)}
            </Section>
          )}

          <section className="divide-y divide-border border-y border-border">
            <Fold title="Ajouter un autre document">
              <p className="mb-4 text-sm text-muted-foreground">
                Avertissement-extrait de rôle, courrier du fisc, contrat. Magifin le garde sans le lire.
              </p>
              <div className="mb-5">
                <AddOtherFile files={files} unlockedYears={unlockedYears} taxYear={taxYear} />
              </div>
            </Fold>
            {proofs.length > 0 && (
              <Fold title="À garder chez vous">
                <p className="text-sm text-muted-foreground">
                  Ne les envoyez pas. Montrez-les seulement si l&apos;administration les demande, jusqu&apos;à 7 ans après.
                </p>
                <ul className="mt-3 mb-5 space-y-3">
                  {proofs.map(({ id, name, text }) => (
                    <li key={id} className="text-sm">
                      <span className="font-medium text-foreground">{name}</span>
                      <span className="block text-muted-foreground">{text}</span>
                    </li>
                  ))}
                </ul>
              </Fold>
            )}
            {otherYears.length > 0 && (
              <Fold title={`Fichiers d'autres années (${otherYears.length})`}>
                <ul className="mb-5 flex flex-col gap-3">{otherYears.map(fileRow)}</ul>
              </Fold>
            )}
          </section>

          <FileSpace files={files} unlockedYears={unlockedYears} taxYear={taxYear} simulationId={simulation?.id} />
        </div>
      )}

      {simulation && answers && isReaderOpen && (
        <CertificateDialog
          answers={answers}
          taxYear={simulation.tax_year}
          simulationId={simulation.id}
          importUrl={importUrl}
          onClose={() => setIsReaderOpen(false)}
          onApply={change}
          onOpenStep={(stepId) => router.push(buildResumeUrl(stepId, simulation.id))}
          files={files}
        />
      )}
    </div>
  )
}
