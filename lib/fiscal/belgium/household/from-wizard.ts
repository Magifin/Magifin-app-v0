import { bothHaveSalary, getAvailableSteps, getMainTopic, getUncoveredCases, childrenUnderThreeInChildcare, hasActivity, hasChildren, hasLegalPartner, hasSalaryStep, isCouple, isDeclaredLoan, isOtherHomeLoan, type IncomeBracket, type WizardAnswers } from "@/lib/wizard/answers"
import { ACTIVITY_FIELDS, PUBLIC_SERVANT_FIELD, SALARY_FIELDS, type PersonDetails, type PersonFieldId } from "@/lib/wizard/person-fields"
import { firstPerson, hasBenefits } from "@/lib/wizard/people"
import type { HouseholdInput, PersonInput } from "./types"

export interface TaxRequest {
  municipality: string
  input: Omit<HouseholdInput, "municipalRate">
}

export type WizardMapping =
  | { status: "ready"; request: TaxRequest; approximate: boolean }
  /** An answer is missing: `stepId` is the question to go back to */
  | { status: "incomplete"; message: string; stepId: string }
  /** The engine has no rules for this situation yet */
  | { status: "unsupported"; message: string }

/** Middle of each range of gross pay */
const BRACKET_MIDDLE: Record<NonNullable<IncomeBracket>, number> = {
  "0-20000": 10_000,
  "20000-35000": 27_500,
  "35000-50000": 42_500,
  "50000-80000": 65_000,
  "80000+": 95_000,
}
/** Social security contributions of an employee: gross pay is not taxable pay */
const EMPLOYEE_CONTRIBUTION = 0.1307

// Without interest and dividends: someone who only fills those in may have forgotten their salary
const INCOME_FIELDS: PersonFieldId[] = [
  "salary",
  "holidayPay",
  "arrears",
  "severancePay",
  "casualWork",
  "flexiJob",
  "youngAthletePay",
  "sportPay",
  "foreignSalaryNeighbour",
  "foreignSalaryOther",
  "unemployment",
  "sickness",
  "otherReplacement",
  "pension",
  "alimonyReceived",
  "foreignIncome",
  "businessProfit",
  "professionIncome",
  "directorPay",
  "businessExpenses",
  "professionExpenses",
]

/** True when the salary comes from the range the person chose, not from an exact amount */
const usesBracket = (answers: WizardAnswers) =>
  answers.status !== "Independant" && !(answers.annualGrossIncome > 0) && answers.incomeBracket !== null

/** The amounts of each person on the declaration, without those of a page that is no longer asked */
function detailsOf(answers: WizardAnswers): PersonDetails[] {
  const hidden = [
    ...(hasActivity(answers) ? [] : ACTIVITY_FIELDS),
    ...(hasSalaryStep(answers) ? [] : [...SALARY_FIELDS, PUBLIC_SERVANT_FIELD]),
  ].map(({ id }) => id)
  const people = allDetailsOf(answers)
  // Without the page about the salary, the tax withheld on a benefit or a pension is asked next to it
  const asked: PersonFieldId[] = people.some(hasBenefits) ? ["taxWithheld", "socialContributionWithheld"] : []
  const none = Object.fromEntries(hidden.filter((id) => !asked.includes(id)).map((id) => [id, undefined]))
  return people.map((d) => ({ ...d, ...none }))
}

function allDetailsOf(answers: WizardAnswers): PersonDetails[] {
  const you = firstPerson(answers)
  if (usesBracket(answers)) you.salary = BRACKET_MIDDLE[answers.incomeBracket!] * (1 - EMPLOYEE_CONTRIBUTION)
  if (!isCouple(answers)) return [you]
  const partner: PersonDetails = bothHaveSalary(answers)
    ? answers.partner
    : { ...answers.partner, salary: 0, taxWithheld: 0, socialContributionWithheld: 0 }
  return [you, partner]
}

/** Whether anyone on the declaration has an income */
export function hasIncome(answers: WizardAnswers): boolean {
  return detailsOf(answers).some((d) => INCOME_FIELDS.some((id) => (d[id] ?? 0) > 0))
}

function person(details: PersonDetails): PersonInput {
  const {
    commutingPublicTransport,
    commutingOther,
    previousAverageRate,
    businessCadastralIncome,
    businessRent,
    foreignIncome,
    foreignSalaryNeighbour,
    foreignSalaryOther,
    investmentIncome,
    secondaryActivity,
    starter,
    publicServant,
    directorEmployee,
    directorContributionWithheld,
    businessProfit,
    businessPurchases = 0,
    businessExpenses,
    salary = 0,
    ...same
  } = details
  return {
    ...same,
    // The tax form asks the sales minus the purchases. More purchases than sales is a loss.
    businessProfit: businessProfit && Math.max(0, businessProfit - businessPurchases),
    businessExpenses:
      businessPurchases > (businessProfit ?? 0)
        ? (businessExpenses ?? 0) + businessPurchases - (businessProfit ?? 0)
        : businessExpenses,
    salary,
    commuting: { publicTransport: commutingPublicTransport, other: commutingOther },
    previousAverageRate:
      previousAverageRate === undefined ? undefined : Math.min(previousAverageRate, 100) / 100,
    businessRent: businessRent
      ? { rent: businessRent, cadastralIncome: businessCadastralIncome ?? 0 }
      : undefined,
    foreignSalary: { neighbour: foreignSalaryNeighbour, other: foreignSalaryOther },
    secondaryActivity: Boolean(secondaryActivity),
    starter: Boolean(starter),
    publicServant: Boolean(publicServant),
    directorEmployee: Boolean(directorEmployee),
    directorContributionWithheld: directorEmployee ? directorContributionWithheld : undefined,
    unsupportedIncome: { foreignIncome, investmentIncome },
  }
}

/** Yearly premium of the insurance that repays the loan, for all borrowers together */
export function loanPremium(answers: WizardAnswers): number {
  return answers.mortgageInsuranceYesNo === "Oui" &&
    answers.mortgageInsuranceCategory === "solde_restant_du" &&
    // Ticked unless the person says otherwise
    answers.mortgageInsuranceLinkedToLoan !== false
    ? (answers.mortgageInsuranceAnnualPremium ?? 0)
    : 0
}

/** Adds the home loan to the people who borrowed. The payments are shared equally. */
function addHomeLoan(answers: WizardAnswers, people: PersonInput[]): void {
  if (answers.housingStatus !== "ProprietaireAvecPret" || answers.hasMortgagePayments !== "Oui") return
  const premium = loanPremium(answers)
  const total = (answers.mortgageInterest ?? 0) + (answers.mortgageCapital ?? 0) + premium
  const year = answers.mortgageYear ?? 0
  if (total <= 0) return

  const borrowers =
    people.length === 1 || answers.mortgageBorrowers === "you"
      ? [people[0]]
      : answers.mortgageBorrowers === "partner"
        ? [people[1]]
        : people
  const share = borrowers.length
  const paid = total / share
  const ownHome = answers.propertyUse === "HabitationPropreUnique"
  const originalAmount = answers.mortgageAmount ?? 0
  const incomeYear = answers.taxYear! - 1
  const firstTenYears = incomeYear - year < 10
  const isLimited = isDeclaredLoan(answers)

  for (const borrower of borrowers) {
    if (!ownHome) borrower.otherLoanInterest = (answers.mortgageInterest ?? 0) / share
    if (!year && (ownHome || !isLimited)) {
      // Without the year, only this interest is sure
    } else if (!ownHome && isLimited) {
      borrower.otherLoanCapital = (answers.mortgageCapital ?? 0) / share
      // The return has the insurance of this loan together with the long-term savings
      if (!borrower.longTermSavings) borrower.longTermSavings = premium / share
    } else if (!ownHome && year > 2023) {
      // No tax advantage is left for a recent loan for another home
    } else if (year < (ownHome ? 1989 : 1993) || ((!ownHome || year < 2005) && originalAmount <= 0 && !isLimited)) {
      borrower.unsupportedIncome = { ...borrower.unsupportedIncome, oldHousingLoan: paid }
    } else if (!ownHome) {
      borrower.otherHomeLoan = {
        year,
        capital: (answers.mortgageCapital ?? 0) / share,
        insurance: premium / share,
        originalAmount,
      }
    } else if (year < 2005) {
      borrower.oldHomeLoan = {
        year,
        interest: (answers.mortgageInterest ?? 0) / share,
        capital: (answers.mortgageCapital ?? 0) / share,
        insurance: premium / share,
        originalAmount,
        isLimited,
        children: answers.mortgageChildren,
        cadastralIncome: (answers.ownCadastralIncome ?? 0) / share,
      }
    } else if (year <= 2015) {
      borrower.housingBonus = { paid, loanYear: year, firstTenYears }
    } else if (year <= 2024) {
      borrower.housingCheque = { paid, firstTenYears }
    }
    // From 2025, Wallonia gives no tax advantage for a new home loan
  }
}

/** Everyone on the declaration for the tax engine, without the home loan */
export function toPeople(answers: WizardAnswers): PersonInput[] {
  const vouchers = answers.serviceVouchers === "Oui"
  const pensionSavings = answers.pensionSaving === "Oui"
  const property = answers.hasOtherProperty === "Oui"
  // Amounts can stay in the answers after the person goes back and answers "Non"
  const onlyWhatApplies = (details: PersonDetails): PersonDetails => ({
    ...details,
    serviceVouchers: vouchers ? details.serviceVouchers : undefined,
    pensionSavings: pensionSavings ? details.pensionSavings : undefined,
    otherCadastralIncome: property ? details.otherCadastralIncome : undefined,
    businessCadastralIncome: property ? details.businessCadastralIncome : undefined,
    businessRent: property ? details.businessRent : undefined,
    // The question about the loan has these amounts when it is about that property
    otherLoanCapital: property && !isOtherHomeLoan(answers) ? details.otherLoanCapital : undefined,
    otherLoanInterest: property && !isOtherHomeLoan(answers) ? details.otherLoanInterest : undefined,
  })
  const people = detailsOf(answers).map((d) => person(onlyWhatApplies(d)))
  // The helping partner receives what the other one pays
  if (people.length === 2) {
    people[0].helperPay = people[1].helperPaid
    people[1].helperPay = people[0].helperPaid
    // Cadres XX and XXII: the start and the status of the activity also count for the one who helps
    const [first, second] = people.map(({ starter, secondaryActivity }) => ({ starter, secondaryActivity }))
    if (people[0].helperPay) Object.assign(people[0], second)
    if (people[1].helperPay) Object.assign(people[1], first)
  } else {
    people[0].helperPaid = undefined
  }
  return people
}

function underThreeWithSupplement(answers: WizardAnswers): { own: number; shared: number } {
  const own = Math.min(answers.childrenUnderThree, answers.children)
  const shared = Math.min(answers.sharedChildrenUnderThree, answers.sharedChildren)
  const inChildcare = childrenUnderThreeInChildcare(answers)
  const keptOwn = Math.max(0, own - inChildcare)
  return { own: keptOwn, shared: Math.max(0, shared - (inChildcare - (own - keptOwn))) }
}

/** The household for the tax engine, from the answers of the wizard */
export function mapWizardAnswers(answers: WizardAnswers): WizardMapping {
  const incomplete = (stepId: string, message: string): WizardMapping => ({
    status: "incomplete",
    stepId,
    message,
  })
  if (!answers.taxYear) return incomplete("taxYear", "Choisissez l'année de la déclaration.")
  if (!answers.region) return incomplete("region", "Indiquez votre région.")
  if (answers.region !== "Wallonie") {
    return {
      status: "unsupported",
      message: "Le calcul n'est pas encore disponible pour votre région. Magifin commence par la Wallonie.",
    }
  }
  if (!answers.municipality) {
    return incomplete("municipality", "Indiquez votre commune : chaque commune a son propre taux.")
  }
  if (!answers.status) return incomplete("status", "Indiquez votre statut professionnel.")
  if (answers.status === "Etudiant") {
    return {
      status: "unsupported",
      message: "Le calcul n'est pas encore disponible pour les étudiants.",
    }
  }
  if (!answers.householdSituation) return incomplete("situation", "Indiquez votre situation familiale.")

  const uncovered = getUncoveredCases(answers)
  if (uncovered?.length) {
    return {
      status: "unsupported",
      message: `${uncovered.map(({ label }) => label).join(". ")}. Magifin n'affiche aucun montant, car il pourrait être faux.`,
    }
  }

  const { earlierAnswers } = answers
  const unchecked = getAvailableSteps(answers).find(({ id }) => earlierAnswers?.stepIds.includes(id))
  if (earlierAnswers && unchecked) {
    return incomplete(unchecked.id, `Vérifiez d'abord vos réponses reprises de ${earlierAnswers.incomeYear}.`)
  }

  if (!uncovered) {
    return incomplete("activity", "Indiquez si vous êtes dans un cas que Magifin ne calcule pas encore.")
  }

  const underThree = underThreeWithSupplement(answers)
  const couple = isCouple(answers)
  if (!hasIncome(answers) && !answers.noIncome) {
    const stepId = hasActivity(answers) ? "activity" : getMainTopic(answers) ? "otherIncome" : "revenu"
    return incomplete(stepId, "Indiquez vos revenus, ou confirmez que vous n'en avez pas eu.")
  }

  const people = toPeople(answers)
  addHomeLoan(answers, people)
  return {
    status: "ready",
    approximate: usesBracket(answers),
    request: {
      municipality: answers.municipality,
      input: {
        filingYear: answers.taxYear,
        people: people as HouseholdInput["people"],
        bothAged66: couple && answers.bothAged66,
        otherAdult:
          answers.householdSituation === "Cohabitant" || (hasLegalPartner(answers) && !couple),
        children: {
          count: answers.children,
          severeDisability: Math.min(answers.childrenDisabled, answers.children),
          underThree: underThree.own,
        },
        sharedChildren: {
          count: answers.sharedChildren,
          severeDisability: Math.min(answers.sharedChildrenDisabled, answers.sharedChildren),
          underThree: underThree.shared,
        },
        dependants66: answers.dependants66,
        otherDependants: answers.otherDependants,
        childcare:
          hasChildren(answers) && answers.childcare === "Oui"
            ? { cost: answers.childcareCost, days: answers.childcareDays }
            : undefined,
        donations: answers.donations,
      },
    },
  }
}
