"use client"

// Cache invalidation: TrendingUp icon fix
import { useEffect, useState, useRef } from "react"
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
  LayoutDashboard,
  AlertCircle,
} from "lucide-react"
import { useAuth } from "@/lib/auth-context"
import { AccountDropdown } from "@/components/account-dropdown"
import { useWizard, wizardStore, getLastCompletedStepId, withDefaultAnswers } from "@/lib/wizard-store"
import type { WizardAnswers } from "@/lib/wizard-store"
import { formatMoney } from "@/lib/formatMoney"
import { isProvisionalTaxYear } from "@/lib/fiscal/tax-year"
import { getIncompleteItems, getMissingParts, getSavings } from "@/lib/optimisations"
import { buildResumeUrl } from "@/lib/resume-url"
import { useTaxResult } from "@/lib/use-tax-result"
import { track } from "@/lib/track"
import { formatDeclarationYear } from "@/lib/format-declaration-year"
import { generateDefaultSimulationName } from "@/lib/generateDefaultSimulationName"
import { Button } from "@/components/ui/button"
import { EditAnswers } from "@/components/results/edit-answers"
import { OptimisationSections } from "@/components/results/optimisation-sections"
import { SaveSimulationDialog } from "@/components/results/save-simulation-dialog"
import { cn } from "@/lib/utils"

const PARTNER_URL =
  "https://www.assurances-maron.be/devis-epargne-pension?utm_source=magifin&utm_medium=results&utm_campaign=insurance"

export function ResultsContent() {
  const router = useRouter()
  const searchParams = useSearchParams()
  const simulationId = searchParams.get("simulationId")
  const { state, markAsSaved, setEditingSimulationId } = useWizard()
  const { answers, completedStepIds, editingSimulationId } = state
  const { user: authUser, isLoading: authLoading } = useAuth()
  const [savedSuccess, setSavedSuccess] = useState(false)
  const [authInitialized, setAuthInitialized] = useState(false)

  // Saved simulation mode: local state only — NEVER written to wizard store
  const [simulationAnswers, setSimulationAnswers] = useState<WizardAnswers | null>(null)
  const [simulationLoading, setSimulationLoading] = useState(false)

  // Effective answers: saved simulation or current wizard session
  const activeAnswers = simulationAnswers ?? answers
  // While a saved simulation loads, the draft in the browser must not be calculated in its place
  const {
    mapping,
    result: taxResult,
    loading: taxLoading,
    error: taxError,
  } = useTaxResult(simulationId ? simulationAnswers : answers)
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
    setSimulationLoading(true)
    setSimulationAnswers(null)
    fetch(`/api/simulations/${simulationId}`)
      .then((res) => res.json())
      .then((data) => {
        if (data.simulation) {
          setSimulationAnswers(withDefaultAnswers(data.simulation.wizard_answers))
          // Track last viewed simulation
          if (typeof window !== "undefined") {
            localStorage.setItem("magifin_last_viewed_simulation_id", simulationId)
          }
        }
      })
      .catch(() => {})
      .finally(() => setSimulationLoading(false))
  }, [simulationId])

  // Ensure auth initializes within reasonable time (max 2 seconds)
  useEffect(() => {
    if (!authLoading) {
      setAuthInitialized(true)
    } else {
      setAuthInitialized(false)
    }
    
    const timeout = setTimeout(() => {
      setAuthInitialized(true)
    }, 2000)
    
    return () => clearTimeout(timeout)
  }, [authLoading, authUser])

  // AUTOSAVE: Results page is source of truth for persisted tax_result
  // Support both CREATE (new simulations) and UPDATE (existing simulations)
  const autosaveInProgressRef = useRef(false)
  const hasCreatedRef = useRef(false)

  useEffect(() => {
    // Skip if viewing a saved simulation directly (read-only URL param)
    if (simulationId) return
    // Skip if prerequisites not met
    if (!taxResult || !authUser || authLoading || !answers.taxYear) return
    // Skip if we already created a new simulation this session
    if (!editingSimulationId && hasCreatedRef.current) return
    // Skip if a save is already in progress
    if (autosaveInProgressRef.current) return

    autosaveInProgressRef.current = true

    // Mark create intent before async fetch to prevent double CREATE
    if (!editingSimulationId) {
      hasCreatedRef.current = true
    }

    fetch("/api/simulations/save", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        simulation_id: editingSimulationId ?? null,
        tax_year: answers.taxYear,
        // For new simulations: create a default name
        // For updates: preserve existing name
        name: editingSimulationId
          ? null
          : generateDefaultSimulationName(answers.taxYear ?? undefined),
        wizard_answers: answers,
        tax_result: taxResult,
      }),
    })
      .then((res) => res.json())
      .then((data) => {
        if (data.simulation?.id) {
          if (!editingSimulationId) {
            // New simulation created �� store ID so next autosaves use UPDATE
            setEditingSimulationId(data.simulation.id)
            if (typeof window !== "undefined") {
              localStorage.setItem("magifin_last_viewed_simulation_id", data.simulation.id)
            }
          }
          markAsSaved()
        }
      })
      .catch((err) => console.error("[autosave] Failed:", err))
      .finally(() => {
        autosaveInProgressRef.current = false
      })
  }, [simulationId, editingSimulationId, taxResult, authUser, authLoading, answers, markAsSaved, setEditingSimulationId])

  // Consistent auth check used throughout the app
  const isAuthenticated = authInitialized && !!authUser

  const handleModifyAnswers = () => {
    if (simulationId) {
      // Saved simulation mode: pass only wizard_answers (old format)
      // The wizard will auto-compute completedStepIds based on answers
      router.push(`/wizard?resume=${encodeURIComponent(btoa(JSON.stringify(simulationAnswers)))}&simulationId=${simulationId}`)
    } else {
      // Session mode: pass full state structure to preserve edit mode context
      const resumeData = {
        answers,
        currentStepId: editingSimulationId
          ? "taxYear"
          : getLastCompletedStepId(completedStepIds, answers),
        completedStepIds,
      }

      router.push(`/wizard?resume=${encodeURIComponent(btoa(JSON.stringify(resumeData)))}`)
    }
  }

  const handleCreateSpace = () => {
    track("click_create_space")
  }

  const handleInsuranceCta = () => {
    track("click_insurance_cta", { source: "results_page" })
  }

  const handleSimulationSaved = () => {
    setSavedSuccess(true)
    markAsSaved()
    track("simulation_saved")
    setTimeout(() => setSavedSuccess(false), 3000)
  }

  const leftCardTitle =
    savings.length > 0
      ? "Débloquez votre optimisation fiscale complète"
      : "Vérification complète de vos droits fiscaux"

  return (
    <div className="flex min-h-screen flex-col bg-background">
      <header className="border-b border-border/50 px-6 py-4">
        <div className="mx-auto flex max-w-4xl flex-col gap-4 sm:items-center sm:justify-between sm:flex-row">
          <Link href="/" className="flex items-center gap-2 transition-opacity hover:opacity-80">
            <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-primary">
              <span className="text-sm font-bold text-primary-foreground">M</span>
            </div>
            <span className="font-[family-name:var(--font-heading)] text-lg font-bold tracking-tight text-foreground">
              Magifin
            </span>
          </Link>

          <div className="flex items-center gap-4">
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
            {authInitialized && !!authUser && taxResult && !simulationId && (
              <SaveSimulationDialog
                wizardAnswers={answers}
                taxResult={taxResult}
                editingSimulationId={editingSimulationId}
                onSaved={handleSimulationSaved}
                trigger={
                  <Button variant="outline" size="sm" className="gap-2">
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
                {taxResult.refundOrBalance >= 0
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
                    href={buildResumeUrl("revenu", activeAnswers, simulationId ?? undefined)}
                    className="font-semibold text-primary underline"
                  >
                    Indiquez le précompte professionnel
                  </Link>{" "}
                  pour voir votre remboursement ou votre solde à payer.
                </p>
              )}
            </>
          )}

          {mapping && mapping.status !== "ready" && !simulationLoading && (
            <>
              <h1 className="font-[family-name:var(--font-heading)] text-3xl font-bold text-foreground sm:text-4xl text-balance">
                {mapping.status === "unsupported" ? "Bientôt disponible" : "Complétez vos informations"}
              </h1>
              <p className="mt-3 text-muted-foreground">{mapping.message}</p>
              {mapping.status === "incomplete" && (
                <Button className="mt-5" asChild>
                  <Link href={buildResumeUrl(mapping.stepId, activeAnswers, simulationId ?? undefined)}>
                    Compléter
                    <ArrowRight className="ml-2 h-4 w-4" />
                  </Link>
                </Button>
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

          {!isAuthenticated && (
            <>
              <Button
                size="lg"
                className="mt-8 h-12 px-8 text-base"
                asChild
                onClick={handleCreateSpace}
              >
                <Link href="/auth/sign-up?from=results">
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
              <Button
                size="lg"
                className="h-12 px-8 text-base"
                asChild
              >
                <Link href="/dashboard">
                  {"Accéder au tableau de bord"}
                  <ArrowRight className="ml-2 h-4 w-4" />
                </Link>
              </Button>
              <Button
                size="lg"
                variant="outline"
                className="h-12 px-8 text-base"
                asChild
              >
                <Link href={simulationId ? `/dashboard/optimisation?simulationId=${simulationId}` : "/dashboard/optimisation"}>
                  {"Voir mes optimisations"}
                </Link>
              </Button>
            </div>
          )}
        </div>

        {/* Cards grid - Left: Optimizations | Right: Insurance */}
        {(!simulationId || simulationAnswers) && (
          <EditAnswers answers={activeAnswers} simulationId={simulationId ?? undefined} />
        )}

        <div className="grid gap-6 sm:grid-cols-2">
          {/* Left: Unlock optimisations */}
          <div className="rounded-2xl border border-border bg-card p-6 shadow-sm">
            <div className="mb-4 flex items-center gap-3">
              <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-accent/10 text-accent">
                <TrendingUp className="h-5 w-5" />
              </div>
              <h2 className="font-[family-name:var(--font-heading)] font-bold text-card-foreground">
                {leftCardTitle}
              </h2>
            </div>
            <ul className="flex flex-col gap-3">
              <li className="flex items-start gap-2">
                <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-accent" />
                <span className="text-sm text-card-foreground">
                  {"Vérification complète de vos droits fiscaux"}
                </span>
              </li>
              <li className="flex items-start gap-2">
                <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-accent" />
                <span className="text-sm text-card-foreground">
                  {"Détection automatique des économies potentielles"}
                </span>
              </li>
              <li className="flex items-start gap-2">
                <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-accent" />
                <span className="text-sm text-card-foreground">
                  {"Assistance jusqu'à la déclaration finale"}
                </span>
              </li>
            </ul>
            {!isAuthenticated && (
              <Button
                size="sm"
                className="mt-5 w-full"
                asChild
                onClick={handleCreateSpace}
              >
                <Link href="/auth/sign-up?from=results">
                  {"Créer mon espace Magifin"}
                  <ArrowRight className="ml-2 h-3.5 w-3.5" />
                </Link>
              </Button>
            )}
            {isAuthenticated && (
              <Button
                size="sm"
                className="mt-5 w-full"
                asChild
              >
                <Link href={simulationId ? `/dashboard/optimisation?simulationId=${simulationId}` : "/dashboard/optimisation"}>
                  {"Voir mes optimisations"}
                  <ArrowRight className="ml-2 h-3.5 w-3.5" />
                </Link>
              </Button>
            )}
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

          {taxResult && !taxLoading && (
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

          {/* Contextual CTA: View optimization details (authenticated users only) */}
          {authInitialized && authUser && taxResult && (
            <Link 
              href={simulationId ? `/dashboard/optimisation?simulationId=${simulationId}` : "/dashboard/optimisation"}
              className="mt-4 inline-flex text-sm text-muted-foreground hover:text-foreground hover:underline transition-colors"
            >
              Voir le détail de mes optimisations →
            </Link>
          )}

          {mapping && mapping.status !== "ready" && (
            <p className="text-sm text-muted-foreground">{mapping.message}</p>
          )}
        </div>

        <div className="mt-10">
          <OptimisationSections
            answers={activeAnswers}
            result={taxResult}
            simulationId={simulationId ?? undefined}
            detailed={isAuthenticated}
            notice={
              !isAuthenticated && (
                <div className="flex items-start gap-3 rounded-lg border border-border bg-card/50 p-4">
                  <Lock className="mt-0.5 h-4 w-4 shrink-0 text-accent" />
                  <div>
                    <p className="text-sm font-semibold text-card-foreground">Débloquez le détail complet</p>
                    <p className="mt-1 text-xs text-muted-foreground">
                      Accédez aux explications et aux prochaines actions.
                    </p>
                    <Button size="sm" asChild className="mt-2" onClick={handleCreateSpace}>
                      <Link href="/auth/sign-up?from=results">
                        Créer mon espace
                        <ArrowRight className="ml-2 h-3 w-3" />
                      </Link>
                    </Button>
                  </div>
                </div>
              )
            }
          />
        </div>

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
