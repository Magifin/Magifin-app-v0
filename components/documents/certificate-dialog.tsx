"use client"

import { useState } from "react"
import Link from "next/link"
import { useRouter } from "next/navigation"
import { AlertCircle, CalendarDays, CheckCircle2, ExternalLink, FileText, Loader2, ShieldCheck } from "lucide-react"
import { Choice } from "@/components/documents/choice"
import { KeepCopyNote, useKeepCopy } from "@/components/documents/keep-copy"
import { PayslipForm } from "@/components/documents/payslip-form"
import { PdfDropzone } from "@/components/documents/pdf-dropzone"
import { Button } from "@/components/ui/button"
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { AmountInput } from "@/components/wizard/amount-input"
import { formatAmount } from "@/lib/amount"
import { MONTH_NAMES } from "@/lib/months"
import { MYMINFIN_URL } from "@/lib/myminfin"
import { getIncompleteItems } from "@/lib/optimisations"
import { requestJson } from "@/lib/request-json"
import { buildFolderUrl, buildNewUrl } from "@/lib/resume-url"
import { handOverTaxReturn } from "@/lib/tax-form/hand-over"
import type { Payslip } from "@/lib/tax-form/extract-payslip"
import { readIncomePaper, TaxReturnError } from "@/lib/tax-form/read-pdf"
import type { UserDocuments } from "@/lib/use-documents"
import { isCouple, type ChangeAnswers, type WizardAnswers } from "@/lib/wizard/answers"
import {
  addCertificate,
  certificateStep,
  currentAmount,
  defaultMode,
  isAlreadyCounted,
  isEstimatedSalary,
  linkCopy,
  newAmount,
  type Certificate,
  type CertificateAmount,
  type CertificateMode,
  type CertificateOwner,
} from "@/lib/wizard/certificate"
import {
  estimateYear,
  EXTRA_IDS,
  readsPayslips,
  startPayslip,
  toCertificateAmounts,
  type ExtraId,
  type PayslipAnswers,
} from "@/lib/wizard/payslip"
import { cn } from "@/lib/utils"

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
  /** Where a copy can be kept. Missing for a visitor. */
  files?: UserDocuments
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
  files,
}: CertificateDialogProps) {
  const router = useRouter()
  const copy = useKeepCopy(files)
  const [file, setFile] = useState<File | null>(null)
  /** Amounts that were not found, or not read with certainty */
  const [toComplete, setToComplete] = useState<Set<string>>(new Set())
  const [isScan, setIsScan] = useState(false)
  const [isLeaving, setIsLeaving] = useState(false)
  /** How many of the files are in the space of the person. Null for a visitor. */
  const [kept, setKept] = useState<{ count: number; of: number } | null>(null)
  const [read, setRead] = useState<Certificate | null>(null)
  /** For a payslip of one month: what was read, and the answers that make a whole year of it */
  const [payslip, setPayslip] = useState<Payslip | null>(null)
  const [payslipAnswers, setPayslipAnswers] = useState<PayslipAnswers | null>(null)
  /** The payslips of holiday pay and of a bonus */
  const [extraFiles, setExtraFiles] = useState<Partial<Record<ExtraId, File>>>({})
  /** A payslip for a declaration that already has its yearly certificate */
  const [isPayslipRefused, setIsPayslipRefused] = useState(false)
  const [owner, setOwner] = useState<CertificateOwner | null>(null)
  const [chosenMode, setChosenMode] = useState<CertificateMode | null>(null)
  const [isBusy, setIsBusy] = useState(false)
  const [isSaved, setIsSaved] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const incomeYear = taxYear - 1
  const couple = isCouple(answers)
  const withPayslips = readsPayslips(taxYear)
  const year = payslipAnswers && estimateYear(payslipAnswers, taxYear)
  const certificate: Certificate | null =
    read && year ? { ...read, amounts: "missing" in year ? [] : toCertificateAmounts(year) } : read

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

  const openPayslip = (payslip: Payslip | null, chosen: File | null, isImage: boolean) => {
    const period = payslip?.month && payslip.year ? ` de ${MONTH_NAMES[payslip.month - 1]} ${payslip.year}` : ""
    setRead({ name: `Fiche de paie${period}`, year: payslip?.year ?? null, mainId: "salary", amounts: [], notRead: [] })
    setPayslip(payslip)
    setPayslipAnswers(startPayslip(payslip))
    setExtraFiles({})
    setToComplete(new Set())
    setIsScan(isImage)
    setFile(chosen)
    setOwner(couple ? null : "you")
    setChosenMode(null)
    setError(null)
  }

  const changePayslip = (answers: PayslipAnswers) => {
    setPayslipAnswers(answers)
    setError(null)
  }

  const close = () => {
    setRead(null)
    setPayslip(null)
    setPayslipAnswers(null)
    setError(null)
  }

  const readFile = (chosen: File) =>
    run(async () => {
      setIsPayslipRefused(false)
      const reading = await readIncomePaper(chosen).catch((e) => {
        if (e instanceof TaxReturnError) return null
        throw e
      })
      if (!reading) {
        setIsLeaving(true)
        handOverTaxReturn(chosen)
        router.push(importUrl)
        return
      }
      if ("payslip" in reading) {
        if (withPayslips) return openPayslip(reading.payslip, chosen, reading.isScan)
        setIsPayslipRefused(true)
        throw new Error(
          `C'est une fiche de paie d'un seul mois. Pour votre déclaration ${taxYear}, ajoutez votre fiche annuelle 281.10 : elle contient déjà toute l'année ${incomeYear}.`,
        )
      }
      const { content, isScan: isImage } = reading
      const certificate = await requestJson<Certificate>("/api/certificate", "POST", content)
      setRead(certificate)
      setToComplete(new Set(certificate.amounts.filter((amount) => amount.value === null).map((amount) => amount.id)))
      setIsScan(isImage)
      setFile(chosen)
      setOwner(couple ? null : "you")
      setChosenMode(null)
    }, "Ce document n'a pas pu être lu.")

  const automaticMode = certificate && owner ? defaultMode(answers, owner, certificate) : null
  const isCounted = certificate !== null && owner !== null && isAlreadyCounted(answers, owner, certificate)
  /** The yearly certificate takes the place of the estimate */
  const replacesEstimate =
    !payslipAnswers && certificate?.mainId === "salary" && owner !== null && isEstimatedSalary(answers, owner)
  const mode = automaticMode ?? chosenMode ?? (isCounted || replacesEstimate ? "replace" : null)

  const save = () =>
    run(async () => {
      if (!certificate) return
      if (year && "missing" in year) throw new Error(year.missing)
      if (!owner) throw new Error("Choisissez d'abord à qui est cette fiche.")
      if (!mode) throw new Error("Choisissez d'abord : remplacer le montant de votre simulation, ou l'ajouter.")
      if (certificate.amounts.every((amount) => amount.value === null)) {
        throw new Error("Indiquez au moins un montant. Vous le trouvez sur votre document.")
      }
      const category = certificate.mainId === "pensionSavings" ? "advantages" : "income"
      const extras = EXTRA_IDS.flatMap((id) => (payslipAnswers?.[id].isPaid && extraFiles[id]) || [])
      // The salary and the bonus can be on the same payslip
      const papers = [...(file ? [file] : []), ...extras].filter(
        (paper, index, all) => all.findIndex((other) => other.name === paper.name && other.size === paper.size) === index,
      )
      const copyIds = await copy.keepAll(papers, category, certificate.year ?? incomeYear)
      await onApply((current) => {
        const next = addCertificate(current, certificate.amounts, owner, mode, payslipAnswers !== null)
        return copyIds.length > 0 ? linkCopy(next, certificate, copyIds, mode) : next
      })
      setKept(copy.isVisitor ? null : { count: copyIds.length, of: papers.length })
      setIsSaved(true)
    }, "Les montants n'ont pas pu être enregistrés.")

  const setAmount = (id: string, value: number | null) =>
    setRead(
      read && {
        ...read,
        amounts: read.amounts.map((amount) => (amount.id === id ? { ...amount, value } : amount)),
      },
    )

  const openFile = () => {
    if (!file) return
    const url = URL.createObjectURL(file)
    window.open(url, "_blank", "noopener")
    setTimeout(() => URL.revokeObjectURL(url), 60_000)
  }

  const found = read?.amounts.filter((amount) => !toComplete.has(amount.id)) ?? []
  const open = read?.amounts.filter((amount) => toComplete.has(amount.id)) ?? []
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
                Montants enregistrés
              </DialogTitle>
              <DialogDescription>
                {isInQuestionnaire ? "Ils sont dans vos réponses." : "Votre simulation est recalculée."}{" "}
                {payslipAnswers
                  ? "C'est une estimation : ajoutez votre fiche annuelle 281.10 dès que vous la recevez, elle prendra sa place."
                  : "L'administration peut demander ce document pendant 7 ans."}
              </DialogDescription>
            </DialogHeader>
            {kept !== null && kept.count > 0 && (
              <p role="status" className="text-sm text-foreground">
                {kept.count < kept.of
                  ? `Documents gardés dans votre espace : ${kept.count} sur ${kept.of}, il n'y avait pas de place pour tout. Les montants sont tous repris.`
                  : kept.count > 1
                    ? `Vos ${kept.count} documents sont dans votre espace. Vous pouvez les ouvrir quand vous voulez.`
                    : "Le document est dans votre espace. Vous pouvez l'ouvrir quand vous voulez."}
              </p>
            )}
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
                  close()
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
        ) : !certificate ? (
          <>
            <DialogHeader>
              <DialogTitle>Ajouter un document</DialogTitle>
              <DialogDescription>
                Votre déclaration MyMinfin en PDF, ou une fiche annuelle en PDF ou en photo : salaire (281.10), pension
                (281.11), mutuelle (281.12), chômage (281.13), indemnités, dirigeant (281.20) ou épargne pension (281.60).
              </DialogDescription>
            </DialogHeader>
            {withPayslips && (
              <section>
                <h3 className="text-sm font-semibold text-foreground">Pour votre salaire, deux possibilités</h3>
                <ul className="mt-2 grid gap-3 sm:grid-cols-2">
                  <li className="rounded-xl border border-border p-3 text-sm">
                    <p className="flex items-center gap-2 font-medium text-foreground">
                      <FileText className="h-4 w-4 shrink-0 text-primary" aria-hidden />
                      Fiche annuelle 281.10
                    </p>
                    <p className="mt-1 text-muted-foreground">Toute l&apos;année est dessus : aucune question.</p>
                  </li>
                  <li className="rounded-xl border border-border p-3 text-sm">
                    <p className="flex items-center gap-2 font-medium text-foreground">
                      <CalendarDays className="h-4 w-4 shrink-0 text-primary" aria-hidden />
                      Fiche de paie d&apos;un mois
                    </p>
                    <p className="mt-1 text-muted-foreground">
                      Quelques questions, puis Magifin estime votre année {incomeYear}.
                    </p>
                  </li>
                </ul>
              </section>
            )}
            <PdfDropzone label="Votre déclaration ou votre fiche annuelle" isReading={isBusy || isLeaving} onFile={readFile} withPhotos />
            {failure}
            {error && (
              <p className="flex flex-wrap gap-x-6 gap-y-2 text-sm">
                {isPayslipRefused && (
                  <Link href={buildNewUrl(taxYear + 1)} className={LINK}>
                    Commencer ma déclaration {taxYear + 1}
                  </Link>
                )}
                {withPayslips && (
                  <button type="button" onClick={() => openPayslip(null, null, false)} className={LINK}>
                    Recopier ma fiche de paie
                  </button>
                )}
                <button type="button" onClick={() => onOpenStep("revenu")} className={LINK}>
                  Indiquer les montants moi-même
                </button>
              </p>
            )}
            <p className="flex items-start gap-2 text-sm text-muted-foreground">
              <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-accent" />
              La lecture se fait sur votre appareil. Seuls les montants, les cases cochées, le type de document et
              l&apos;année sont envoyés à Magifin.
              {files && " Une fois les montants confirmés, le document est gardé dans votre espace privé."}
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
                {payslipAnswers
                  ? `${certificate.name}. Avec quelques réponses, Magifin estime toute votre année ${incomeYear}.`
                  : `${certificate.name}${certificate.year ? `, revenus de ${certificate.year}` : ""}. Comparez chaque montant avec votre document.`}
              </DialogDescription>
            </DialogHeader>

            {certificate.year !== null && certificate.year !== incomeYear && (
              <Warning>
                Cette fiche concerne {certificate.year}. Votre déclaration {taxYear} concerne les revenus de {incomeYear}
                {payslipAnswers && " : si votre salaire a changé, l'estimation sera moins juste"}.
              </Warning>
            )}
            {certificate.year === null && file && (
              <Warning>Nous n&apos;avons pas trouvé l&apos;année. Vérifiez qu&apos;il s&apos;agit de {incomeYear}.</Warning>
            )}

            {isScan && (
              <Warning>Ces montants viennent d&apos;une image. Comparez chaque chiffre avec votre document.</Warning>
            )}
            {file && (
              <Button variant="outline" size="sm" onClick={openFile} className="justify-self-start">
                <ExternalLink className="mr-2 h-4 w-4" />
                Ouvrir mon document
              </Button>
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
                {replacesEstimate && !isCounted && (
                  <p className="text-sm text-foreground">
                    Votre simulation contient une estimation faite avec votre fiche de paie. Votre fiche annuelle la remplace.
                  </p>
                )}
                {isCounted && (
                  <p className="flex items-start gap-2 text-sm text-foreground">
                    <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-amber-600" aria-hidden />
                    <span>
                      <span className="font-semibold text-amber-800">Cette fiche est déjà dans votre simulation.</span>{" "}
                      Nous avons choisi «&nbsp;Le remplacer&nbsp;» pour ne pas compter le montant deux fois.
                    </span>
                  </p>
                )}
                <Choice
                  legend="Votre simulation a déjà un montant. Que faire ?"
                  options={[
                    { value: "replace", label: "Le remplacer" },
                    { value: "add", label: "Ajouter, c'est une fiche de plus" },
                  ]}
                  value={mode}
                  onChange={setChosenMode}
                />
              </>
            )}

            {payslipAnswers && year && (
              <PayslipForm
                payslip={payslip}
                answers={payslipAnswers}
                onChange={changePayslip}
                year={year}
                taxYear={taxYear}
                onExtraFile={(id, paper) => setExtraFiles((files) => ({ ...files, [id]: paper }))}
              />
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
            {!payslipAnswers && (
              <p className="text-xs text-muted-foreground">
                Un autre montant sur votre fiche ?{" "}
                <button
                  type="button"
                  onClick={() => onOpenStep(certificateStep(certificate))}
                  className={cn(LINK, "text-xs")}
                >
                  Ouvrir le questionnaire
                </button>
              </p>
            )}

            {automaticMode === null && mode === "replace" && certificate.amounts.some((amount) => amount.id === "taxWithheld" && amount.value !== null) && (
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
            {file && <KeepCopyNote copy={copy} />}
            {failure}
            <DialogFooter>
              <Button variant="ghost" onClick={close} disabled={isBusy}>
                Autre document
              </Button>
              <Button onClick={save} disabled={isBusy}>
                {isBusy && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                {automaticMode === null && mode === "replace" ? "Remplacer les montants" : "Ajouter à ma simulation"}
              </Button>
            </DialogFooter>
          </>
        )}
      </DialogContent>
    </Dialog>
  )
}
