"use client"

// Cache invalidation: TrendingUp icon fix
import { useCallback, useEffect, useState } from "react"
import { useRouter, useSearchParams } from "next/navigation"
import Link from "next/link"
import {
  ArrowRight,
  CheckCircle2,
  TrendingUp,
  ShieldCheck,
  ExternalLink,
  Edit3,
  Lock,
  Calculator,
  Save,
  Calendar,
  FileText,
  LayoutDashboard,
  AlertCircle,
} from "lucide-react"
import { useAuth } from "@/lib/auth-context"
import { AccountDropdown } from "@/components/account-dropdown"
import { LAST_VIEWED_KEY, useWizard, wizardStore, getLastCompletedStepId, withDefaultAnswers } from "@/lib/wizard-store"
import type { WizardAnswers } from "@/lib/wizard-store"
import { formatMoney } from "@/lib/formatMoney"
import { isProvisionalTaxYear } from "@/lib/fiscal/tax-year"
import { getNeededDocuments } from "@/lib/dashboard-items"
import { getIncompleteItems, getMissingParts, getSavings } from "@/lib/optimisations"
import { buildResumeUrl } from "@/lib/resume-url"
import { useTaxResult } from "@/lib/use-tax-result"
import { track } from "@/lib/track"
import { formatDeclarationYear } from "@/lib/format-declaration-year"
import { SaveConflictError, saveDraft } from "@/lib/save-draft"
import { Button } from "@/components/ui/button"
import { OFFERS_URL, PARTNER_URL, SIGN_UP_URL } from "@/lib/offers"
import { AdvantageOverview } from "@/components/results/advantage-overview"
import { EditAnswers } from "@/components/results/edit-answers"
import { FilingGuide } from "@/components/results/filing-guide"
import { NextStep } from "@/components/results/next-step"
import { OpportunityList } from "@/components/results/opportunity-list"
import { OptimisationSections } from "@/components/results/optimisation-sections"
import { SaveConflict } from "@/components/results/save-conflict"
import { SaveSimulationDialog } from "@/components/results/save-simulation-dialog"
import { VisitorTeaser } from "@/components/results/visitor-teaser"
import { cn } from "@/lib/utils"

const ACCOUNT_BENEFITS = [
  "La liste des avantages que vous n'utilisez pas encore",
  "Un exemple complet, avec son montant",
  "Vos simulations et vos documents au même endroit",
]

export function ResultsContent() {
  const router = useRouter()
  const searchParams = useSearchParams()
  const simulationId = searchParams.get("simulationId")
  const { state, setAnswer, hasUnsavedChanges } = useWizard()
  const { answers, completedStepIds, editingSimulationId } = state
  const { user: authUser, isLoading: authLoading } = useAuth()
  const [savedSuccess, setSavedSuccess] = useState(false)
  const [saveError, setSaveError] = useState<Error | null>(null)
  const authInitialized = !authLoading

  // Saved simulation mode: local state only — NEVER written to wizard store
  const [simulationAnswers, setSimulationAnswers] = useState<WizardAnswers | null>(null)
  const [simulationLoading, setSimulationLoading] = useState(false)
  const [simulationError, setSimulationError] = useState<string | null>(null)

  // Effective answers: saved simulation or current wizard session
  const activeAnswers = simulationAnswers ?? answers
  // While a saved simulation loads, the draft in the browser must not be calculated in its place
  const {
    mapping,
    result: taxResult,
    report,
    loading: taxLoading,
    error: taxError,
  } = useTaxResult(simulationId ? simulationAnswers : answers)
  const isIncomeMissing = mapping?.status === "incomplete" && ["revenu", "activity"].includes(mapping.stepId)
  const savings = getSavings(taxResult)
  const missingParts = getMissingParts(taxResult)
  const taxWithheldMissing = getIncompleteItems(activeAnswers).some((item) => item.id === "tax_withheld")

  // Hydrate wizard store only in current session mode
  useEffect(() => {
    if (!simulationId) {
      wizardStore.hydrate()
    }
  }, [simulationId])

  // Saved simulation mode: fetch from API, store locally, NEVER touch wizard store
  useEffect(() => {
    if (!simulationId) {
      setSimulationAnswers(null)
      return
    }
    let active = true
    setSimulationLoading(true)
    setSimulationAnswers(null)
    setSimulationError(null)
    fetch(`/api/simulations/${simulationId}`)
      .then((res) => res.json())
      .then((data) => {
        if (!active) return
        if (data.simulation) {
          setSimulationAnswers(withDefaultAnswers(data.simulation.wizard_answers))
          // Track last viewed simulation
          if (typeof window !== "undefined") {
            localStorage.setItem(LAST_VIEWED_KEY, simulationId)
          }
        } else {
          setSimulationError(data.error ?? "Cette simulation n'a pas pu être ouverte.")
        }
      })
      .catch(() => {
        if (active) setSimulationError("Erreur de connexion. Rechargez la page pour réessayer.")
      })
      .finally(() => {
        if (active) setSimulationLoading(false)
      })
    return () => {
      active = false
    }
  }, [simulationId])

  // A visitor who signs in later finds this simulation in their account
  useEffect(() => {
    if (!simulationId && taxResult && !taxLoading) wizardStore.markResultSeen()
  }, [simulationId, taxResult, taxLoading])

  // Saves the draft of a signed-in user. The server calculates the tax again before it saves.
  const canAutosave = !simulationId && !!taxResult && !!authUser

  const autosave = useCallback(async () => {
    setSaveError(null)
    try {
      await saveDraft()
    } catch (e) {
      setSaveError(e as Error)
    }
  }, [])

  useEffect(() => {
    // Not again after a failure: the person can then save with the button
    if (canAutosave && !saveError && hasUnsavedChanges()) void autosave()
  }, [canAutosave, saveError, hasUnsavedChanges, autosave, answers])

  // Consistent auth check used throughout the app
  const isAuthenticated = authInitialized && !!authUser

  const handleModifyAnswers = () => {
    const stepId =
      simulationId || editingSimulationId
        ? "taxYear"
        : (getLastCompletedStepId(completedStepIds, answers) ?? undefined)
    router.push(buildResumeUrl(stepId, simulationId ?? undefined))
  }

  const handleCreateSpace = () => {
    track("click_create_space")
  }

  const handleInsuranceCta = () => {
    track("click_insurance_cta", { source: "results_page" })
  }

  const handleSimulationSaved = () => {
    setSaveError(null)
    setSavedSuccess(true)
    track("simulation_saved")
    setTimeout(() => setSavedSuccess(false), 3000)
  }

  const documents = getNeededDocuments(activeAnswers)
  const isSaved = !!simulationId || (!!editingSimulationId && !hasUnsavedChanges())
  const taxYear = activeAnswers.taxYear ?? 0
  const sections = {
    answers: activeAnswers,
    result: taxResult,
    simulationId: simulationId ?? undefined,
  }

  return (
    <div className="flex min-h-screen flex-col bg-background">
      <header className="border-b border-border/50 px-4 py-4 sm:px-6">
        <div className="mx-auto flex max-w-4xl flex-wrap items-center justify-between gap-x-4 gap-y-3">
          <Link href="/" className="flex items-center gap-2 transition-opacity hover:opacity-80">
            <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-primary">
              <span className="text-sm font-bold text-primary-foreground">M</span>
            </div>
            <span className="font-[family-name:var(--font-heading)] text-lg font-bold tracking-tight text-foreground">
              Magifin
            </span>
          </Link>

          <div className="order-last flex w-full items-center gap-4 sm:order-none sm:w-auto">
            <button
              onClick={handleModifyAnswers}
              disabled={!!simulationId && simulationAnswers === null}
              className="flex items-center gap-2 text-sm text-muted-foreground transition-colors hover:text-foreground disabled:opacity-50 disabled:cursor-not-allowed"
            >
              <Edit3 className="h-4 w-4" />
              Modifier
            </button>
            <span className="text-border">|</span>
            {isAuthenticated && (
              <>
                <Link
                  href="/dashboard"
                  className="flex items-center gap-2 text-sm text-muted-foreground transition-colors hover:text-foreground"
                >
                  <LayoutDashboard className="h-4 w-4" />
                  Tableau de bord
                </Link>
                <span className="text-border">|</span>
              </>
            )}
            <Link
              href="/"
              className="text-sm text-muted-foreground transition-colors hover:text-foreground"
            >
              Accueil
            </Link>
          </div>

          <div className="flex items-center gap-3">
            {isAuthenticated && <AccountDropdown />}
            {/* Save button for authenticated users */}
            {editingSimulationId && !!authUser && taxResult && !simulationId && (
              <SaveSimulationDialog
                taxYear={answers.taxYear}
                taxResult={taxResult}
                editingSimulationId={editingSimulationId}
                onSaved={handleSimulationSaved}
                trigger={
                  <Button variant="outline" size="sm" className="gap-2" aria-label="Sauvegarder">
                    <Save className="h-4 w-4" />
                    <span className="hidden sm:inline">Sauvegarder</span>
                  </Button>
                }
              />
            )}
            {/* Login link for unauthenticated users */}
            {authInitialized && !authUser && (
              <Link
                href="/auth/login?redirect=/results"
                className="text-sm font-medium text-muted-foreground transition-colors hover:text-foreground"
              >
                Se connecter
              </Link>
            )}
          </div>
        </div>
      </header>

      {/* Save success toast */}
      {savedSuccess && (
        <div className="fixed top-4 right-4 z-50 animate-in slide-in-from-top-2 fade-in duration-300">
          <div className="flex items-center gap-2 rounded-lg border border-accent/20 bg-accent/10 px-4 py-3 shadow-lg">
            <CheckCircle2 className="h-4 w-4 text-accent" />
            <span className="text-sm font-medium text-foreground">Simulation sauvegardée</span>
          </div>
        </div>
      )}

      <main className="mx-auto w-full max-w-4xl flex-1 px-6 py-16">
        {/* Hero estimate - totals and final balance (RESTORED) */}
        <div className="mb-14 flex flex-col items-center text-center">
          <p className="text-xs font-medium uppercase tracking-widest text-muted-foreground">
            Votre situation analysée
          </p>

              {activeAnswers.taxYear && (
                <div className="mb-4 flex items-center gap-2 text-sm text-muted-foreground">
                  <Calendar className="h-4 w-4" />
                  <span>{formatDeclarationYear(activeAnswers.taxYear - 1)}</span>
                </div>
              )}

          <p className="mb-3 mt-6 text-sm font-semibold uppercase tracking-widest text-accent">
            Votre estimation fiscale
          </p>
          
          {/* Primary focus: show final balance/result */}
          {taxResult && !taxLoading && (
            <>
              <h1 className="font-[family-name:var(--font-heading)] text-3xl font-bold text-foreground sm:text-4xl text-balance mb-2">
                {taxResult.refundOrBalance === 0
                  ? "Rien à payer ni à récupérer"
                  : taxResult.refundOrBalance > 0
                  ? "Remboursement estimé"
                  : taxWithheldMissing
                    ? "Impôt estimé, avant déduction du précompte"
                    : "Montant estimé à payer"}
              </h1>
              <div className="mt-6 flex items-baseline justify-center gap-3 sm:gap-4">
                <span className="font-[family-name:var(--font-heading)] text-6xl font-extrabold tracking-tight text-primary sm:text-7xl">
                  {formatMoney(Math.abs(taxResult.refundOrBalance))}
                </span>
              </div>
              {taxWithheldMissing && (
                <p className="mt-4 max-w-xl text-sm text-foreground">
                  Votre employeur a déjà retenu une partie de cet impôt.{" "}
                  <Link
                    href={buildResumeUrl("revenu", simulationId ?? undefined)}
                    className="font-semibold text-primary underline"
                  >
                    Indiquez le précompte professionnel
                  </Link>{" "}
                  pour voir votre remboursement ou votre solde à payer.
                </p>
              )}
            </>
          )}

          {simulationError && <p className="text-sm text-destructive">{simulationError}</p>}

          {mapping && mapping.status !== "ready" && !simulationLoading && (
            <>
              <h1 className="font-[family-name:var(--font-heading)] text-3xl font-bold text-foreground sm:text-4xl text-balance">
                {mapping.status === "unsupported" ? "Bientôt disponible" : "Complétez vos informations"}
              </h1>
              <p className="mt-3 text-muted-foreground">{mapping.message}</p>
              {mapping.status === "incomplete" && (
                <div className="mt-5 flex flex-wrap justify-center gap-3">
                  <Button asChild>
                    <Link href={buildResumeUrl(mapping.stepId, simulationId ?? undefined)}>
                      {isIncomeMissing ? "Indiquer mes revenus" : "Compléter"}
                      <ArrowRight className="ml-2 h-4 w-4" />
                    </Link>
                  </Button>
                  {isIncomeMissing && !simulationId && (
                    <Button variant="outline" onClick={() => setAnswer("noIncome", true)}>
                      Je n&apos;ai eu aucun revenu{answers.taxYear ? ` en ${answers.taxYear - 1}` : ""}
                    </Button>
                  )}
                </div>
              )}
            </>
          )}

          <p className="mt-4 text-sm text-muted-foreground">
            {mapping?.status === "ready" && mapping.approximate
              ? "Résultat approximatif, calculé à partir d'une tranche de salaire. Indiquez votre salaire imposable pour un résultat plus précis."
              : "*Estimation basée sur les informations fournies. Le montant réel peut varier."}
          </p>

          {taxResult && isProvisionalTaxYear(activeAnswers.taxYear) && (
            <p className="mt-4 w-full max-w-xl rounded-xl border border-border bg-muted/50 p-4 text-left text-sm text-muted-foreground">
              <strong className="text-foreground">Résultat provisoire.</strong> Les règles définitives pour la
              déclaration {activeAnswers.taxYear} (revenus de {activeAnswers.taxYear! - 1}) ne sont pas encore
              publiées. Magifin les mettra à jour dès leur publication.
            </p>
          )}

          {saveError instanceof SaveConflictError && (
            <div className="mt-6 w-full max-w-xl">
              <SaveConflict onSolved={handleSimulationSaved} />
            </div>
          )}

          {saveError && !(saveError instanceof SaveConflictError) && (
            <div
              role="alert"
              className="mt-6 flex w-full max-w-xl items-center justify-between gap-4 rounded-xl border border-destructive/30 bg-destructive/5 p-4 text-left"
            >
              <p className="text-sm text-destructive">
                Votre simulation n&apos;est pas encore sauvegardée. {saveError.message}
              </p>
              <Button size="sm" variant="outline" onClick={() => void autosave()}>
                Réessayer
              </Button>
            </div>
          )}

          {missingParts.length > 0 && (
            <div className="mt-6 w-full max-w-xl rounded-xl border border-amber-500/40 bg-amber-500/5 p-4 text-left">
              <p className="flex items-center gap-2 text-sm font-semibold text-foreground">
                <AlertCircle className="h-4 w-4 shrink-0 text-amber-600" />
                Pas encore compris dans ce calcul
              </p>
              <ul className="mt-2 list-disc space-y-1 pl-9 text-sm text-muted-foreground">
                {missingParts.map((part) => (
                  <li key={part}>{part}</li>
                ))}
              </ul>
            </div>
          )}

          {authInitialized && !authUser && (
            <>
              <Button
                size="lg"
                className="mt-8 h-12 px-8 text-base"
                asChild
                onClick={handleCreateSpace}
              >
                <Link href={SIGN_UP_URL}>
                  {"Créer mon espace Magifin"}
                  <ArrowRight className="ml-2 h-4 w-4" />
                </Link>
              </Button>
              <p className="mt-2 text-xs text-muted-foreground">
                {"Gratuit · Sans engagement · 5 minutes"}
              </p>
            </>
          )}

          {isAuthenticated && (
            <div className="mt-8 flex flex-col gap-3">
              {report?.level === "paid" && report.guide.status === "ready" && (
                <Button size="lg" className="h-12 px-8 text-base" asChild>
                  <a href="#declaration">
                    Remplir ma déclaration
                    <ArrowRight className="ml-2 h-4 w-4" />
                  </a>
                </Button>
              )}
              {report?.level === "free" && (
                <Button size="lg" className="h-12 px-8 text-base" asChild>
                  <Link href={OFFERS_URL}>
                    Débloquer ma déclaration
                    <ArrowRight className="ml-2 h-4 w-4" />
                  </Link>
                </Button>
              )}
              <Button size="lg" variant="outline" className="h-12 px-8 text-base" asChild>
                <Link href="/dashboard">Accéder au tableau de bord</Link>
              </Button>
            </div>
          )}
        </div>

        {report && <AdvantageOverview summary={report.summary} />}
        <OptimisationSections {...sections} parts={["incomplete"]} className="mb-6" />

        {report?.level === "visitor" && (
          <VisitorTeaser summary={report.summary} taxYear={taxYear} onSignUp={handleCreateSpace} />
        )}
        {report && <OpportunityList report={report} taxYear={taxYear} simulationId={simulationId ?? undefined} />}

        {report?.guide.status === "ready" && <FilingGuide guide={report.guide} />}
        {report?.level === "paid" && report.guide.status === "unavailable" && (
          <p className="mb-6 rounded-2xl border border-border bg-muted/50 p-6 text-sm text-foreground">
            La liste des lignes à recopier n&apos;est pas encore disponible pour la déclaration {taxYear}. Elle le sera
            dès que Magifin aura vérifié le formulaire officiel de cette année.
          </p>
        )}

        {(!simulationId || simulationAnswers) && (
          <EditAnswers answers={activeAnswers} simulationId={simulationId ?? undefined} />
        )}

        <div className="grid gap-6 sm:grid-cols-2">
          {/* Left: documents for someone signed in, what an account brings for a visitor */}
          <div className="flex flex-col rounded-2xl border border-border bg-card p-6 shadow-sm">
            <div className="mb-4 flex items-center gap-3">
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-accent/10 text-accent">
                {isAuthenticated ? <FileText className="h-5 w-5" /> : <TrendingUp className="h-5 w-5" />}
              </div>
              <h2 className="font-[family-name:var(--font-heading)] font-bold text-card-foreground">
                {isAuthenticated ? "Préparez vos documents" : "Votre compte gratuit"}
              </h2>
            </div>
            <ul className="mb-5 flex flex-col gap-3">
              {(isAuthenticated ? documents.slice(0, 4).map((d) => d.name) : ACCOUNT_BENEFITS).map((text) => (
                <li key={text} className="flex items-start gap-2">
                  {isAuthenticated ? (
                    <FileText className="mt-0.5 h-4 w-4 shrink-0 text-muted-foreground" />
                  ) : (
                    <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-accent" />
                  )}
                  <span className="text-sm text-card-foreground">{text}</span>
                </li>
              ))}
              {isAuthenticated && documents.length === 0 && (
                <li className="text-sm text-muted-foreground">
                  Aucun document n&apos;est nécessaire selon vos réponses.
                </li>
              )}
            </ul>
            <Button
              size="sm"
              className="mt-auto w-full"
              asChild
              onClick={isAuthenticated ? undefined : handleCreateSpace}
            >
              <Link href={isAuthenticated ? "/dashboard/documents" : SIGN_UP_URL}>
                {isAuthenticated ? "Voir mes documents" : "Créer mon espace Magifin"}
                <ArrowRight className="ml-2 h-3.5 w-3.5" />
              </Link>
            </Button>
          </div>

          {/* Right: Assurance partner */}
          <div className="rounded-2xl border border-border bg-card p-6 shadow-sm">
            <div className="mb-4 flex items-center gap-3">
              <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-accent/10 text-accent">
                <ShieldCheck className="h-5 w-5" />
              </div>
              <h2 className="font-[family-name:var(--font-heading)] font-bold text-card-foreground">
                {"Optimisez vos assurances"}
              </h2>
            </div>
            <p className="text-sm leading-relaxed text-card-foreground">
              {"Certaines assurances peuvent améliorer votre protection financière tout en réduisant votre charge fiscale."}
            </p>
            <p className="mt-3 text-xs leading-relaxed text-muted-foreground">
              {"Vérifiez si des optimisations supplémentaires sont possibles dans votre déclaration."}
            </p>
            <Button
              size="sm"
              variant="outline"
              className="mt-5 w-full"
              asChild
              onClick={handleInsuranceCta}
            >
              <a
                href={PARTNER_URL}
                target="_blank"
                rel="noopener noreferrer"
              >
                {"Vérifier mes assurances"}
                <ExternalLink className="ml-2 h-3.5 w-3.5" />
              </a>
            </Button>
          </div>
        </div>

        {/* Tax Computation Card */}
        <div className="mt-6 rounded-2xl border border-border bg-card p-6 shadow-sm">
          <div className="mb-4 flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-accent/10 text-accent">
              <Calculator className="h-5 w-4" />
            </div>
            <h2 className="font-[family-name:var(--font-heading)] font-bold text-card-foreground">
              {"Calcul d\u2019impôt estimé"}
            </h2>
          </div>

          {(taxLoading || simulationLoading) && (
            <div className="flex items-center gap-2 text-sm text-muted-foreground">
              <div className="h-4 w-4 animate-spin rounded-full border-2 border-primary border-t-transparent" />
              {simulationLoading ? "Chargement de la simulation..." : "Calcul en cours..."}
            </div>
          )}

          {taxError && !taxLoading && (
            <p className="text-sm text-destructive">{taxError}</p>
          )}

          {taxResult && !taxLoading && !isAuthenticated && (
            <div className="space-y-2">
              {!!activeAnswers.annualGrossIncome && (
                <div className="flex items-center justify-between text-sm">
                  <span className="font-medium text-muted-foreground">Votre salaire imposable</span>
                  <span className="font-[family-name:var(--font-heading)] font-semibold text-card-foreground">
                    {formatMoney(activeAnswers.annualGrossIncome)}
                  </span>
                </div>
              )}
              <div className="flex items-center justify-between text-sm">
                <span className="font-medium text-muted-foreground">
                  {taxResult.refundOrBalance >= 0 ? "Remboursement estimé" : "Montant estimé à payer"}
                </span>
                <span className="font-[family-name:var(--font-heading)] text-base font-bold text-primary">
                  {formatMoney(Math.abs(taxResult.refundOrBalance))}
                </span>
              </div>
              <p className="flex items-center gap-2 border-t border-border pt-3 text-sm text-muted-foreground">
                <Lock className="h-4 w-4 shrink-0 text-accent" />
                Créez votre espace pour voir le calcul étape par étape.
              </p>
            </div>
          )}

          {taxResult && !taxLoading && isAuthenticated && (
            <div className="space-y-4">
              <div className="space-y-2">
                <div className="flex items-center justify-between text-sm">
                  <span className="text-muted-foreground font-medium">Impôt avant avantages</span>
                  <span className="font-[family-name:var(--font-heading)] font-semibold text-card-foreground">{formatMoney(taxResult.baseTax)}</span>
                </div>

                {savings.map((item) => (
                  <div key={item.id} className="flex items-center justify-between text-sm pl-4 border-l-2 border-primary/20">
                    <span className="text-muted-foreground">{item.title}</span>
                    <span className="font-[family-name:var(--font-heading)] font-medium text-primary">
                      {item.amount >= 0 ? "-" : "+"}{formatMoney(Math.abs(item.amount))}
                    </span>
                  </div>
                ))}

                <div className="flex items-center justify-between text-sm border-t border-border/50 pt-2">
                  <span className="font-medium">= Impôt après avantages</span>
                  <span className="font-[family-name:var(--font-heading)] font-bold text-primary text-base">{formatMoney(taxResult.estimatedTax)}</span>
                </div>
                {taxResult.municipalTax !== undefined && (
                  <p className="text-xs text-muted-foreground">
                    Dont {formatMoney(taxResult.municipalTax)} de taxe communale.
                  </p>
                )}
                {(taxResult.advanceSurcharge ?? 0) > 0 && (
                  <p className="text-xs text-muted-foreground">
                    Dont {formatMoney(taxResult.advanceSurcharge ?? 0)} de majoration, parce que les versements
                    anticipés manquent ou sont trop bas.
                  </p>
                )}
              </div>

              {/* LINE 2: Déjà prélevé vs Impôt dû = Remboursement / Complément */}
              <div className="space-y-2 border-t border-border pt-4">
                <div className="flex items-center justify-between text-sm">
                  <span className="text-muted-foreground font-medium">Déjà prélevé</span>
                  <span className="font-[family-name:var(--font-heading)] font-semibold text-card-foreground">{formatMoney(taxResult.taxesAlreadyPaid)}</span>
                </div>

                <div className="flex items-center justify-between text-sm">
                  <span className="text-muted-foreground font-medium">Impôt après avantages</span>
                  <span className="font-[family-name:var(--font-heading)] font-semibold text-card-foreground">{formatMoney(taxResult.estimatedTax)}</span>
                </div>

                {(taxResult.socialContribution ?? 0) > 0 && (
                  <div className="flex items-center justify-between text-sm">
                    <span className="text-muted-foreground font-medium">Cotisation spéciale de sécurité sociale</span>
                    <span className="font-[family-name:var(--font-heading)] font-semibold text-card-foreground">{formatMoney(taxResult.socialContribution ?? 0)}</span>
                  </div>
                )}

                {taxResult.refundOrBalance !== 0 && (
                  <div className={cn("flex items-center justify-between text-sm rounded-lg border-2 px-3 py-2", taxResult.refundOrBalance >= 0 ? "border-primary/35 bg-primary/8" : "border-destructive bg-destructive/5")}>
                    <span className={cn("font-medium", taxResult.refundOrBalance >= 0 ? "text-primary" : "text-destructive")}>
                      = {taxResult.refundOrBalance >= 0 ? "Remboursement estimé" : "Solde restant dû"}
                    </span>
                    <span
                      className={cn(
                        "font-[family-name:var(--font-heading)] font-bold text-base",
                        taxResult.refundOrBalance >= 0 ? "text-primary" : "text-destructive"
                      )}
                    >
                      {taxResult.refundOrBalance >= 0
                        ? `+${formatMoney(taxResult.refundOrBalance)}`
                        : formatMoney(taxResult.refundOrBalance)}
                    </span>
                  </div>
                )}
              </div>

              {/* Footer: Effective tax rate and disclaimer */}
              <div className="space-y-2 border-t border-border/40 pt-2.5">
                <div className="flex items-center justify-between">
                  <p className="text-xs font-medium text-muted-foreground/60">Taux effectif</p>
                  <p className="font-[family-name:var(--font-heading)] text-xs font-semibold text-muted-foreground">
                    {(taxResult.effectiveTaxRate * 100).toFixed(1)}%
                  </p>
                </div>
                <p className="text-center text-xs text-muted-foreground">
                  Estimation basée sur les informations que vous avez fournies.
                </p>
              </div>
            </div>
          )}

          {mapping && mapping.status !== "ready" && (
            <p className="text-sm text-muted-foreground">{mapping.message}</p>
          )}
        </div>

        <OptimisationSections {...sections} parts={["savings"]} className="my-6" />

        {taxResult && authInitialized && (
          <div className="mt-6">
            <NextStep
              {...(isAuthenticated
                ? {
                    title: isSaved ? "Votre simulation est dans votre espace" : "Votre espace Magifin",
                    text: "Retrouvez-y ce qu'il vous reste à faire et comparez vos simulations.",
                    action: { label: "Accéder au tableau de bord", href: "/dashboard" },
                    secondary: { label: "Voir mes simulations", href: "/dashboard/simulations" },
                  }
                : {
                    title: "Gardez ce résultat",
                    text: "Votre espace garde votre simulation et vos réponses pour l'année prochaine.",
                    action: { label: "Créer mon espace gratuit", href: SIGN_UP_URL, onClick: handleCreateSpace },
                    secondary: { label: "J'ai déjà un compte", href: "/auth/login?redirect=/results" },
                  })}
            />
          </div>
        )}

        {/* Disclaimer */}
        <div className="mt-12 flex flex-col items-center gap-3 text-center">
          <p className="max-w-lg text-xs leading-relaxed text-muted-foreground/70">
            {"Estimation indicative basée sur les informations fournies. Magifin ne remplace pas un conseiller fiscal. Vérifiez toujours votre déclaration avant envoi."}
          </p>
        </div>
      </main>
    </div>
  )
}
