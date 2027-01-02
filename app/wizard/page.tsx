"use client"

import { Suspense, useCallback, useEffect, useMemo, useRef, useState } from "react"
import { useRouter, useSearchParams } from "next/navigation"
import Link from "next/link"
import { ArrowLeft, ArrowRight, CircleAlert, Clock, ExternalLink, Save } from "lucide-react"
import { Button } from "@/components/ui/button"
import { CASES_ID, KINDS_ID, SALARY_ID } from "@/components/wizard/step-activity"
import { WizardProgress } from "@/components/wizard/wizard-progress"
import { MYMINFIN_URL } from "@/lib/myminfin"
import { AccountDropdown } from "@/components/account-dropdown"
import { BackLink } from "@/components/dashboard/back-link"
import { ShowInMenu } from "@/components/dashboard/show-in-menu"
import { ImportCard } from "@/components/import/import-card"
import { SaveConflict } from "@/components/results/save-conflict"
import { SaveSimulationDialog } from "@/components/results/save-simulation-dialog"
import { StartedDraftChoice } from "@/components/started-draft-choice"
import { CHILDCARE_CHILD_ID } from "@/components/wizard/childcare-amounts"
import { EarlierAnswersNote } from "@/components/wizard/earlier-answers-note"
import { EstimateCard, EstimateLine } from "@/components/wizard/estimate"
import { FirstResult } from "@/components/wizard/first-result"
import { getIncompleteItems } from "@/lib/optimisations"
import { MissingAmounts } from "@/components/wizard/missing-amounts"
import { Question } from "@/components/wizard/question"
import { PageTitle, QuestionSection } from "@/components/wizard/step-heading"
import { TopicPage } from "@/components/wizard/topic-page"
import { useEstimate } from "@/components/wizard/use-estimate"
import { useWizard, wizardStore, type WizardAnswers } from "@/lib/wizard-store"
import { useAuth } from "@/lib/auth-context"
import { hasIncome, mapWizardAnswers } from "@/lib/fiscal/belgium/household/from-wizard"
import { getAvailableTaxYears } from "@/lib/fiscal/tax-year"
import { buildFolderUrl, buildImportUrl, readFolderTab } from "@/lib/resume-url"
import { getMainTopic, getUncoveredCases, isCouple, needsChildcareUnderThree } from "@/lib/wizard/answers"
import { getMissingActivityIncome, isFilledIn, isOptional, isSalaryMissing, isStepAnswered } from "@/lib/wizard/open-questions"
import { firstPerson } from "@/lib/wizard/people"
import { needsDirectorStatus, type PersonFieldId } from "@/lib/wizard/person-fields"
import {
  FIRST_RESULT,
  countBeforeResult,
  declineTheRest,
  getAnsweredSteps,
  getNextStepId,
  getPageOf,
  getPages,
  getPreviousStepId,
  type WizardPage,
} from "@/lib/wizard/pages"
import { markChecked } from "@/lib/wizard/year-change"
import { checkSaved } from "@/lib/save-draft"
import { track } from "@/lib/track"
import { cn } from "@/lib/utils"
import { StillToAnswer } from "@/components/wizard/still-to-answer"
import { getOpenSteps } from "@/lib/wizard/still-open"
import { useKeyboardHeight } from "@/lib/use-keyboard-height"

/** The title above the questions of a page that has more than one */
function titleOf({ id }: WizardPage): { title: string; text: string } | null {
  switch (id) {
    case "place":
      return { title: "Commençons par votre déclaration", text: "L'année et votre commune changent le calcul." }
    case "home":
      return { title: "Votre logement", text: "Un prêt hypothécaire peut donner une réduction d'impôt." }
    default:
      return null
  }
}

function WizardContent() {
  const router = useRouter()
  const searchParams = useSearchParams()
  const { state, setAnswer, goToStep, setCompletedStepIds, resetWizard } = useWizard()
  const { user: authUser, profile, isLoading: authLoading } = useAuth()
  const keyboardHeight = useKeyboardHeight()
  const { answers, completedStepIds, editingSimulationId, returnTab, resultOpened } = state
  // Someone who came to correct one answer goes back to the list they were reading
  const resultsLabel = returnTab === "remplir" ? "Revenir à ma relecture" : "Voir mes résultats"

  const { currentStepId } = state
  const { earlierAnswers } = answers
  const pages = getPages(answers)
  // A question can disappear after another answer changes, for example in a saved draft
  const page = getPageOf(currentStepId, answers)
  const isFirstResult = currentStepId === FIRST_RESULT && mapWizardAnswers(answers).status === "ready"
  // Someone who saw the results already has no use for a first one
  const hasFirstResult = !resultOpened

  // Track if we've already processed the resume/reset logic
  const hasProcessedResume = useRef(false)
  const [isReady, setIsReady] = useState(false)
  const [loadError, setLoadError] = useState<string | null>(null)
  const [changedElsewhere, setChangedElsewhere] = useState(false)
  /** Someone who starts or opens another simulation decides first about the answers that are not saved */
  const [isAsking, setIsAsking] = useState(false)

  /** The card that a link asked for, with the question it is on */
  const [linked, setLinked] = useState<{ stepId: string; topicId: string } | null>(null)

  const showQuestions = useCallback(() => {
    // A refresh continues this draft instead of starting again
    window.history.replaceState(null, "", "/wizard")
    setIsReady(true)
  }, [])

  // Decide once what to open: a new simulation, a saved one, or the draft in this browser
  const open = useCallback(
    async (mayReplace: boolean) => {
      const stepId = searchParams.get("step") ?? undefined
      const simulationId = searchParams.get("simulationId")
      const isNew = !simulationId && searchParams.get("new") === "true"
      const returnTab = readFolderTab(searchParams.get("retour"))
      const topicId = searchParams.get("carte")
      if (stepId && topicId) setLinked({ stepId, topicId })

      if ((simulationId || isNew) && !mayReplace && wizardStore.wouldLoseDraft(simulationId)) {
        setIsAsking(true)
        return
      }
      setIsAsking(false)
      if (simulationId) {
        if (!wizardStore.resumeChanges(simulationId, stepId, returnTab)) {
          const res = await fetch(`/api/simulations/${simulationId}`)
          const data = await res.json().catch(() => null)
          if (!res.ok || !data?.simulation) {
            setLoadError(data?.error ?? "Cette simulation n'a pas pu être ouverte.")
            return
          }
          const { wizard_answers: saved, tax_year, updated_at } = data.simulation
          wizardStore.editSimulation(
            { id: simulationId, savedAt: updated_at, answers: { ...saved, taxYear: saved.taxYear ?? tax_year } },
            stepId,
            returnTab,
          )
        }
      } else if (isNew) {
        resetWizard()
        const taxYear = Number(searchParams.get("annee"))
        if (getAvailableTaxYears().includes(taxYear)) setAnswer("taxYear", taxYear)
      } else {
        wizardStore.hydrate()
        if (stepId) goToStep(stepId)
      }
      showQuestions()
    },
    [searchParams, resetWizard, setAnswer, goToStep, showQuestions],
  )

  const tryToOpen = useCallback(
    (mayReplace: boolean) =>
      open(mayReplace).catch(() => setLoadError("Erreur de connexion. Rechargez la page pour réessayer.")),
    [open],
  )

  useEffect(() => {
    // The draft of another account is erased once the session is known
    if (authLoading || hasProcessedResume.current) return
    hasProcessedResume.current = true
    void tryToOpen(false)
  }, [authLoading, tryToOpen])

  const resumeDraft = (url: string) => {
    if (url === "/results") {
      router.replace(url)
      return
    }
    setIsAsking(false)
    showQuestions()
  }

  // Coming back to this tab: warn before more is filled in when another tab saved this simulation
  useEffect(() => {
    if (!isReady || !authUser) return
    const check = () => {
      if (document.visibilityState !== "visible") return
      checkSaved()
        .then((saved) => setChangedElsewhere(saved?.changedElsewhere ?? false))
        .catch(() => {}) // Saving checks it again
    }
    window.addEventListener("focus", check)
    document.addEventListener("visibilitychange", check)
    return () => {
      window.removeEventListener("focus", check)
      document.removeEventListener("visibilitychange", check)
    }
  }, [isReady, authUser])

  // Track wizard start
  useEffect(() => {
    if (completedStepIds.length === 0) {
      track("wizard_started")
    }
  }, [completedStepIds.length])

  // Get isFullySupported for tracking
  const isFullySupported = useMemo(() => {
    return mapWizardAnswers(answers).status !== "unsupported"
  }, [answers])

  const declined = declineTheRest(page, answers)
  const isAnswered = page.stepIds.every((id) => isStepAnswered(id, { ...answers, ...declined }))
  /** A situation that Magifin does not calculate yet: the next questions would be for nothing */
  const uncovered = page.id === "activity" ? getUncoveredCases(answers) : []
  const isStopped = (uncovered?.length ?? 0) > 0
  /** What still has to be answered on this long page before "Suivant" works */
  const stillToAnswer =
    page.id !== "activity" || isStopped
      ? null
      : uncovered === null
        ? { id: CASES_ID, title: "Êtes-vous aussi dans un de ces cas\u00A0?" }
        : answers.status === "Independant" && answers.alsoSalary === null
          ? { id: SALARY_ID, title: "Avez-vous aussi reçu un salaire\u00A0?" }
          : null
  /** Easy to overlook, and it changes the amount: going on leads to this question first */
  const isOverlooked =
    page.stepIds.includes("childcare") && needsChildcareUnderThree(answers) && answers.childcareUnderThree === null
  /** Benefits next to a salary are easy to forget, so this page is never passed without an answer */
  const isOnIncomePage = page.id === "otherIncome"
  const asksOtherIncome = isOnIncomePage && getMainTopic(answers) === null
  /** A pension or a benefit as the main income, but without an amount */
  const isMainIncomeMissing = isOnIncomePage && !asksOtherIncome && !hasIncome(answers) && !answers.noIncome
  const needsSalary = page.id === "salary" && isSalaryMissing(answers)
  const [checkedPageId, setCheckedPageId] = useState<string | null>(null)
  /** The activities ticked on this page, also the ones without an amount yet */
  const [tickedKinds, setTickedKinds] = useState<string[]>([])
  const isActivity = page.id === "activity" && !isStopped
  const missingIncome = isActivity && !answers.noIncome ? getMissingActivityIncome(answers, tickedKinds) : []
  const needsStatus =
    isActivity && (needsDirectorStatus(firstPerson(answers)) || (isCouple(answers) && needsDirectorStatus(answers.partner)))
  const missingAmounts: PersonFieldId[] = [...(missingIncome ?? []), ...(needsStatus ? (["directorEmployee"] as const) : [])]
  const [isAsked, setIsAsked] = useState(false)
  /** Leads to the first thing on this page that still needs an answer, from top to bottom */
  const stopAtOverlooked = () => {
    const missing = missingAmounts[0]
    const section = missingIncome === null ? KINDS_ID : missing ? null : stillToAnswer?.id
    if (section || missing) {
      setIsAsked(true)
      const question = section
        ? document.getElementById(section)
        : document.querySelector<HTMLElement>(`[data-field="${missing}"]`)
      question?.scrollIntoView({ block: section ? "start" : "center", behavior: "smooth" })
      question?.querySelector<HTMLElement>("input, button[aria-pressed]")?.focus({ preventScroll: true })
      return true
    }
    if (needsSalary) {
      setCheckedPageId(page.id)
      const field = document.querySelector<HTMLElement>("#question-revenu input[inputmode]")
      field?.scrollIntoView({ block: "center", behavior: "smooth" })
      field?.focus({ preventScroll: true })
      return true
    }
    if (isMainIncomeMissing) {
      setCheckedPageId(page.id)
      const field = document.querySelector<HTMLElement>("#question-otherIncome section input, #question-otherIncome section [role=checkbox]")
      field?.scrollIntoView({ block: "center", behavior: "smooth" })
      field?.focus({ preventScroll: true })
      return true
    }
    // The page with other incomes marks what is still open: the first question, a choice or an amount
    const openQuestion = asksOtherIncome ? document.querySelector<HTMLElement>("[data-open-question]") : null
    if (openQuestion) {
      setCheckedPageId(page.id)
      openQuestion.scrollIntoView({ block: "center", behavior: "smooth" })
      openQuestion.querySelector<HTMLElement>("input, button")?.focus({ preventScroll: true })
      return true
    }
    if (!isOverlooked) return false
    setCheckedPageId(page.id)
    const question = document.getElementById(CHILDCARE_CHILD_ID)
    question?.scrollIntoView({ block: "center", behavior: "smooth" })
    question?.querySelector("button")?.focus({ preventScroll: true })
    return true
  }
  const beforeResult = countBeforeResult(answers, completedStepIds, currentStepId)
  const canViewResults = beforeResult === 0
  // What is on this page is checked by reading it: the amount follows while it is open
  const estimate = useEstimate(answers, isReady && (canViewResults || isStopped), page.stepIds.join())
  // After an import, or when someone came back to change one answer, the result is what they are waiting for
  // Before the result was seen once, the secondary questions come first: the result is only a way out
  const isWayOut = page.group === "secondary" && !resultOpened && returnTab !== "remplir"
  const isResultFirst = canViewResults && !isWayOut && (resultOpened || answers.importedSteps.length > 0)

  // The answers when this page opened, to know whether something was filled in
  const [opened, setOpened] = useState({ pageId: page.id, answers })
  if (opened.pageId !== page.id || (!isReady && opened.answers !== answers)) setOpened({ pageId: page.id, answers })

  const isBack =
    resultOpened || completedStepIds.includes(currentStepId) || answers.documentSteps.includes(currentStepId)
  useEffect(() => {
    if (!isReady) return
    const section = document.getElementById(`question-${currentStepId}`)
    // Not while a question is filled in for the first time: then every next amount would be called missing
    const field =
      isBack && window.matchMedia("(pointer: fine)").matches
        ? section?.querySelector<HTMLElement>("[data-missing]")
        : null
    if (field) {
      field.scrollIntoView({ block: "center" })
      field.focus({ preventScroll: true })
    } else if (section && page.stepIds.indexOf(currentStepId) > 0) {
      section.scrollIntoView({ block: "center" })
    } else {
      window.scrollTo(0, 0)
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps -- only when a question opens, not while it is filled in
  }, [isReady, currentStepId])

  // A secondary question can wait: the result page offers it again
  const canPass =
    !asksOtherIncome &&
    page.group === "secondary" &&
    (mapWizardAnswers(answers).status === "ready" || answers.importedSteps.length > 0 || earlierAnswers !== null)
  // Someone can open a secondary page first, from the check of a document: a result still needs the main questions
  const firstMissingMain = canViewResults
    ? undefined
    : pages
        .filter(({ id, group }) => group === "main" && id !== page.id)
        .flatMap(({ stepIds }) => stepIds)
        .find((id) => !isStepAnswered(id, answers))
  const nextStepId = getNextStepId(currentStepId, answers, hasFirstResult) ?? firstMissingMain ?? null
  const isUnchanged = opened.answers === answers
  // A page with an amount on it is never passed: what is not chosen there does not apply
  const isPassing =
    canPass &&
    isUnchanged &&
    getAnsweredSteps(page, answers).length === 0 &&
    !page.stepIds.some((id) => isFilledIn(id, answers))

  /** « Suivant » leads once to each thing that is still open. Who clicks again goes on without it. */
  const [asked, setAsked] = useState<string[]>([])
  const stillOpen =
    page.group === "secondary" && !isOnIncomePage && page.id !== "expenses" && !isPassing
      ? getOpenSteps(page.stepIds, answers)
      : []
  const askOnce = () => {
    const next = stillOpen.find(({ key }) => !asked.includes(key))
    if (!next) return false
    setAsked([...asked, next.key])
    const section = document.getElementById(`question-${next.stepId}`)
    section?.scrollIntoView({ block: "center", behavior: "smooth" })
    section?.querySelector<HTMLElement>("input, button[aria-pressed]")?.focus({ preventScroll: true })
    return true
  }

  const completePage = (changes: Partial<WizardAnswers> = {}) => {
    if (isFirstResult) return
    for (const [key, value] of Object.entries(changes)) setAnswer(key as keyof WizardAnswers, value as never)
    // An optional question where something was just filled in was not skipped, even if the page has others without an answer
    const filled = isUnchanged ? [] : page.stepIds.filter(isOptional)
    const checked = answers.earlierAnswers?.stepIds.filter((id) => page.stepIds.includes(id)) ?? []
    if (checked.length) wizardStore.changeAnswers((current) => markChecked(current, checked))
    setCompletedStepIds([
      ...new Set([...completedStepIds, ...getAnsweredSteps(page, { ...answers, ...changes }), ...filled, ...checked]),
    ])
  }

  const handleNext = () => {
    if (stopAtOverlooked() || askOnce()) return
    completePage(isPassing ? {} : declined)
    if (nextStepId) {
      goToStep(nextStepId)
    } else {
      // Wizard complete
      track("wizard_completed")
      router.push("/results")
    }
  }

  const previousStepId = getPreviousStepId(currentStepId, answers, hasFirstResult)
  const handleBack = () => {
    if (previousStepId) goToStep(previousStepId)
  }

  const handleOpen = (stepId: string) => {
    track("wizard_step_clicked", { stepId })
    goToStep(stepId)
  }

  const isSalaryAsked = needsSalary && checkedPageId === page.id
  /** The other income is asked on a later page, which stops as long as there is none */
  const handleNoSalary = () => {
    setCompletedStepIds([...new Set([...completedStepIds, ...page.stepIds])])
    goToStep(answers.alsoSelfEmployed && nextStepId ? nextStepId : "otherIncome")
  }

  const handleViewResults = () => {
    if (stopAtOverlooked()) return
    completePage(asksOtherIncome ? declined : {})
    track("wizard_view_results_clicked", { stepId: currentStepId, isFullySupported })
    router.push("/results")
  }

  const importedDocument = `déclaration${answers.importedYear ? ` ${answers.importedYear}` : ""}`
  const filledText = !answers.importedSteps.length
    ? null
    : page.id !== "place" && page.stepIds.every((id) => answers.importedSteps.includes(id))
      ? `Déjà rempli, avec votre ${importedDocument} ou vos réponses. Vous pouvez encore changer la réponse.`
      : `Votre ${importedDocument} est reprise.`
  /** Amounts that the document does not give, asked on another page */
  const stillMissing = filledText ? getIncompleteItems(answers).filter(({ stepId }) => !page.stepIds.includes(stepId)) : []
  const importUrl = editingSimulationId || completedStepIds.length > 0 ? buildImportUrl() : "/import?from=wizard"
  const importLink = !filledText && page.id !== "place" && <ImportCard href={importUrl} filledText={null} isShort />

  if (!isReady) {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center gap-4 bg-background px-6 text-center">
        {isAsking ? (
          <div className="w-full max-w-xl text-left">
            <BackLink href={authUser ? "/dashboard" : "/"}>
              {authUser ? "Retour à mon espace" : "Retour à l'accueil"}
            </BackLink>
            <StartedDraftChoice
              isOther={searchParams.has("simulationId")}
              onResume={resumeDraft}
              onReplace={() => void tryToOpen(true)}
            />
          </div>
        ) : loadError ? (
          <>
            <p className="text-sm text-destructive">{loadError}</p>
            <Button variant="outline" asChild>
              <Link href="/dashboard/simulations">Voir mes simulations</Link>
            </Button>
          </>
        ) : (
          <div className="h-8 w-8 animate-spin rounded-full border-4 border-primary border-t-transparent" />
        )}
      </div>
    )
  }

  const isLastPage = nextStepId === null
  // On the main questions, as soon as there is an amount to show
  const showResults =
    isLastPage || (canViewResults && (isResultFirst || page.group === "secondary" || estimate.answer !== null))
  const ofGroup = pages.filter(({ group }) => group === page.group)
  const heading = titleOf(page)

  const isStarted = completedStepIds.length > 0 && !editingSimulationId
  const later = (
    <Button variant="outline" size="sm" className="border-primary text-primary hover:bg-primary/10 hover:text-primary" asChild>
      <Link href={authUser ? "/dashboard" : "/"} aria-label="Continuer plus tard" title="Vos réponses sont gardées">
        <Clock className="h-4 w-4" aria-hidden />
        <span className="hidden sm:inline">Continuer plus tard</span>
        <span className="sm:hidden">Plus tard</span>
      </Link>
    </Button>
  )

  return (
    <div className="flex min-h-screen flex-col bg-background">
      <ShowInMenu simulationId={editingSimulationId} />
      {authUser ? (
        <div className="mx-auto flex w-full max-w-5xl items-center justify-between gap-3 px-4 pt-6 sm:px-6 lg:pt-8">
          <Link
            href={editingSimulationId ? buildFolderUrl(editingSimulationId, returnTab ?? undefined) : "/dashboard/simulations"}
            className="flex items-center gap-2 text-sm text-muted-foreground transition-colors hover:text-foreground"
          >
            <ArrowLeft className="h-4 w-4 shrink-0" />
            {editingSimulationId ? "Retour à ma déclaration" : "Toutes mes simulations"}
          </Link>
          <div className="flex items-center gap-3">
            {isStarted && later}
            {editingSimulationId && (
              <SaveSimulationDialog
                taxYear={answers.taxYear}
                editingSimulationId={editingSimulationId}
                onSaved={() => setChangedElsewhere(false)}
                trigger={
                  <Button variant="outline" size="sm" className="gap-2" aria-label="Enregistrer">
                    <Save className="h-4 w-4" />
                    <span className="hidden sm:inline">Enregistrer</span>
                  </Button>
                }
              />
            )}
            {/* On smaller screens the bar at the top of the page has it */}
            <div className="hidden lg:block">
              <AccountDropdown />
            </div>
          </div>
        </div>
      ) : (
        <header className="border-b border-border/50 px-4 py-4 sm:px-6">
          <div className="mx-auto flex max-w-5xl items-center justify-between gap-2">
            {isStarted && !resultOpened ? (
              later
            ) : (
              <Link
                href={resultOpened ? "/results" : "/"}
                className="flex items-center gap-2 text-sm text-muted-foreground transition-colors hover:text-foreground"
              >
                <ArrowLeft className="h-4 w-4" />
                <span className="sr-only sm:not-sr-only">{resultOpened ? "Retour à mon résultat" : "Retour"}</span>
              </Link>
            )}
            <Link
              href="/"
              className="font-[family-name:var(--font-heading)] text-lg font-bold tracking-tight text-foreground transition-colors hover:text-primary"
              title="Retour à l'accueil"
            >
              Magifin
            </Link>
            <div className={cn("flex items-center gap-2 sm:gap-3", authLoading && "invisible")}>
              <Button variant="ghost" size="sm" asChild>
                <Link href="/auth/login?redirect=/wizard">Se connecter</Link>
              </Button>
              <Button size="sm" asChild className="hidden sm:inline-flex">
                <Link href="/auth/sign-up?redirect=/wizard">Créer un compte</Link>
              </Button>
            </div>
          </div>
        </header>
      )}

      <div className="@container mx-auto flex w-full max-w-5xl flex-1 flex-col px-4 pt-6 sm:px-6">
        <WizardProgress
          pages={pages}
          currentPageId={isFirstResult ? undefined : page.id}
          completedStepIds={completedStepIds}
          isFree={canViewResults}
          onOpen={handleOpen}
        />

        {changedElsewhere && (
          <div className="mt-6">
            <SaveConflict onSolved={() => setChangedElsewhere(false)} />
          </div>
        )}

        {isFirstResult ? (
          <div className="pt-8">
            <FirstResult
              answers={answers}
              estimate={estimate}
              pages={pages
                .filter(({ group }) => group === "secondary")
                .map((item) => ({ ...item, isDone: item.stepIds.every((id) => completedStepIds.includes(id)) }))}
              onOpen={handleOpen}
              onBack={handleBack}
              onNext={handleNext}
              onViewResults={handleViewResults}
            />
          </div>
        ) : (
          <div className="flex flex-1 items-start gap-12 pt-7">
            <div className="flex min-w-0 flex-1 flex-col self-stretch">
              <div className="flex-1">
                {filledText && (
                  <div className="mb-6">
                    <ImportCard
                      href={importUrl}
                      filledText={filledText}
                      toComplete={
                        stillMissing.length > 0 && (
                          <p className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-1 text-amber-800">
                            <CircleAlert className="h-4 w-4 shrink-0 text-amber-600" aria-hidden />
                            Encore à compléter :
                            {stillMissing.map((item) => (
                              <button
                                key={item.id}
                                type="button"
                                onClick={() => handleOpen(item.stepId)}
                                className="cursor-pointer font-medium underline underline-offset-4"
                              >
                                {item.label}
                              </button>
                            ))}
                          </p>
                        )
                      }
                    />
                  </div>
                )}
                {earlierAnswers && (page.id === "place" || page.stepIds.some((id) => earlierAnswers.stepIds.includes(id))) && (
                  <EarlierAnswersNote incomeYear={earlierAnswers.incomeYear} taxYear={answers.taxYear!} isStart={page.id === "place"} />
                )}
                <p className="mb-1 text-sm text-muted-foreground">
                  <span className="font-semibold text-primary">
                    {`Question ${page.group === "main" ? "principale" : "secondaire"} ${ofGroup.findIndex(({ id }) => id === page.id) + 1} sur ${ofGroup.length}`}
                  </span>
                  {page.id === "place"
                    ? profile?.first_name && ` · Bonjour, ${profile.first_name}`
                    : answers.taxYear !== null &&
                      ` · Déclaration ${answers.taxYear}, revenus ${answers.taxYear - 1}`}
                </p>
                {heading && <PageTitle {...heading} />}
                {page.id === "place" && !filledText && (
                  <div className="mt-6">
                    <ImportCard href={importUrl} filledText={null} />
                  </div>
                )}
                {page.id === "otherIncome" || page.id === "expenses" ? (
                  <TopicPage
                    key={page.id}
                    pageId={page.id}
                    openTopic={linked?.stepId === currentStepId ? linked.topicId : undefined}
                    isChecked={checkedPageId === page.id}
                  />
                ) : (
                  page.stepIds.map((id) => {
                    const question = (
                      <MissingAmounts
                        key={id}
                        answers={answers}
                        isShown={resultOpened || completedStepIds.includes(id) || answers.documentSteps.includes(id)}
                        asked={isAsked && id === "activity" ? missingAmounts : isSalaryAsked && id === "revenu" ? ["salary"] : []}
                      >
                        <Question
                          stepId={id}
                          ticked={{ ids: tickedKinds, onChange: setTickedKinds, isAsked }}
                          onNoSalary={isSalaryAsked ? handleNoSalary : null}
                          onOpenLifeInsurance={() => {
                            setLinked({ stepId: "expenses", topicId: "longTermSavings" })
                            goToStep("expenses")
                          }}
                        />
                        {stillOpen.some(({ stepId, key }) => stepId === id && asked.includes(key)) && (
                          <StillToAnswer>
                            Il manque cette réponse pour calculer l&apos;avantage. Vous pouvez aussi continuer sans elle.
                          </StillToAnswer>
                        )}
                      </MissingAmounts>
                    )
                    return heading ? (
                      <section
                        key={id}
                        id={`question-${id}`}
                        className="mt-4 rounded-2xl border border-border bg-card p-5 shadow-sm first-of-type:mt-6 sm:p-6"
                      >
                        <QuestionSection>{question}</QuestionSection>
                      </section>
                    ) : (
                      <div key={id} id={`question-${id}`}>
                        {question}
                      </div>
                    )
                  })
                )}
                {importLink && <div className="mt-8 @4xl:hidden">{importLink}</div>}
              </div>

              {/* Always in view, also above the keyboard of a phone */}
              <div
                data-bottom-bar
                style={{ bottom: keyboardHeight }}
                className="sticky z-10 -mx-4 mt-10 border-t border-border/50 bg-background px-4 pt-3 pb-[max(1rem,env(safe-area-inset-bottom))] sm:-mx-6 sm:px-6 @4xl:mx-0 @4xl:px-0 @4xl:pt-4"
              >
                {/* Never a grey button without its reason */}
                {isStopped ? (
                  <p className="mb-3 text-center text-sm text-foreground sm:text-right">
                    Magifin ne calcule pas encore ce cas. Coché par erreur&nbsp;? Décochez-le pour continuer.
                  </p>
                ) : (
                  <div className="mb-3 @4xl:hidden">
                    <EstimateLine answers={answers} before={beforeResult} estimate={estimate} />
                  </div>
                )}
                {stillToAnswer && missingIncome?.length === 0 && (
                  <p className="mb-3 text-center text-sm text-foreground sm:text-right">
                    Pour continuer, répondez à{" "}
                    <button
                      type="button"
                      className="font-semibold underline underline-offset-4"
                      onClick={() => document.getElementById(stillToAnswer.id)?.scrollIntoView({ behavior: "smooth" })}
                    >
                      «&nbsp;{stillToAnswer.title}&nbsp;»
                    </button>
                  </p>
                )}
                <div className="flex items-center justify-between gap-2">
                  <Button variant="ghost" onClick={handleBack} disabled={!previousStepId} aria-label="Précédent">
                    <ArrowLeft className="h-4 w-4 sm:mr-2" />
                    <span className="hidden sm:inline">Précédent</span>
                  </Button>
                  <div className="flex items-center gap-2 sm:gap-3">
                    {isStopped && (
                      <Button asChild>
                        <a href={MYMINFIN_URL} target="_blank" rel="noopener noreferrer">
                          Ouvrir MyMinfin
                          <ExternalLink className="h-4 w-4" aria-hidden />
                        </a>
                      </Button>
                    )}
                    {!isLastPage && !isStopped && (
                      <Button
                        variant={isResultFirst ? "outline" : "default"}
                        onClick={handleNext}
                        disabled={!isAnswered && !canPass && !isActivity && !isOnIncomePage && !needsSalary}
                        className={cn(!isResultFirst && "order-last")}
                      >
                        {isPassing ? "Passer" : "Suivant"}
                      </Button>
                    )}
                    {showResults && !isStopped && (
                      <Button
                        variant={isResultFirst || isLastPage ? "default" : isWayOut ? "ghost" : "outline"}
                        onClick={isLastPage && isAnswered ? handleNext : handleViewResults}
                        disabled={!canViewResults && !isAnswered && !isActivity && !isOnIncomePage && !needsSalary}
                        className={cn(!isResultFirst && !isLastPage && !isWayOut && "border-primary text-primary hover:bg-primary/10 hover:text-primary")}
                      >
                        {isWayOut && !isLastPage ? "M'arrêter ici" : resultsLabel}
                        {(!isWayOut || isLastPage) && <ArrowRight className="hidden h-4 w-4 sm:block" aria-hidden />}
                      </Button>
                    )}
                  </div>
                </div>
              </div>
            </div>
            <aside className="sticky top-6 hidden w-72 shrink-0 space-y-3 @4xl:block">
              <EstimateCard answers={answers} before={isStopped ? 0 : beforeResult} estimate={estimate} />
              {importLink}
            </aside>
          </div>
        )}
      </div>
    </div>
  )
}

export default function WizardPage() {
  return (
    <Suspense fallback={
      <div className="flex min-h-screen items-center justify-center bg-background">
        <div className="h-8 w-8 animate-spin rounded-full border-4 border-primary border-t-transparent" />
      </div>
    }>
      <WizardContent />
    </Suspense>
  )
}
