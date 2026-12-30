"use client"

import { useState, type ReactNode } from "react"
import {
  Baby,
  Calculator,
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
import { TopicCard } from "@/components/wizard/topic-card"
import { WorkExpenses } from "@/components/work-expenses/work-expenses"
import { hasIncome } from "@/lib/fiscal/belgium/household/from-wizard"
import { formatAmount } from "@/lib/amount"
import { track } from "@/lib/track"
import { getAvailableSteps, hasActivity, hasSalaryStep, receivedDividends, useWizard } from "@/lib/wizard-store"
import { asksChildcareUnderThree, countUnderThree, getMainTopic } from "@/lib/wizard/answers"
import {
  EXPENSE_FIELDS,
  OTHER_EXPENSE_FIELDS,
  PENSION_FIELD,
  VOUCHERS_FIELD,
  otherIncomeGroups,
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

interface Card {
  id: string
  stepId: string
  icon: LucideIcon
  label: string
  description: string
  isOn: boolean
  onChange: (isOn: boolean) => void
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

/** Cards to choose from, instead of a question for each amount. What is not chosen does not apply. */
export function TopicPage({ pageId, openTopic, isChecked = false }: TopicPageProps) {
  const { state, setAnswer } = useWizard()
  const { answers, completedStepIds, editingSimulationId, resultOpened } = state
  const { onClear, ...people } = peopleOf(answers, setAnswer)
  const rules = useFiscalRules(answers.taxYear)
  const mainTopic = getMainTopic(answers)
  const isPensioner = mainTopic === "pension"
  // Chosen, but without an amount yet. The main pension or benefit is always asked.
  const [opened, setOpened] = useState<string[]>([
    ...(mainTopic && pageId === "otherIncome" ? [mainTopic] : []),
    ...(openTopic ? [openTopic] : []),
  ])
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
    return {
      id: topic.id,
      stepId,
      icon: ICONS[topic.id],
      label: topic.label,
      description: isStarted && !topic.fields.some(isFilled) ? "Votre calcul est gardé" : topic.description,
      isOn: opened.includes(topic.id) || topic.fields.some(isFilled),
      onChange: (isOn) => {
        setOpen(topic.id, isOn)
        if (!isOn) onClear(topic.fields)
      },
      content:
        expenseField ? (
          <WorkExpenses isNamed field={{ ...first, id: expenseField }} {...props} />
        ) : topic.id === "gains" ? (
          <Gains isCouple={people.partner !== null} />
        ) : fields.length === 1 ? (
          <PersonAmount field={{ ...first, label: "Montant de l'année" }} {...props} />
        ) : (
          <OptionalAmounts groups={[{ title: "", fields }]} {...props} />
        ),
    }
  }

  const dividends: Card = {
    id: "dividends",
    stepId: "otherIncome",
    icon: TrendingUp,
    label: "Dividendes d'actions",
    description: "Une partie de l'impôt retenu peut vous être rendue",
    isOn: receivedDividends(answers) === "Oui",
    onChange: (isOn) => {
      setAnswer("hasDividends", isOn ? "Oui" : "Non")
      if (!isOn) onClear(["dividendTaxWithheld"])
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
      if (isOn) return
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
      if (!isOn) setAnswer("donations", 0)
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
  const cards =
    pageId === "otherIncome"
      ? [...income.filter(({ id }) => id === mainTopic), dividends, ...income.filter(({ id }) => id !== mainTopic)]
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
                : "Choisissez tout ce qui vous concerne."
          }
          document={addDocument("otherIncome")}
        />
      )}
      <div className="mt-6 grid grid-flow-dense gap-3 sm:grid-cols-2">
        {cards.map(({ id, stepId, content, onChange, ...card }) => (
          <TopicCard
            key={id}
            {...card}
            id={cardAnchor(pageId, stepId, id, openTopic)}
            onToggle={() => onChange(!card.isOn)}
          >
            <MissingAmounts answers={answers} isShown={isChecked || resultOpened || completedStepIds.includes(stepId)}>
              {content}
            </MissingAmounts>
          </TopicCard>
        ))}
        {/* It never throws away amounts: each card does that for itself */}
        {!cards.some(({ isOn }) => isOn) && (
          <TopicCard
            icon={CircleX}
            label="Rien de tout cela"
            description="Passer à la suite"
            isOn={isNothing}
            onToggle={() => questions.forEach((key) => setAnswer(key, isNothing ? null : "Non"))}
          />
        )}
      </div>
      {pageId === "otherIncome" && !mainTopic && !hasIncome(answers) && (
        <div className="mt-8 space-y-3">
          <p className="text-sm text-foreground">
            Vous n&apos;avez pas encore indiqué de revenu. Ajoutez un montant ci-dessus ou à une page précédente, ou
            cochez cette case pour continuer :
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
