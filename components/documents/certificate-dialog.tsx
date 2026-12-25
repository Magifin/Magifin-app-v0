"use client"

import { useState } from "react"
import Link from "next/link"
import { AlertCircle, CheckCircle2, Loader2, ShieldCheck } from "lucide-react"
import { PdfDropzone } from "@/components/documents/pdf-dropzone"
import { Button } from "@/components/ui/button"
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { AmountInput } from "@/components/wizard/amount-input"
import { formatAmount } from "@/lib/amount"
import type { DocumentCategory } from "@/lib/documents"
import { requestJson } from "@/lib/request-json"
import { buildResumeUrl } from "@/lib/resume-url"
import type { Simulation } from "@/lib/supabase/types"
import { readCertificatePdf } from "@/lib/tax-form/read-pdf"
import { wizardStore } from "@/lib/wizard-store"
import { isCouple, withDefaultAnswers } from "@/lib/wizard/answers"
import {
  addCertificate,
  currentAmount,
  defaultMode,
  isAlreadyCounted,
  newAmount,
  type Certificate,
  type CertificateMode,
  type CertificateOwner,
} from "@/lib/wizard/certificate"
import { cn } from "@/lib/utils"

interface ChoiceProps<T extends string> {
  legend: string
  options: { value: T; label: string }[]
  value: T | null
  onChange: (value: T) => void
}

function Choice<T extends string>({ legend, options, value, onChange }: ChoiceProps<T>) {
  return (
    <fieldset>
      <legend className="text-sm font-medium text-foreground">{legend}</legend>
      <div className="mt-2 flex flex-wrap gap-2">
        {options.map((option) => (
          <label
            key={option.value}
            className={cn(
              "cursor-pointer rounded-lg border px-3 py-2 text-sm has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-primary",
              option.value === value
                ? "border-primary bg-primary/5 font-medium text-foreground"
                : "border-border text-muted-foreground",
            )}
          >
            <input
              type="radio"
              name={legend}
              className="sr-only"
              checked={option.value === value}
              onChange={() => onChange(option.value)}
            />
            {option.label}
          </label>
        ))}
      </div>
    </fieldset>
  )
}

const Warning = ({ children }: { children: React.ReactNode }) => (
  <p className="flex items-start gap-2 rounded-lg border border-accent/40 bg-accent/5 p-3 text-sm text-foreground">
    <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-accent" />
    <span>{children}</span>
  </p>
)

interface CertificateDialogProps {
  simulation: Simulation
  onClose: () => void
  onSaved: (simulation: Simulation) => void
  /** Keeps a copy of the PDF in the user's documents */
  onKeep: (file: File, category: DocumentCategory, year: number | null) => Promise<void>
}

/** Reads one tax certificate, shows its amounts, and adds them to the simulation after a check */
export function CertificateDialog({ simulation, onClose, onSaved, onKeep }: CertificateDialogProps) {
  const [file, setFile] = useState<File | null>(null)
  const [isKept, setIsKept] = useState(false)
  const [certificate, setCertificate] = useState<Certificate | null>(null)
  const [owner, setOwner] = useState<CertificateOwner | null>(null)
  const [chosenMode, setChosenMode] = useState<CertificateMode | null>(null)
  const [isBusy, setIsBusy] = useState(false)
  const [isSaved, setIsSaved] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const answers = withDefaultAnswers(simulation.wizard_answers)
  const incomeYear = simulation.tax_year - 1
  const couple = isCouple(answers)

  const run = async (action: () => Promise<void>, fallback: string) => {
    setError(null)
    setIsBusy(true)
    try {
      await action()
    } catch (e) {
      setError(e instanceof Error ? e.message : fallback)
    } finally {
      setIsBusy(false)
    }
  }

  const read = (chosen: File) =>
    run(async () => {
      setCertificate(await requestJson<Certificate>("/api/certificate", "POST", await readCertificatePdf(chosen)))
      setFile(chosen)
      setIsKept(false)
      setOwner(couple ? null : "you")
      setChosenMode(null)
    }, "Ce document n'a pas pu être lu.")

  const automaticMode = certificate && owner ? defaultMode(answers, owner, certificate) : null
  const mode = automaticMode ?? chosenMode

  const save = () =>
    run(async () => {
      if (!certificate || !owner || !mode) return
      const { simulation: saved } = await requestJson<{ simulation: Simulation }>("/api/simulations/save", "POST", {
        simulation_id: simulation.id,
        saved_at: simulation.updated_at,
        wizard_answers: { ...addCertificate(answers, certificate.amounts, owner, mode), taxYear: simulation.tax_year },
      })
      // The same simulation can be open in the questionnaire: it continues from the new version
      wizardStore.hydrate()
      if (wizardStore.getSnapshot().editingSimulationId === saved.id && !wizardStore.hasUnsavedChanges()) {
        wizardStore.editSimulation({ id: saved.id, savedAt: saved.updated_at, answers: saved.wizard_answers })
      }
      setIsSaved(true)
      onSaved(saved)
    }, "Les montants n'ont pas pu être enregistrés.")

  const keep = () =>
    run(async () => {
      if (!file || !certificate) return
      const category = certificate.mainId === "pensionSavings" ? "advantages" : "income"
      await onKeep(file, category, certificate.year ?? incomeYear)
      setIsKept(true)
    }, "La copie n'a pas été gardée.")

  const failure = error && (
    <p role="alert" className="text-sm text-destructive">
      {error}
    </p>
  )

  return (
    <Dialog open onOpenChange={(open) => !open && !isBusy && onClose()}>
      <DialogContent>
        {isSaved && certificate ? (
          <>
            <DialogHeader>
              <DialogTitle className="flex items-center gap-2">
                <CheckCircle2 className="h-5 w-5 text-accent" />
                Montants ajoutés
              </DialogTitle>
              <DialogDescription>
                Votre simulation est recalculée. L&apos;administration peut demander ce document pendant 7 ans.
              </DialogDescription>
            </DialogHeader>
            {isKept ? (
              <p role="status" className="text-sm text-foreground">
                La copie est dans « Mes fichiers ».
              </p>
            ) : (
              <Button variant="outline" onClick={keep} disabled={isBusy} className="justify-self-start">
                {isBusy && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                Garder une copie dans mes fichiers
              </Button>
            )}
            {failure}
            <DialogFooter>
              <Button
                variant="outline"
                onClick={() => {
                  setIsSaved(false)
                  setCertificate(null)
                }}
              >
                Lire une autre fiche
              </Button>
              <Button asChild>
                <Link href={`/results?simulationId=${simulation.id}`}>Voir le résultat</Link>
              </Button>
            </DialogFooter>
          </>
        ) : !certificate ? (
          <>
            <DialogHeader>
              <DialogTitle>Lire une fiche fiscale</DialogTitle>
              <DialogDescription>
                Choisissez la fiche annuelle en PDF : salaire (281.10), pension (281.11), mutuelle (281.12), chômage
                (281.13), indemnités, dirigeant (281.20) ou épargne pension (281.60).
              </DialogDescription>
            </DialogHeader>
            <PdfDropzone label="Votre fiche fiscale en PDF" isReading={isBusy} onFile={read} />
            {failure}
            <p className="flex items-start gap-2 text-sm text-muted-foreground">
              <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-accent" />
              La lecture se fait sur votre appareil. Seuls les montants, le type de fiche et l&apos;année sont envoyés à
              Magifin.
            </p>
            <p className="text-sm text-muted-foreground">
              Vos fiches sont aussi sur{" "}
              <a
                href="https://www.myminfin.be"
                target="_blank"
                rel="noopener noreferrer"
                className="font-medium text-primary underline-offset-4 hover:underline"
              >
                MyMinfin
              </a>
              , quand votre employeur ou votre caisse les a envoyées.
            </p>
          </>
        ) : (
          <>
            <DialogHeader>
              <DialogTitle>Est-ce correct ?</DialogTitle>
              <DialogDescription>
                {certificate.name}
                {certificate.year ? `, revenus de ${certificate.year}` : ""}. Comparez chaque montant avec votre
                document.
              </DialogDescription>
            </DialogHeader>

            {certificate.year !== null && certificate.year !== incomeYear && (
              <Warning>
                Cette fiche concerne {certificate.year}. Votre simulation « {simulation.name} » concerne les revenus de{" "}
                {incomeYear}.
              </Warning>
            )}
            {certificate.year === null && (
              <Warning>Nous n&apos;avons pas trouvé l&apos;année. Vérifiez qu&apos;il s&apos;agit de {incomeYear}.</Warning>
            )}

            {!certificate.amounts.some((amount) => amount.id === certificate.mainId) && (
              <Warning>Le montant principal de cette fiche n&apos;a pas été trouvé. Vérifiez votre document.</Warning>
            )}

            {couple && (
              <Choice
                legend="À qui est cette fiche ?"
                options={[
                  { value: "you", label: "À vous" },
                  { value: "partner", label: "À votre partenaire" },
                ]}
                value={owner}
                onChange={(value) => {
                  setOwner(value)
                  setChosenMode(null)
                }}
              />
            )}
            {owner && automaticMode === null && (
              <>
                {isAlreadyCounted(answers, owner, certificate) && (
                  <Warning>Cette fiche semble déjà comptée dans votre simulation.</Warning>
                )}
                <Choice
                  legend="Votre simulation a déjà un montant. Que faire ?"
                  options={[
                    { value: "replace", label: "Le remplacer" },
                    { value: "add", label: "Ajouter, c'est une fiche de plus" },
                  ]}
                  value={chosenMode}
                  onChange={setChosenMode}
                />
              </>
            )}

            <div className="divide-y divide-border">
              {certificate.amounts.map((amount) => {
                const current = owner ? currentAmount(answers, owner, amount.id) : undefined
                return (
                  <div key={amount.id} className="flex flex-wrap items-center justify-between gap-2 py-3">
                    <div className="min-w-0 flex-1 basis-40">
                      <p className="text-sm font-medium text-foreground">{amount.label}</p>
                      {mode && current !== undefined && (
                        <p className="text-xs text-muted-foreground">
                          Dans votre simulation : {formatAmount(current)} €, puis{" "}
                          {formatAmount(newAmount(current, amount.value, mode))} €
                        </p>
                      )}
                    </div>
                    <AmountInput
                      value={amount.value}
                      onChange={(value) =>
                        setCertificate({
                          ...certificate,
                          amounts: certificate.amounts.map((other) =>
                            other.id === amount.id ? { ...other, value: value ?? 0 } : other,
                          ),
                        })
                      }
                      aria-label={amount.label}
                    />
                  </div>
                )
              })}
            </div>

            {mode === "replace" && certificate.amounts.some((amount) => amount.id === "taxWithheld") && (
              <p className="text-xs text-muted-foreground">
                Vous avez aussi une autre fiche, par exemple de pension ou de chômage ? Ajoutez ici son précompte
                professionnel : il se trouve dans le même total.
              </p>
            )}
            {(certificate.unsure > 0 || certificate.notRead.length > 0) && (
              <Warning>
                {certificate.unsure > 0 &&
                  "Certains montants n'ont pas pu être lus avec certitude. Complétez-les dans le questionnaire. "}
                {certificate.notRead.length > 0 &&
                  `Magifin ne reprend pas encore ces montants de la fiche : ${certificate.notRead
                    .map((value) => `${formatAmount(value)} €`)
                    .join(", ")}.`}
              </Warning>
            )}
            {failure}
            <DialogFooter>
              <Button variant="ghost" onClick={() => setCertificate(null)} disabled={isBusy}>
                Autre document
              </Button>
              <Button onClick={save} disabled={!mode || isBusy || certificate.amounts.length === 0}>
                {isBusy && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                Ajouter à ma simulation
              </Button>
            </DialogFooter>
          </>
        )}
        {isSaved && certificate?.mainId === "directorPay" && (
          <Link
            href={buildResumeUrl("activity", simulation.id)}
            className="text-sm font-medium text-primary underline-offset-4 hover:underline"
          >
            Vérifier votre statut social de dirigeant
          </Link>
        )}
      </DialogContent>
    </Dialog>
  )
}
