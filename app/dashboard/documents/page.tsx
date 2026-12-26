"use client"

import { useState, type ReactNode } from "react"
import Link from "next/link"
import { AlertCircle, CheckCircle2, FileSearch, FileText, Folder, Landmark, ShieldCheck } from "lucide-react"
import { AdvantageHints } from "@/components/documents/advantage-hints"
import { CertificateDialog } from "@/components/documents/certificate-dialog"
import { MyFiles } from "@/components/documents/my-files"
import { DashboardHeader } from "@/components/dashboard/header"
import { Button } from "@/components/ui/button"
import { getNeededDocuments, getProofs, type NeededDocument } from "@/lib/dashboard-items"
import { getDefaultTaxYear } from "@/lib/fiscal/tax-year"
import { formatDeclarationYear } from "@/lib/format-declaration-year"
import { buildImportUrl, buildResumeUrl } from "@/lib/resume-url"
import { useCurrentSimulation } from "@/lib/use-current-simulation"
import { useDocuments } from "@/lib/use-documents"
import { cn } from "@/lib/utils"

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
  name: string
  text: string
  children?: ReactNode
}

const Row = ({ icon: Icon, name, text, children }: RowProps) => (
  <div className="flex flex-wrap items-center gap-4 rounded-xl border border-border bg-card p-5 shadow-sm">
    <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-muted">
      <Icon className="h-5 w-5 text-muted-foreground" />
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
  const [isReaderOpen, setIsReaderOpen] = useState(false)
  const documents = simulation ? getNeededDocuments(simulation.wizard_answers) : []
  const proofs = simulation ? getProofs(simulation.wizard_answers) : []

  const isEmpty = !loading && !failed && !simulation

  const row = (doc: NeededDocument) => {
    const Icon = doc.filledIn ? CheckCircle2 : AlertCircle
    return (
      <Row key={doc.id} icon={FileText} name={doc.name} text={doc.category}>
        <span
          className={cn(
            "inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-xs font-medium",
            doc.filledIn ? "bg-accent/10 text-accent" : "bg-destructive/10 text-destructive",
          )}
        >
          <Icon className="h-3 w-3" />
          {doc.filledIn ? "Montant déjà rempli" : "Montant manquant"}
        </span>
        <div className="flex gap-2">
          {doc.isReadable && (
            <Button
              variant="outline"
              size="sm"
              onClick={() => setIsReaderOpen(true)}
              aria-label={`Lire la fiche : ${doc.name}`}
            >
              Lire la fiche
            </Button>
          )}
          {!doc.filledIn && (
            <Button variant="outline" size="sm" asChild>
              <Link href={buildResumeUrl(doc.stepId, simulation?.id)}>Compléter</Link>
            </Button>
          )}
        </div>
      </Row>
    )
  }
  const income = documents.filter((doc) => doc.group === "income")
  const advantages = documents.filter((doc) => doc.group === "advantage")

  return (
    <div>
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
              <p className="font-semibold text-foreground">Ne recopiez pas vos fiches fiscales</p>
              <p className="mt-1 text-sm text-muted-foreground">
                Magifin lit les montants dans votre PDF ou votre photo. Vous les vérifiez, puis ils s&apos;ajoutent à votre simulation.
              </p>
            </div>
            <Button onClick={() => setIsReaderOpen(true)}>Lire une fiche</Button>
          </div>

        </div>
      )}

      {(simulation || isEmpty) && (
        <div className="mb-10 flex flex-col gap-10">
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
            <Row
              icon={Landmark}
              name="Déclaration à l'impôt"
              text="Celle de cette année ou d'une année précédente. Magifin peut lire le PDF de MyMinfin."
            >
              <Button variant="outline" size="sm" asChild>
                <Link href={simulation ? buildImportUrl(simulation.id) : "/import"}>Lire ma déclaration</Link>
              </Button>
            </Row>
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
        <MyFiles files={files} incomeYear={simulation ? simulation.tax_year - 1 : getDefaultTaxYear() - 1} />
      )}

      {simulation && isReaderOpen && (
        <CertificateDialog
          simulation={simulation}
          onClose={() => setIsReaderOpen(false)}
          onSaved={update}
          onKeep={files.add}
        />
      )}
    </div>
  )
}
