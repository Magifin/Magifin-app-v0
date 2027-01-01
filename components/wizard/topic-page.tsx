"use client"

import { useState, type ReactNode } from "react"
import {
  Baby,
  Calculator,
  CircleAlert,
  CircleX,
  Coffee,
  Globe,
  HandHeart,
  LineChart,
  Percent,
  PiggyBank,
  Receipt,
  ShieldCheck,
  Sparkles,
  Star,
  Stethoscope,
  TrendingUp,
  Users,
  Wallet,
  type LucideIcon,
} from "lucide-react"
import { AddDocument, type AddDocumentProps } from "@/components/documents/add-document"
import { Gains } from "@/components/gains/gains"
import { AmountInput } from "@/components/wizard/amount-input"
import { ChildcareAmounts } from "@/components/wizard/childcare-amounts"
import { DividendAmount } from "@/components/wizard/dividend-amount"
import { InfoTip } from "@/components/wizard/info-tip"
import { MissingAmounts } from "@/components/wizard/missing-amounts"
import { NoIncome } from "@/components/wizard/no-income"
import { OptionalAmounts } from "@/components/wizard/optional-amounts"
import { PersonAmount, type PeopleProps } from "@/components/wizard/person-amounts"
import { PageTitle, StepHeading } from "@/components/wizard/step-heading"
import { StillToAnswer } from "@/components/wizard/still-to-answer"
import { TopicCard } from "@/components/wizard/topic-card"
import { useKeptAmounts } from "@/components/wizard/use-kept-amounts"
import { YesNoChoice } from "@/components/wizard/yes-no-choice"
import { WorkExpenses } from "@/components/work-expenses/work-expenses"
import { hasIncome } from "@/lib/fiscal/belgium/household/from-wizard"
import { formatAmount } from "@/lib/amount"
import { track } from "@/lib/track"
import { cn } from "@/lib/utils"
import { getAvailableSteps, hasActivity, hasSalaryStep, receivedDividends, useWizard } from "@/lib/wizard-store"
import { asksChildcareUnderThree, bothHaveSalary, countUnderThree, getMainTopic } from "@/lib/wizard/answers"
import {
  EXPENSE_FIELDS,
  OTHER_EXPENSE_FIELDS,
  PENSION_FIELD,
  SALARY_FIELDS,
  TOTAL_WITHHELD_FIELD,
  VOUCHERS_FIELD,
  otherIncomeGroups,
  DIVIDEND_FIELDS,
  type PersonField,
  type PersonFieldId,
} from "@/lib/wizard/person-fields"
import { donationLimits, donations as donationsInfo } from "@/lib/wizard/explanations"
import { gainsOf } from "@/lib/wizard/gains"
import { peopleOf } from "@/lib/wizard/people"
import { EXPENSE_TOPICS, INCOME_TOPICS, type Topic } from "@/lib/wizard/topics"
import { detailsOf, isExpenseField } from "@/lib/wizard/work-expenses"
import { useFiscalRules } from "@/lib/wizard/use-fiscal-rules"

const ICONS: Record<string, LucideIcon> = {
  pension: Coffee,
  allowances: Stethoscope,
  salaryExtras: Receipt,
  alimonyReceived: Users,
  foreign: Globe,
  gains: LineChart,
  investments: Percent,
  alimonyPaid: Users,
  longTermSavings: ShieldCheck,
  actualWorkExpenses: Calculator,
  rare: Star,
}

const [, WITHHELD_FIELD, CONTRIBUTION_FIELD] = SALARY_FIELDS

interface Card {
  id: string
  stepId: string
  icon: LucideIcon
  label: string
  description: string
  isOn: boolean
  onChange: (isOn: boolean) => void
  /** Chosen, but nothing is filled in yet */
  isEmpty?: boolean
  content: ReactNode
}

/** Where a link to a question arrives: one card for each question */
function cardAnchor(pageId: TopicPageProps["pageId"], stepId: string, id: string, openTopic?: string) {
  if (pageId !== "expenses") return undefined
  return stepId !== "expenses" || id === (openTopic ?? "donations") ? `question-${stepId}` : undefined
}

interface TopicPageProps {
  pageId: "otherIncome" | "expenses"
  /** The card that a link asked for */
  openTopic?: string
  /** Someone tried to go on: what still has to be answered turns orange */
  isChecked?: boolean
}

const SAVED_TEXT = "Vos montants sont enregistrés automatiquement. Pour retirer un choix, cliquez encore dessus."

/** Cards to choose from, instead of a question for each amount. What is not chosen does not apply. */
export function TopicPage({ pageId, openTopic, isChecked = false }: TopicPageProps) {
  const { state, setAnswer } = useWizard()
  const { answers, completedStepIds, editingSimulationId, resultOpened } = state
  const people = peopleOf(answers, setAnswer)
  const kept = useKeptAmounts()
  /** Typed before the card was closed, like the amounts of each person */
  const [closed, setClosed] = useState({ donations: 0, childcareCost: 0, childcareDays: 0, childcareUnderThree: answers.childcareUnderThree })
  const rules = useFiscalRules(answers.taxYear)
  const mainTopic = getMainTopic(answers)
  const isPensioner = mainTopic === "pension"
  // Chosen, but without an amount yet. The main pension or benefit is always asked.
  const [opened, setOpened] = useState<string[]>([
    ...(mainTopic && pageId === "otherIncome" ? [mainTopic] : []),
    ...(openTopic ? [openTopic] : []),
  ])
  /** "Oui" to other incomes, before one of them is chosen */
  const [saysYes, setSaysYes] = useState(false)
  const setOpen = (id: string, isOpen: boolean) =>
    setOpened((ids) => [...ids.filter((other) => other !== id), ...(isOpen ? [id] : [])])

  const addDocument = (stepId: AddDocumentProps["stepId"]) =>
    answers.taxYear !== null && (
      <AddDocument
        stepId={stepId}
        answers={answers}
        taxYear={answers.taxYear}
        simulationId={editingSimulationId ?? undefined}
      />
    )

  // With one income in the household, the tax withheld of the partner was not asked before
  const isPartnerNew = people.partner !== null && !bothHaveSalary(answers)
  const withheldPeople: PeopleProps = isPartnerNew
    ? {
        ...people,
        partner: { ...people.partner, taxWithheld: undefined },
        onPartnerChange: (_, taxWithheld) => {
          setAnswer("householdSituation", "CoupleDeuxRevenus")
          setAnswer("partner", { ...answers.partner, salary: undefined, socialContributionWithheld: undefined, taxWithheld })
        },
      }
    : people

  const toCard = (stepId: string, topic: Topic, all: PersonField[]): Card => {
    const fields = topic.fields.flatMap((id) => all.find((field) => field.id === id) ?? [])
    const isFilled = (id: PersonFieldId) => (people.you[id] ?? people.partner?.[id]) !== undefined
    // The card stays open while an amount is cleared to type another one
    const keepOpen =
      (change: PeopleProps["onYouChange"]): PeopleProps["onYouChange"] =>
      (id, value) => {
        setOpen(topic.id, true)
        change(id, value)
      }
    const props = {
      ...people,
      onYouChange: keepOpen(people.onYouChange),
      onPartnerChange: keepOpen(people.onPartnerChange),
    }
    const [first] = fields
    const expenseField = isExpenseField(first.id) ? first.id : null
    const isStarted = (["you", "partner"] as const).some((owner) =>
      expenseField
        ? detailsOf(answers, owner, expenseField).chosen.length > 0
        : topic.id === "gains" && gainsOf(answers, owner).chosen.length > 0,
    )
    const isOn = opened.includes(topic.id) || topic.fields.some(isFilled)
    // Next to a salary, the tax withheld on a benefit or a pension is easy to forget
    const asksWithheld =
      !mainTopic && ["allowances", "pension"].includes(topic.id) && topic.fields.some(isFilled)
    return {
      id: topic.id,
      stepId,
      icon: ICONS[topic.id],
      label: topic.label,
      description: isStarted && !topic.fields.some(isFilled) ? "Votre calcul est gardé" : topic.description,
      isOn,
      isEmpty: isOn && !isStarted && !topic.fields.some(isFilled),
      onChange: (isOn) => {
        setOpen(topic.id, isOn)
        if (isOn) kept.reopen(topic.fields)
        else kept.close(topic.fields)
      },
      content: (
        <>
          {topicContent()}
          {asksWithheld && (
            <div className="mt-6 space-y-5 border-t border-border pt-5">
              <PersonAmount field={TOTAL_WITHHELD_FIELD} {...withheldPeople} />
              {/* Otherwise asked on the page about the salary */}
              {topic.id === "allowances" && !hasSalaryStep(answers) && <PersonAmount field={CONTRIBUTION_FIELD} {...people} />}
            </div>
          )}
        </>
      ),
    }

    function topicContent() {
      return (
        expenseField ? (
          <WorkExpenses isNamed field={{ ...first, id: expenseField }} {...props} />
        ) : topic.id === "gains" ? (
          <Gains isCouple={people.partner !== null} />
        ) : fields.length === 1 ? (
          <PersonAmount field={{ ...first, label: "Montant de l'année" }} {...props} />
        ) : (
          <OptionalAmounts groups={[{ title: "", fields }]} kept={kept} {...props} />
        )
      )
    }
  }

  const dividends: Card = {
    id: "dividends",
    stepId: "otherIncome",
    icon: TrendingUp,
    label: "Dividendes d'actions",
    description: "Une première partie n'est pas imposée",
    isOn: receivedDividends(answers) === "Oui",
    onChange: (isOn) => {
      setAnswer("hasDividends", isOn ? "Oui" : "Non")
      const ids = DIVIDEND_FIELDS.map(({ id }) => id)
      if (isOn) kept.reopen(ids)
      else kept.close(ids)
    },
    content: <DividendAmount {...people} />,
  }

  const childcare: Card = {
    id: "childcare",
    stepId: "childcare",
    icon: Baby,
    label: "Garde d'enfants",
    description: "Crèche, école, stages, plaines",
    isOn: answers.childcare === "Oui",
    onChange: (isOn) => {
      setAnswer("childcare", isOn ? "Oui" : "Non")
      if (isOn) {
        setAnswer("childcareCost", answers.childcareCost || closed.childcareCost)
        setAnswer("childcareDays", answers.childcareDays || closed.childcareDays)
        setAnswer("childcareUnderThree", answers.childcareUnderThree ?? closed.childcareUnderThree)
        return
      }
      const { childcareCost, childcareDays, childcareUnderThree } = answers
      setClosed({ ...closed, childcareCost, childcareDays, childcareUnderThree })
      setAnswer("childcareCost", 0)
      setAnswer("childcareDays", 0)
      setAnswer("childcareUnderThree", null)
    },
    content: (
      <ChildcareAmounts
        cost={answers.childcareCost}
        days={answers.childcareDays}
        rules={rules}
        onCostChange={(value) => setAnswer("childcareCost", value)}
        onDaysChange={(value) => setAnswer("childcareDays", value)}
        underThree={asksChildcareUnderThree(answers) ? countUnderThree(answers) : 0}
        inChildcare={answers.childcareUnderThree}
        onInChildcareChange={(value) => setAnswer("childcareUnderThree", value)}
      />
    ),
  }

  const pensionSaving: Card = {
    id: "pensionSaving",
    stepId: "pension",
    icon: PiggyBank,
    label: "Épargne pension",
    description: "Banque ou assurance",
    isOn: answers.pensionSaving === "Oui",
    onChange: (isOn) => {
      setAnswer("pensionSaving", isOn ? "Oui" : "Non")
      if (!isOn) track("wizard_pension_no_clicked")
    },
    content: (
      <>
        {rules && (
          <p className="text-sm text-muted-foreground">
            {`Elle réduit votre impôt, par personne : ${rules.pension_low_rate * 100} % jusqu'à ${formatAmount(rules.pension_low_max)} €, ou ${rules.pension_high_rate * 100} % jusqu'à ${formatAmount(rules.pension_high_max)} €.`}
          </p>
        )}
        {addDocument("pension")}
        <div className="mt-5">
          <PersonAmount field={PENSION_FIELD} {...people} />
        </div>
        {rules && (
          <p className="mt-3 text-xs text-muted-foreground">
            {`Au-delà de ${formatAmount(rules.pension_low_max)} €, le taux de ${rules.pension_high_rate * 100} % s'applique à tout le montant.`}
          </p>
        )}
      </>
    ),
  }

  const vouchers: Card = {
    id: "vouchers",
    stepId: "services",
    icon: Sparkles,
    label: "Titres-services",
    description: "Ménage, repassage",
    isOn: answers.serviceVouchers === "Oui",
    onChange: (isOn) => setAnswer("serviceVouchers", isOn ? "Oui" : "Non"),
    content: (
      <>
        {rules && (
          <p className="mb-5 text-sm text-muted-foreground">
            {`En Wallonie, chaque titre réduit votre impôt de ${formatAmount(rules.vouchers_per_unit)} €, pour maximum ${rules.vouchers_max} titres par personne.`}
          </p>
        )}
        <PersonAmount field={VOUCHERS_FIELD} {...people} />
      </>
    ),
  }

  const donations: Card = {
    id: "donations",
    stepId: "expenses",
    icon: HandHeart,
    label: "Dons",
    description: "À une association agréée",
    isOn: opened.includes("donations") || answers.donations > 0,
    onChange: (isOn) => {
      setOpen("donations", isOn)
      if (!isOn) setClosed({ ...closed, donations: answers.donations })
      setAnswer("donations", isOn ? closed.donations : 0)
    },
    content: (
      <>
        <div className="flex items-center gap-1">
          <p className="text-sm font-semibold text-foreground">Total de vos dons dans l&apos;année</p>
          {rules && <InfoTip {...donationsInfo(rules)} />}
        </div>
        <p className="mb-2 mt-0.5 text-xs text-muted-foreground">{rules && donationLimits(rules)}</p>
        <AmountInput
          value={answers.donations || null}
          onChange={(value) => {
            setOpen("donations", true)
            setAnswer("donations", value ?? 0)
          }}
          aria-label="Dons à des associations agréées"
        />
      </>
    ),
  }

  const steps = getAvailableSteps(answers).map(({ id }) => id)
  // Someone who is only self-employed has this on the page about the activity
  const isEmployee = hasSalaryStep(answers) || !hasActivity(answers) || people.you.actualWorkExpenses !== undefined
  const expenseTopics = EXPENSE_TOPICS.filter(({ id }) => id !== "actualWorkExpenses" || isEmployee)
  const incomeFields = otherIncomeGroups(answers.taxYear).flatMap(({ fields }) => fields)
  // The tax on sold investments does not exist in the older years
  const income = INCOME_TOPICS.filter(({ fields }) => incomeFields.some(({ id }) => fields.includes(id))).map((topic) =>
    toCard("otherIncome", topic, incomeFields),
  )
  const beforeDividends = income.findIndex(({ id }) => id === "alimonyReceived") + 1
  const cards =
    pageId === "otherIncome"
      ? [
          // First what many people receive, then everything about investments, with the dividends in front
          ...[...income.slice(0, beforeDividends), dividends, ...income.slice(beforeDividends)].sort(
            (a, b) => Number(b.id === mainTopic) - Number(a.id === mainTopic),
          ),
        ]
      : [
          ...(steps.includes("childcare") ? [childcare] : []),
          pensionSaving,
          vouchers,
          donations,
          ...expenseTopics.map((topic) => toCard("expenses", topic, [...EXPENSE_FIELDS, ...OTHER_EXPENSE_FIELDS])),
        ]

  const questions =
    pageId === "otherIncome"
      ? (["hasDividends"] as const)
      : ([...(steps.includes("childcare") ? (["childcare"] as const) : []), "serviceVouchers", "pensionSaving"] as const)
  const isNothing = questions.every((key) => answers[key] === "Non")
  // Everyone without a pension or a benefit as the main income first says whether there is anything else
  const asksFirst = pageId === "otherIncome" && !mainTopic
  const hasChosen = cards.some(({ isOn }) => isOn)
  const hasOther = hasChosen || saysYes ? "Oui" : answers.hasDividends === "Non" ? "Non" : null
  const changeOther = (value: "Oui" | "Non") => {
    setSaysYes(value === "Oui")
    if (value === "Oui") {
      if (!hasChosen) setAnswer("hasDividends", null)
      return
    }
    setOpened([])
    // A card that was closed before keeps its own amounts
    const isOpen = (id: string) => cards.some((card) => card.id === id && card.isOn)
    kept.close([
      ...INCOME_TOPICS.filter(({ id }) => isOpen(id)).flatMap(({ fields }) => fields),
      ...(isOpen("dividends") ? DIVIDEND_FIELDS.map(({ id }) => id) : []),
    ])
    setAnswer("hasDividends", "Non")
  }
  const isNothingChosen = asksFirst && hasOther === "Oui" && !hasChosen
  const isIncomeMissing =
    pageId === "otherIncome" &&
    !hasIncome(answers) &&
    (asksFirst ? hasOther === "Non" : isChecked || answers.noIncome)
  const year = answers.taxYear ? ` en ${answers.taxYear - 1}` : ""

  return (
    <div id={pageId === "otherIncome" ? "question-otherIncome" : undefined}>
      {pageId === "expenses" ? (
        <PageTitle
          title={`Qu'avez-vous payé${year}\u00A0?`}
          text="Ces dépenses peuvent baisser votre impôt. Choisissez tout ce qui vous concerne."
        />
      ) : (
        <StepHeading
          hintTitle="Où trouver ces montants&nbsp;?"
          hint={
            isPensioner
              ? "Le montant de votre pension est sur la fiche 281.11 de votre caisse de pension."
              : mainTopic
                ? "Le montant est sur la fiche 281.13 pour le chômage, ou 281.12 pour la mutuelle."
                : "Ces montants se trouvent sur vos fiches fiscales. Pour beaucoup de salariés, il n'y a rien à choisir ici."
          }
          title={isPensioner ? "Votre pension et vos autres revenus" : mainTopic ? "Vos allocations et vos autres revenus" : `Avez-vous eu d'autres revenus${year}\u00A0?`}
          text={
            isPensioner
              ? "Indiquez le montant imposable de votre pension. L'impôt déjà retenu vient à la page suivante."
              : mainTopic
                ? "Cochez ce que vous avez reçu et indiquez le montant imposable. L'impôt déjà retenu vient à la page suivante."
                : people.partner
                  ? "Pour vous et votre partenaire."
                  : undefined
          }
          document={asksFirst ? undefined : addDocument("otherIncome")}
        />
      )}
      {asksFirst && (
        <div data-open-question={hasOther === null || undefined}>
          <YesNoChoice
            value={hasOther}
            onChange={changeOther}
            icon={Wallet}
            yes={`Chômage, mutuelle, pension, primes, trajets, dividendes${cards.some(({ id }) => id === "gains") ? ", plus-values" : ""}…`}
            no="Rien d'autre à ajouter"
          />
          {isChecked && hasOther === null && <StillToAnswer>Répondez par «&nbsp;Oui&nbsp;» ou «&nbsp;Non&nbsp;» pour continuer.</StillToAnswer>}
        </div>
      )}
      {asksFirst && hasOther === "Oui" && (
        <div className="mt-8 border-t border-border pt-6" data-open-question={isNothingChosen || undefined}>
          <h2 className="font-[family-name:var(--font-heading)] text-lg font-bold text-foreground">Qu&apos;avez-vous reçu&nbsp;?</h2>
          <p className="mt-1 text-sm text-muted-foreground">Choisissez tout ce qui vous concerne.</p>
          {addDocument("otherIncome")}
          {isChecked && isNothingChosen && (
            <StillToAnswer>Choisissez ce que vous avez reçu, ou répondez «&nbsp;Non&nbsp;» ci-dessus.</StillToAnswer>
          )}
        </div>
      )}
      <div className={cn("mt-6 grid grid-flow-dense gap-3 sm:grid-cols-2", asksFirst && hasOther !== "Oui" && "hidden")}>
        {/* One line above the cards. It never throws away amounts: each card does that for itself. */}
        {!asksFirst &&
          (hasChosen ? (
            <p className="flex min-h-21 items-center text-sm text-muted-foreground sm:col-span-2">{SAVED_TEXT}</p>
          ) : (
            <TopicCard
              icon={CircleX}
              label="Rien de tout cela"
              description="Passer à la suite"
              isWide
              isOn={isNothing}
              onToggle={() => questions.forEach((key) => setAnswer(key, isNothing ? null : "Non"))}
            />
          ))}
        {cards.map(({ id, stepId, content, onChange, isEmpty, ...card }) => (
          <TopicCard
            key={id}
            {...card}
            isEmpty={asksFirst && isEmpty}
            id={cardAnchor(pageId, stepId, id, openTopic)}
            onToggle={() => {
              if (asksFirst) setSaysYes(true)
              onChange(!card.isOn)
            }}
          >
            <MissingAmounts answers={answers} isShown={isChecked || resultOpened || completedStepIds.includes(stepId)}>
              {content}
              {(asksFirst || id === mainTopic) && isChecked && isEmpty && !answers.noIncome && (
                <StillToAnswer>Indiquez un montant, ou cliquez sur la carte pour la fermer.</StillToAnswer>
              )}
            </MissingAmounts>
          </TopicCard>
        ))}
      </div>
      {asksFirst && hasChosen && <p className="mt-4 text-xs text-muted-foreground">{SAVED_TEXT}</p>}
      {kept.mustCheckWithheld && (
        <div role="status" className="mt-6 rounded-xl border border-border bg-card p-5">
          <p className="mb-4 flex items-start gap-2 text-sm font-semibold text-foreground">
            <CircleAlert className="h-5 w-5 shrink-0 text-amber-600" aria-hidden />
            Vous avez retiré un revenu. Indiquez ici seulement l&apos;impôt retenu sur votre salaire.
          </p>
          <PersonAmount field={WITHHELD_FIELD} {...withheldPeople} />
        </div>
      )}
      {isIncomeMissing && (
        <div className="mt-8 space-y-3" data-open-question={!answers.noIncome || undefined}>
          <p className="text-sm text-foreground">
            Vous n&apos;avez pas encore indiqué de revenu.{" "}
            {asksFirst
              ? "Répondez «\u00A0Oui\u00A0» ci-dessus, ajoutez un montant à une page précédente,"
              : "Ajoutez un montant ci-dessus,"}{" "}
            ou cochez cette case pour continuer&nbsp;:
          </p>
          <NoIncome
            value={answers.noIncome}
            onChange={(value) => setAnswer("noIncome", value)}
            incomeYear={answers.taxYear && answers.taxYear - 1}
          />
        </div>
      )}
    </div>
  )
}
