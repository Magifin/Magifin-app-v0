import type { PersonFieldId } from "@/lib/wizard/person-fields"

/** Amounts that are chosen together, with one card */
export interface Topic {
  id: string
  label: string
  description: string
  fields: PersonFieldId[]
}

/** Every other income except dividends, which have a question of their own. In the order of the page. */
export const INCOME_TOPICS: Topic[] = [
  {
    id: "allowances",
    label: "Chômage ou mutuelle",
    description: "Maladie, invalidité, congé parental",
    fields: ["unemployment", "sickness", "otherReplacement"],
  },
  { id: "pension", label: "Pension", description: "Légale ou complémentaire", fields: ["pension"] },
  {
    id: "salaryExtras",
    label: "Autres montants de votre fiche de salaire",
    description: "Trajets, primes, heures sup., flexi-job",
    fields: [
      "commutingPublicTransport",
      "commutingOther",
      "resultBonus",
      "workBonusA",
      "workBonusB",
      "overtimeBaseA",
      "overtimeBaseB",
      "holidayPay",
      "arrears",
      "severancePay",
      "previousAverageRate",
      "casualWork",
      "flexiJob",
      "youngAthletePay",
      "sportPay",
    ],
  },
  {
    id: "alimonyReceived",
    label: "Pension alimentaire reçue",
    description: "D'un ex-partenaire ou d'un parent",
    fields: ["alimonyReceived"],
  },
  {
    id: "gains",
    label: "Placements vendus",
    description: "Plus-values sur actions, fonds, crypto-monnaies ou or",
    fields: ["capitalGains", "capitalGainsTaxWithheld"],
  },
  {
    id: "foreign",
    label: "Revenus de l'étranger",
    description: "Salaire ou autre revenu",
    fields: ["foreignSalaryNeighbour", "foreignSalaryOther", "foreignIncome"],
  },
  {
    id: "investments",
    label: "Intérêts et autres placements",
    description: "Sans impôt retenu par la banque",
    fields: ["investmentStandard", "investmentReduced", "investmentIncome"],
  },
]

/** Every expense for each person that has no question of its own */
export const EXPENSE_TOPICS: Topic[] = [
  {
    id: "alimonyPaid",
    label: "Pension alimentaire payée",
    description: "À un ex-partenaire ou à un enfant",
    fields: ["alimonyPaid"],
  },
  {
    id: "longTermSavings",
    label: "Assurance-vie",
    description: "Sans lien avec votre prêt",
    fields: ["longTermSavings"],
  },
  {
    id: "actualWorkExpenses",
    label: "Frais professionnels réels",
    description: "S'ils dépassent le forfait légal",
    fields: ["actualWorkExpenses"],
  },
  {
    id: "rare",
    label: "Avantages plus rares",
    description: "Isolation du toit, chèques ALE, start-up",
    fields: [
      "roofInsulation",
      "aleCheques",
      "startupShares",
      "smallStartupShares",
      "growthShares",
      "employerShares",
      "businessLoanRecent",
      "businessLoanOlder",
      "businessLoanLost",
      "listedBuilding",
      "socialRentalWorks",
    ],
  },
]
