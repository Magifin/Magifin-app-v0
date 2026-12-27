"use client"

import { useState } from "react"
import Link from "next/link"
import { useRouter } from "next/navigation"
import { AlertCircle, CheckCircle2, ExternalLink, FileCheck2, Loader2, ShieldCheck } from "lucide-react"
import { PdfDropzone } from "@/components/documents/pdf-dropzone"
import { Button } from "@/components/ui/button"
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { AmountInput } from "@/components/wizard/amount-input"
import { formatAmount } from "@/lib/amount"
import type { DocumentCategory } from "@/lib/documents"
import { PRICES, buildOffersUrl } from "@/lib/offers"
import { MYMINFIN_URL } from "@/lib/myminfin"
import { getIncompleteItems } from "@/lib/optimisations"
import { requestJson } from "@/lib/request-json"
import { buildFolderUrl } from "@/lib/resume-url"
import { handOverTaxReturn } from "@/lib/tax-form/hand-over"
import { readCertificateFile, TaxReturnError } from "@/lib/tax-form/read-pdf"
import { useUnlockedYears } from "@/lib/use-unlocked-years"
import { isCouple, type ChangeAnswers, type WizardAnswers } from "@/lib/wizard/answers"
import {
  addCertificate,
  certificateStep,
  currentAmount,
  defaultMode,
  isAlreadyCounted,
  newAmount,
  type Certificate,
  type CertificateAmount,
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

const LINK = "text-sm font-medium text-primary underline-offset-4 hover:underline"

const Warning = ({ children }: { children: React.ReactNode }) => (
  <p className="flex items-start gap-2 rounded-lg border border-destructive/40 bg-destructive/5 p-3 text-sm text-destructive">
    <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
    <span>{children}</span>
  </p>
)

interface CertificateDialogProps {
  answers: WizardAnswers
  taxYear: number
  /** Missing for a draft that was never saved */
  simulationId?: string
  /** Where a tax return continues */
  importUrl: string
  /** Inside the questionnaire, the person continues there instead of going to the results */
  isInQuestionnaire?: boolean
  onClose: () => void
  /** Adds the checked amounts. Fails with a message that can be shown. */
  onApply: ChangeAnswers
  onOpenStep: (stepId: string) => void
  /** Keeps a copy of the file in the user's documents */
  onKeep: (file: File, category: DocumentCategory, year: number | null) => Promise<void>
}

/** What the server says about a certificate without an unlocked declaration */
interface LockedCertificate {
  isLocked: true
  name: string
  /** What the certificate is about */
  mainId: Certificate["mainId"]
  year: number | null
}

/**
 * Reads one tax certificate, shows its amounts, and adds them to the simulation after a check.
 * A tax return continues on its own page, which has more to check.
 */
export function CertificateDialog({
  answers,
  taxYear,
  simulationId,
  importUrl,
  isInQuestionnaire = false,
  onClose,
  onApply,
  onOpenStep,
  onKeep,
}: CertificateDialogProps) {
  const router = useRouter()
  const [file, setFile] = useState<File | null>(null)
  /** Amounts that were not found, or not read with certainty */
  const [toComplete, setToComplete] = useState<Set<string>>(new Set())
  const [isScan, setIsScan] = useState(false)
  const [isLeaving, setIsLeaving] = useState(false)
  const [isKept, setIsKept] = useState(false)
  const [certificate, setCertificate] = useState<Certificate | null>(null)
  const [locked, setLocked] = useState<LockedCertificate | null>(null)
  const [owner, setOwner] = useState<CertificateOwner | null>(null)
  const [chosenMode, setChosenMode] = useState<CertificateMode | null>(null)
  const [isBusy, setIsBusy] = useState(false)
  const [isSaved, setIsSaved] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const unlockedYears = useUnlockedYears()
  const isFree = unlockedYears !== null && !unlockedYears.includes(taxYear)
  const incomeYear = taxYear - 1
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
      const reading = await readCertificateFile(chosen).catch((e) => {
        if (e instanceof TaxReturnError) return null
        throw e
      })
      if (!reading) {
        setIsLeaving(true)
        handOverTaxReturn(chosen)
        router.push(importUrl)
        return
      }
      const { content, isScan: isImage } = reading
      const read = await requestJson<Certificate | LockedCertificate>("/api/certificate", "POST", {
        ...content,
        filingYear: taxYear,
      })
      if ("isLocked" in read) return setLocked(read)
      setCertificate(read)
      setToComplete(new Set(read.amounts.filter((amount) => amount.value === null).map((amount) => amount.id)))
      setIsScan(isImage)
      setFile(chosen)
      setIsKept(false)
      setOwner(couple ? null : "you")
      setChosenMode(null)
    }, "Ce document n'a pas pu être lu.")

  const automaticMode = certificate && owner ? defaultMode(answers, owner, certificate) : null
  const mode = automaticMode ?? chosenMode

  const save = () =>
    run(async () => {
      if (!certificate) return
      if (!owner) throw new Error("Choisissez d'abord à qui est cette fiche.")
      if (!mode) throw new Error("Choisissez d'abord : remplacer le montant de votre simulation, ou l'ajouter.")
      if (certificate.amounts.every((amount) => amount.value === null)) {
        throw new Error("Indiquez au moins un montant. Vous le trouvez sur votre document.")
      }
      await onApply((current) => addCertificate(current, certificate.amounts, owner, mode))
      setIsSaved(true)
    }, "Les montants n'ont pas pu être enregistrés.")

  const keep = () =>
    run(async () => {
      if (!file || !certificate) return
      const category = certificate.mainId === "pensionSavings" ? "advantages" : "income"
      await onKeep(file, category, certificate.year ?? incomeYear)
      setIsKept(true)
    }, "La copie n'a pas été gardée.")

  const setAmount = (id: string, value: number | null) =>
    setCertificate(
      certificate && {
        ...certificate,
        amounts: certificate.amounts.map((amount) => (amount.id === id ? { ...amount, value } : amount)),
      },
    )

  const openFile = () => {
    if (!file) return
    const url = URL.createObjectURL(file)
    window.open(url, "_blank", "noopener")
    setTimeout(() => URL.revokeObjectURL(url), 60_000)
  }

  const found = certificate?.amounts.filter((amount) => !toComplete.has(amount.id)) ?? []
  const open = certificate?.amounts.filter((amount) => toComplete.has(amount.id)) ?? []
  const amountRow = (amount: CertificateAmount) => {
    const current = owner ? currentAmount(answers, owner, amount.id) : undefined
    return (
      <div key={amount.id} className="flex flex-wrap items-center justify-between gap-2 py-3">
        <div className="min-w-0 flex-1 basis-40">
          <p className="text-sm font-medium text-foreground">{amount.label}</p>
          {mode && current !== undefined && amount.value !== null && (
            <p className="text-xs text-muted-foreground">
              Dans votre simulation : {formatAmount(current)} €, puis {formatAmount(newAmount(current, amount.value, mode))} €
            </p>
          )}
          {amount.candidates.length > 0 && (
            <p className="mt-1 flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
              Peut-être :
              {amount.candidates.map((candidate) => (
                <button
                  key={candidate}
                  type="button"
                  onClick={() => setAmount(amount.id, candidate)}
                  className="rounded-md border border-border px-2 py-1 font-medium text-foreground hover:border-primary"
                >
                  {formatAmount(candidate)} €
                </button>
              ))}
            </p>
          )}
        </div>
        <AmountInput
          value={amount.value ?? undefined}
          onChange={(value) => setAmount(amount.id, value ?? null)}
          aria-label={amount.label}
        />
      </div>
    )
  }

  const incomplete = isSaved && !isInQuestionnaire ? getIncompleteItems(answers) : []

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
                {isInQuestionnaire ? "Ils sont dans vos réponses." : "Votre simulation est recalculée."}{" "}
                L&apos;administration peut demander ce document pendant 7 ans.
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
            {incomplete.length > 0 && (
              <div>
                <p className="text-sm font-medium text-foreground">Encore à compléter dans le questionnaire :</p>
                <ul className="mt-2 space-y-1">
                  {incomplete.map((item) => (
                    <li key={item.id}>
                      <button type="button" onClick={() => onOpenStep(item.stepId)} className={LINK}>
                        {item.label}
                      </button>
                    </li>
                  ))}
                </ul>
              </div>
            )}
            <DialogFooter>
              <Button
                variant="outline"
                onClick={() => {
                  setIsSaved(false)
                  setCertificate(null)
                }}
              >
                Ajouter une autre fiche
              </Button>
              {isInQuestionnaire || !simulationId ? (
                <Button onClick={onClose}>Continuer</Button>
              ) : (
                <Button asChild>
                  <Link href={buildFolderUrl(simulationId)}>Voir mes résultats</Link>
                </Button>
              )}
            </DialogFooter>
          </>
        ) : locked ? (
          <>
            <DialogHeader>
              <DialogTitle className="flex items-center gap-2">
                <FileCheck2 className="h-5 w-5 text-accent" />
                Votre document est reconnu
              </DialogTitle>
              <DialogDescription className="text-foreground">
                {locked.name}
                {locked.year ? `, revenus de ${locked.year}` : ""}.
              </DialogDescription>
            </DialogHeader>
            <p className="text-sm leading-relaxed text-foreground">
              Avec votre déclaration {taxYear} débloquée, Magifin remplit les montants de vos fiches à votre place. Vous
              pouvez aussi les recopier vous-même, gratuitement.
            </p>
            <DialogFooter>
              <Button
                variant="outline"
                onClick={() => {
                  onClose()
                  onOpenStep(certificateStep(locked.mainId))
                }}
              >
                Recopier les montants moi-même
              </Button>
              <Button asChild>
                <Link href={buildOffersUrl({ simulationId, tab: "documents", taxYear, offer: "declaration" })}>
                  Débloquer pour {PRICES.declaration}&nbsp;€
                </Link>
              </Button>
            </DialogFooter>
          </>
        ) : !certificate ? (
          <>
            <DialogHeader>
              <DialogTitle>Ajouter un document</DialogTitle>
              <DialogDescription>
                Votre déclaration MyMinfin en PDF, ou une fiche annuelle en PDF ou en photo : salaire (281.10), pension
                (281.11), mutuelle (281.12), chômage (281.13), indemnités, dirigeant (281.20) ou épargne pension (281.60).
              </DialogDescription>
            </DialogHeader>
            {isFree && (
              <p className="text-sm text-foreground">
                Votre déclaration MyMinfin est lue gratuitement. La lecture des fiches est comprise avec la déclaration{" "}
                {taxYear} débloquée.
              </p>
            )}
            <PdfDropzone label="Votre déclaration ou votre fiche annuelle" isReading={isBusy || isLeaving} onFile={read} withPhotos />
            {failure}
            {error && (
              <p className="flex flex-wrap gap-x-6 gap-y-2 text-sm">
                <button type="button" onClick={() => onOpenStep("revenu")} className={LINK}>
                  Indiquer les montants moi-même
                </button>
              </p>
            )}
            <p className="flex items-start gap-2 text-sm text-muted-foreground">
              <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-accent" />
              La lecture se fait sur votre appareil. Seuls les montants, les cases cochées, le type de document et
              l&apos;année sont envoyés à Magifin.
            </p>
            <p className="text-sm text-muted-foreground">
              Vos fiches sont aussi sur{" "}
              <a
                href={MYMINFIN_URL}
                target="_blank"
                rel="noopener noreferrer"
                className={LINK}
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
                Cette fiche concerne {certificate.year}. Votre déclaration {taxYear} concerne les revenus de {incomeYear}.
              </Warning>
            )}
            {certificate.year === null && (
              <Warning>Nous n&apos;avons pas trouvé l&apos;année. Vérifiez qu&apos;il s&apos;agit de {incomeYear}.</Warning>
            )}

            {isScan && (
              <Warning>Ces montants viennent d&apos;une image. Comparez chaque chiffre avec votre document.</Warning>
            )}
            <Button variant="outline" size="sm" onClick={openFile} className="justify-self-start">
              <ExternalLink className="mr-2 h-4 w-4" />
              Ouvrir mon document
            </Button>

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

            {found.length > 0 && (
              <section>
                <h3 className="text-sm font-semibold text-foreground">Lus sur votre fiche, à vérifier</h3>
                <div className="divide-y divide-border">{found.map(amountRow)}</div>
              </section>
            )}
            {open.length > 0 && (
              <section>
                <h3 className="text-sm font-semibold text-foreground">À compléter</h3>
                <p className="mt-1 text-xs text-muted-foreground">
                  Nous n&apos;avons pas lu ces montants avec certitude. Laissez vide ce qui n&apos;est pas sur votre fiche.
                </p>
                <div className="divide-y divide-border">{open.map(amountRow)}</div>
              </section>
            )}
            <p className="text-xs text-muted-foreground">
              Un autre montant sur votre fiche ?{" "}
              <button
                type="button"
                onClick={() => onOpenStep(certificateStep(certificate.mainId))}
                className={cn(LINK, "text-xs")}
              >
                Ouvrir le questionnaire
              </button>
            </p>

            {mode === "replace" && certificate.amounts.some((amount) => amount.id === "taxWithheld" && amount.value !== null) && (
              <p className="text-xs text-muted-foreground">
                Vous avez aussi une autre fiche, par exemple de pension ou de chômage ? Ajoutez ici son précompte
                professionnel : il se trouve dans le même total.
              </p>
            )}
            {certificate.notRead.length > 0 && (
              <Warning>
                Magifin ne reprend pas encore ces montants de la fiche :{" "}
                {certificate.notRead.map((value) => `${formatAmount(value)} €`).join(", ")}.
              </Warning>
            )}
            {failure}
            <DialogFooter>
              <Button variant="ghost" onClick={() => setCertificate(null)} disabled={isBusy}>
                Autre document
              </Button>
              <Button onClick={save} disabled={isBusy}>
                {isBusy && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                Ajouter à ma simulation
              </Button>
            </DialogFooter>
          </>
        )}
      </DialogContent>
    </Dialog>
  )
}
