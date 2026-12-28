"use client"

import { useState, type ReactNode } from "react"
import Link from "next/link"
import { useRouter } from "next/navigation"
import { ClipboardList, FileSearch, FileText, FileUp, Folder, Landmark, ShieldCheck } from "lucide-react"
import { AdvantageHints } from "@/components/documents/advantage-hints"
import { CertificateDialog } from "@/components/documents/certificate-dialog"
import { DocumentStatus } from "@/components/documents/document-status"
import { KeepPaper } from "@/components/documents/keep-paper"
import { OpenFiles, PaperName, isWithoutFile, stateWithFile } from "@/components/documents/open-files"
import { MyFiles } from "@/components/documents/my-files"
import { BackLink } from "@/components/dashboard/back-link"
import { UnsavedSimulationBanner } from "@/components/unsaved-simulation-banner"
import { DashboardHeader } from "@/components/dashboard/header"
import { Button } from "@/components/ui/button"
import { changeSimulation } from "@/lib/change-simulation"
import { getNeededDocuments, getProofs, type NeededDocument } from "@/lib/dashboard-items"
import { getIncompleteItems } from "@/lib/optimisations"
import { getDefaultTaxYear } from "@/lib/fiscal/tax-year"
import { formatDeclarationYear } from "@/lib/format-declaration-year"
import { buildFolderUrl, buildImportUrl, buildResumeUrl } from "@/lib/resume-url"
import { useCurrentSimulation } from "@/lib/use-current-simulation"
import { useDocuments } from "@/lib/use-documents"
import { useUnlockedYears } from "@/lib/use-unlocked-years"
import { cn } from "@/lib/utils"
import { withDefaultAnswers, type WizardAnswers } from "@/lib/wizard/answers"
import { readsPayslips } from "@/lib/wizard/payslip"

/** Useful for everyone, whatever the answers */
const OFFICIAL_DOCUMENTS = [
  {
    name: "Avertissement-extrait de rôle",
    text: "Le calcul officiel de votre impôt. Il contient aussi votre taux moyen et vos pertes à reporter.",
  },
  {
    name: "Courriers du SPF Finances",
    text: "Demandes de renseignements, rectifications, réponses à une réclamation ou preuves de paiement.",
  },
]
const OTHER_DOCUMENTS = [
  {
    name: "Contrats et divers",
    text: "Contrat de travail, bail, contrat d'assurance, ou tout document que vous ne savez pas où ranger.",
  },
]

function Section({ title, text, children }: { title: string; text: string; children: ReactNode }) {
  return (
    <section>
      <h2 className="font-[family-name:var(--font-heading)] text-lg font-bold text-foreground">{title}</h2>
      <p className="mt-1 text-sm text-muted-foreground">{text}</p>
      <div className="mt-4 flex flex-col gap-3">{children}</div>
    </section>
  )
}

/** What a category holds, when the answers ask for nothing in it */
const Nothing = ({ children }: { children: ReactNode }) => (
  <p className="rounded-xl border border-dashed border-border p-5 text-sm text-muted-foreground">{children}</p>
)

interface RowProps {
  icon: typeof FileText
  name: ReactNode
  text: string
  /** The document itself is in Magifin, or its amounts are */
  isAdded?: boolean
  children?: ReactNode
}

const Row = ({ icon: Icon, name, text, isAdded = false, children }: RowProps) => (
  <div className="flex flex-wrap items-center gap-4 rounded-xl border border-border bg-card p-5 shadow-sm">
    <div
      className={cn(
        "flex h-10 w-10 shrink-0 items-center justify-center rounded-lg",
        isAdded ? "bg-accent/15 text-primary" : "bg-muted text-muted-foreground",
      )}
    >
      <Icon className="h-5 w-5" />
    </div>
    <div className="min-w-0 flex-1 basis-48">
      <p className="font-medium text-card-foreground">{name}</p>
      <p className="text-sm text-muted-foreground">{text}</p>
    </div>
    {children}
  </div>
)

export default function DocumentsPage() {
  const { simulation, loading, failed, update } = useCurrentSimulation()
  const files = useDocuments()
  const unlockedYears = useUnlockedYears()
  const router = useRouter()
  const [isReaderOpen, setIsReaderOpen] = useState(false)
  const documents = simulation ? getNeededDocuments(simulation.wizard_answers) : []
  const proofs = simulation ? getProofs(simulation.wizard_answers) : []

  const answers = simulation && withDefaultAnswers(simulation.wizard_answers)
  const importedYear = answers?.importedYear
  const incompleteCount = answers ? getIncompleteItems(answers).length : 0

  const isEmpty = !loading && !failed && !simulation

  const change = async (next: (answers: WizardAnswers) => WizardAnswers) => {
    if (simulation) update(await changeSimulation(simulation, next))
  }

  const taxReturnIds = answers?.keptDocuments.taxReturn ?? []
  const isTaxReturnHere = Boolean(importedYear) && !isWithoutFile(taxReturnIds, files)

  const stateOf = (doc: NeededDocument) => stateWithFile(doc, files)
  const row = (doc: NeededDocument) => (
    <Row
      key={doc.id}
      icon={FileText}
      name={
        <PaperName ids={doc.fileIds} files={files}>
          {doc.name}
        </PaperName>
      }
      text={doc.category}
      isAdded={["certificate", "return", "kept"].includes(stateOf(doc))}
    >
      <DocumentStatus state={stateOf(doc)} />
      <div className="flex flex-wrap gap-2">
        <OpenFiles ids={doc.fileIds} files={files} />
        {doc.isReadable && (
          <Button
            variant={stateOf(doc) === "certificate" ? "outline" : "default"}
            size="sm"
            onClick={() => setIsReaderOpen(true)}
            aria-label={`Ajouter la fiche : ${doc.name}`}
          >
            {stateOf(doc) === "certificate" ? "Ajouter une autre fiche" : "Ajouter la fiche"}
          </Button>
        )}
        {simulation && (
          <KeepPaper
            paper={doc}
            files={files}
            taxYear={simulation.tax_year}
            simulationId={simulation.id}
            onChange={change}
          />
        )}
        {doc.state === "missing" && (
          <Button variant="outline" size="sm" asChild>
            <Link href={buildResumeUrl(doc.stepId, simulation?.id)} aria-label={`Saisir le montant : ${doc.name}`}>
              Saisir le montant
            </Link>
          </Button>
        )}
      </div>
    </Row>
  )
  const income = documents.filter((doc) => doc.group === "income")
  const advantages = documents.filter((doc) => doc.group === "advantage")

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
            ? `Ce qu'il vous faut pour « ${simulation.name} », ${formatDeclarationYear(simulation.tax_year - 1)}.`
            : "Ce qu'il vous faut pour votre déclaration."
        }
      />

      {loading && (
        <div className="flex justify-center py-20">
          <div className="h-6 w-6 animate-spin rounded-full border-2 border-primary border-t-transparent" />
        </div>
      )}
      {failed && (
        <p className="text-sm text-destructive">
          Vos documents n&apos;ont pas pu être chargés. Rechargez la page pour réessayer.
        </p>
      )}
      {isEmpty && (
        <div className="mb-10 rounded-2xl border border-border bg-card p-8 text-center">
          <p className="text-sm text-muted-foreground">
            La liste dépend de vos réponses. Commencez une simulation pour la voir.
          </p>
          <Button className="mt-6" asChild>
            <Link href="/wizard?new=true">Commencer une simulation</Link>
          </Button>
        </div>
      )}

      {simulation && (
        <div className="mb-10 flex flex-col gap-10">
          <div className="flex flex-wrap items-center gap-4 rounded-2xl border border-primary/20 bg-primary/5 p-6">
            <FileSearch className="h-8 w-8 shrink-0 text-primary" />
            <div className="min-w-0 flex-1 basis-56">
              <p className="font-semibold text-foreground">Ajoutez un document, Magifin le lit pour vous</p>
              <p className="mt-1 text-sm text-muted-foreground">
                {readsPayslips(simulation.tax_year)
                  ? "Votre déclaration MyMinfin, une fiche annuelle ou une fiche de paie."
                  : "Votre déclaration MyMinfin ou une fiche annuelle."}{" "}
                Vous vérifiez les montants, puis ils s&apos;ajoutent à votre simulation.
              </p>
            </div>
            <Button onClick={() => setIsReaderOpen(true)}>Ajouter un document</Button>
          </div>

        </div>
      )}

      {(simulation || isEmpty) && (
        <div className="mb-10 flex flex-col gap-10">
          <Section title="Votre déclaration" text="Celle que vous recevez, et celle que Magifin prépare avec vous.">
            <Row
              icon={FileUp}
              name={
                <PaperName ids={taxReturnIds} files={files}>
                  Le PDF de MyMinfin
                </PaperName>
              }
              isAdded={isTaxReturnHere}
              text={
                importedYear
                  ? isTaxReturnHere
                    ? `Magifin a repris les montants de votre déclaration ${importedYear}.`
                    : `Vos montants de ${importedYear} sont bien repris. Ajoutez le PDF pour pouvoir l'ouvrir ici.`
                  : "Votre déclaration pré-remplie, à télécharger sur MyMinfin. Magifin en reprend les montants."
              }
            >
              <DocumentStatus
                state={isTaxReturnHere ? "return" : importedYear ? "read" : "absent"}
                label={isTaxReturnHere ? "PDF ajouté" : importedYear ? "PDF à ajouter" : undefined}
              />
              <div className="flex flex-wrap gap-2">
                <OpenFiles ids={taxReturnIds} files={files} />
                <Button variant={isTaxReturnHere ? "outline" : "default"} size="sm" asChild>
                  <Link href={simulation ? buildImportUrl(simulation.id, "documents") : "/import?from=documents"}>
                    {isTaxReturnHere ? "Remplacer le PDF" : "Ajouter le PDF"}
                  </Link>
                </Button>
              </div>
            </Row>
            {simulation && (
              <Row
                icon={ClipboardList}
                name="Votre déclaration préparée par Magifin"
                text="Chaque ligne à compléter dans MyMinfin, avec son code et son montant."
              >
                <DocumentStatus
                  state={incompleteCount > 0 ? "missing" : "ready"}
                  label={
                    incompleteCount === 0
                      ? "Prête à vérifier"
                      : `${incompleteCount} ${incompleteCount === 1 ? "information manquante" : "informations manquantes"}`
                  }
                />
                <Button variant="outline" size="sm" asChild>
                  <Link href={buildFolderUrl(simulation.id, "remplir")}>Finaliser ma déclaration</Link>
                </Button>
              </Row>
            )}
          </Section>
          <Section title="Vos revenus" text="Les fiches reçues de votre employeur, de votre caisse ou de votre société.">
            {income.length > 0 ? (
              income.map(row)
            ) : (
              <Nothing>Par exemple votre fiche de salaire 281.10 ou de pension 281.11.</Nothing>
            )}
          </Section>
          <Section title="Vos avantages fiscaux" text="Les attestations des dépenses qui réduisent votre impôt.">
            {advantages.length > 0 ? (
              advantages.map(row)
            ) : (
              <Nothing>
                {simulation && "Rien à prévoir selon vos réponses. "}
                Par exemple une attestation de garde d&apos;enfants, d&apos;épargne pension, de titres-services ou de don.
              </Nothing>
            )}
            {simulation && <AdvantageHints simulation={simulation} />}
          </Section>
          <Section
            title="Vos preuves"
            text="À ne pas envoyer avec la déclaration, mais à montrer si l'administration les demande."
          >
            {proofs.length > 0 ? (
              proofs.map((proof) => <Row key={proof.id} icon={ShieldCheck} name={proof.name} text={proof.text} />)
            ) : (
              <Nothing>
                {simulation && "Rien à prévoir selon vos réponses. "}
                Par exemple les factures de vos frais réels, un contrat de prêt ou un jugement de pension alimentaire.
              </Nothing>
            )}
          </Section>
          <Section
            title="Documents officiels"
            text="Ce que vous recevez de l'administration fiscale. Gardez-en une copie dans « Mes fichiers »."
          >
            {OFFICIAL_DOCUMENTS.map(({ name, text }) => (
              <Row key={name} icon={Landmark} name={name} text={text} />
            ))}
          </Section>
          <Section title="Autres documents" text="Utiles pour préparer votre déclaration ou pour s'y retrouver plus tard.">
            {OTHER_DOCUMENTS.map(({ name, text }) => (
              <Row key={name} icon={Folder} name={name} text={text} />
            ))}
          </Section>
        </div>
      )}

      {!loading && (
        <MyFiles
          files={files}
          unlockedYears={unlockedYears}
          taxYear={simulation?.tax_year ?? getDefaultTaxYear()}
          simulationId={simulation?.id}
        />
      )}

      {simulation && answers && isReaderOpen && (
        <CertificateDialog
          answers={answers}
          taxYear={simulation.tax_year}
          simulationId={simulation.id}
          importUrl={buildImportUrl(simulation.id, "documents")}
          onClose={() => setIsReaderOpen(false)}
          onApply={change}
          onOpenStep={(stepId) => router.push(buildResumeUrl(stepId, simulation.id))}
          files={files}
        />
      )}
    </div>
  )
}
