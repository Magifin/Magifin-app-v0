/**
 * Amounts asked for each person. `codes` are the codes of the tax form for the first and the
 * second person, so a value read from a MyMinfin document can fill the right question.
 */
export type PersonFieldId =
  | "salary"
  | "taxWithheld"
  | "socialContributionWithheld"
  | "commutingPublicTransport"
  | "commutingOther"
  | "resultBonus"
  | "overtimeBaseA"
  | "overtimeBaseB"
  | "workBonusA"
  | "workBonusB"
  | "holidayPay"
  | "arrears"
  | "severancePay"
  | "previousAverageRate"
  | "casualWork"
  | "flexiJob"
  | "youngAthletePay"
  | "sportPay"
  | "foreignSalaryNeighbour"
  | "foreignSalaryOther"
  | "dividendTaxWithheld"
  | "investmentStandard"
  | "investmentReduced"
  | "unemployment"
  | "sickness"
  | "otherReplacement"
  | "pension"
  | "alimonyReceived"
  | "foreignIncome"
  | "investmentIncome"
  | "otherCadastralIncome"
  | "businessCadastralIncome"
  | "businessRent"
  | "pensionSavings"
  | "serviceVouchers"
  | "actualWorkExpenses"
  | "alimonyPaid"
  | "longTermSavings"

export type PersonDetails = Partial<Record<PersonFieldId, number>> & { severeDisability?: boolean }

export interface PersonField {
  id: PersonFieldId
  label: string
  codes?: [string, string]
  help?: string
  unit?: "€" | "%" | "titres"
}

export interface FieldGroup {
  title: string
  fields: PersonField[]
}

export const SALARY_FIELDS: PersonField[] = [
  {
    id: "salary",
    label: "Salaire imposable",
    codes: ["1250", "2250"],
    help: "Le montant à côté du code 250 sur votre fiche fiscale 281.10, pas votre salaire brut.",
  },
  {
    id: "taxWithheld",
    label: "Précompte professionnel",
    codes: ["1286", "2286"],
    help: "L'impôt déjà retenu sur votre salaire. N'ajoutez pas les cotisations sociales.",
  },
  {
    id: "socialContributionWithheld",
    label: "Cotisation spéciale de sécurité sociale",
    codes: ["1287", "2287"],
    help: "Le montant à côté du code 287 sur votre fiche fiscale.",
  },
]

export const OTHER_INCOME_GROUPS: FieldGroup[] = [
  {
    title: "Autres montants de votre fiche de salaire",
    fields: [
      {
        id: "commutingPublicTransport",
        label: "Trajets domicile-travail remboursés, transports en commun",
        codes: ["1254", "2254"],
      },
      {
        id: "commutingOther",
        label: "Trajets domicile-travail remboursés, voiture, vélo ou autre",
        codes: ["1254", "2254"],
      },
      { id: "resultBonus", label: "Bonus lié aux résultats (CCT 90)", codes: ["1242", "2242"] },
      { id: "workBonusA", label: "Bonus à l'emploi, premier montant", codes: ["1284", "2284"] },
      { id: "workBonusB", label: "Bonus à l'emploi, second montant", codes: ["1360", "2360"] },
      { id: "overtimeBaseA", label: "Heures supplémentaires à 66,81 %", codes: ["1233", "2233"] },
      { id: "overtimeBaseB", label: "Heures supplémentaires à 57,75 %", codes: ["1234", "2234"] },
      { id: "holidayPay", label: "Pécule de vacances anticipé", codes: ["1251", "2251"] },
      { id: "arrears", label: "Arriérés de salaire", codes: ["1252", "2252"] },
      { id: "severancePay", label: "Indemnités de licenciement", codes: ["1308", "2308"] },
      {
        id: "previousAverageRate",
        label: "Taux moyen d'imposition de votre dernière année normale",
        unit: "%",
        help: "À remplir seulement avec des arriérés ou une indemnité de licenciement. Il figure sur votre avertissement-extrait de rôle.",
      },
      { id: "casualWork", label: "Travail occasionnel dans l'horeca", codes: ["1263", "2263"] },
      {
        id: "flexiJob",
        label: "Flexi-job",
        codes: ["1262", "2262"],
        help: "Exonéré jusqu'à un plafond annuel. Rien à indiquer si vous êtes pensionné.",
      },
      { id: "youngAthletePay", label: "Sportif de moins de 23 ans", codes: ["1273", "2273"] },
      {
        id: "sportPay",
        label: "Sportif de 23 ans ou plus, arbitre ou entraîneur",
        help: "Codes 1273 et 1277, ou 2273 et 2277 pour votre partenaire.",
      },
    ],
  },
  {
    title: "Allocations et pensions",
    fields: [
      { id: "unemployment", label: "Allocations de chômage", codes: ["1260", "2260"] },
      { id: "sickness", label: "Indemnités de maladie ou d'invalidité", codes: ["1266", "2266"] },
      {
        id: "otherReplacement",
        label: "Autres revenus de remplacement",
        codes: ["1271", "2271"],
        help: "Par exemple un congé parental ou un accident du travail.",
      },
      { id: "pension", label: "Pension", codes: ["1228", "2228"] },
    ],
  },
  {
    title: "Autres revenus",
    fields: [
      { id: "alimonyReceived", label: "Pension alimentaire reçue", codes: ["1192", "2192"] },
      {
        id: "foreignSalaryNeighbour",
        label: "Salaire déjà imposé au Luxembourg, en France, en Allemagne ou aux Pays-Bas",
        help: "Montant après les cotisations sociales et l'impôt payés là-bas. Ne l'ajoutez pas à votre salaire belge.",
      },
      {
        id: "foreignSalaryOther",
        label: "Salaire déjà imposé dans un autre pays, exonéré en Belgique par convention",
        help: "Montant après les cotisations sociales et l'impôt payés là-bas. Ne l'ajoutez pas à votre salaire belge.",
      },
      {
        id: "foreignIncome",
        label: "Autres revenus de l'étranger",
        help: "Pas encore compris dans le calcul.",
      },
      {
        id: "dividendTaxWithheld",
        label: "Précompte mobilier retenu sur vos dividendes",
        codes: ["1437", "2437"],
        help: "Vous pouvez récupérer le précompte sur une première partie de vos dividendes d'actions.",
      },
      {
        id: "investmentStandard",
        label: "Intérêts et dividendes sans précompte, imposés à 30 %",
        codes: ["1444", "2444"],
      },
      {
        id: "investmentReduced",
        label: "Intérêts de comptes d'épargne au-dessus de la partie exonérée, sans précompte",
        codes: ["1151", "2151"],
        help: "Imposés à 15 %.",
      },
      {
        id: "investmentIncome",
        label: "Autres revenus de placements à déclarer",
        help: "Pas encore compris dans le calcul.",
      },
    ],
  },
]

export const PROPERTY_FIELDS: PersonField[] = [
  {
    id: "otherCadastralIncome",
    label: "Revenu cadastral des biens non loués, ou loués à un particulier",
    codes: ["1106", "2106"],
    help: "Montant non indexé.",
  },
  {
    id: "businessCadastralIncome",
    label: "Revenu cadastral des biens loués à une entreprise",
    codes: ["1109", "2109"],
    help: "Montant non indexé.",
  },
  { id: "businessRent", label: "Loyers bruts reçus de l'entreprise", codes: ["1110", "2110"] },
]

export const PENSION_FIELD: PersonField = {
  id: "pensionSavings",
  label: "Montant versé dans l'année",
  codes: ["1361", "2361"],
}

export const VOUCHERS_FIELD: PersonField = {
  id: "serviceVouchers",
  label: "Nombre de titres-services achetés dans l'année",
  codes: ["3366", "4366"],
  unit: "titres",
}

export const EXPENSE_FIELDS: PersonField[] = [
  {
    id: "actualWorkExpenses",
    label: "Frais professionnels réels",
    codes: ["1258", "2258"],
    help: "Facultatif. Sans montant, le forfait légal est appliqué. Magifin garde le plus avantageux des deux.",
  },
  { id: "alimonyPaid", label: "Pension alimentaire payée", codes: ["1390", "2390"] },
  {
    id: "longTermSavings",
    label: "Épargne à long terme ou assurance-vie",
    codes: ["1353", "2353"],
    help: "Sans l'épargne pension ni l'assurance de votre prêt.",
  },
]
