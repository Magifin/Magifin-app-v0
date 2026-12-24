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
  | "aleCheques"
  | "roofInsulation"
  | "listedBuilding"
  | "socialRentalWorks"
  | "employerShares"
  | "startupShares"
  | "smallStartupShares"
  | "growthShares"
  | "businessLoanRecent"
  | "businessLoanOlder"
  | "businessLoanLost"

export type PersonDetails = Partial<Record<PersonFieldId, number>> & { severeDisability?: boolean }

export interface PersonField {
  id: PersonFieldId
  label: string
  codes?: [string, string]
  help?: string
  /** Explains a difficult term, behind the "i" */
  info?: string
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
      {
        id: "resultBonus",
        label: "Bonus lié aux résultats (CCT 90)",
        codes: ["1242", "2242"],
        info: "Une prime accordée quand l'entreprise atteint des objectifs collectifs. Elle est exonérée d'impôt jusqu'à un plafond.",
      },
      {
        id: "workBonusA",
        label: "Bonus à l'emploi, premier montant",
        codes: ["1284", "2284"],
        info: "Un avantage pour les bas salaires. Une partie vous est rendue avec votre déclaration. Les deux montants figurent sur votre fiche de salaire.",
      },
      { id: "workBonusB", label: "Bonus à l'emploi, second montant", codes: ["1360", "2360"] },
      {
        id: "overtimeBaseA",
        label: "Heures supplémentaires à 66,81 %",
        codes: ["1233", "2233"],
        info: "Certaines heures supplémentaires donnent droit à une réduction d'impôt. Le montant à indiquer est la base de calcul de votre fiche, pas le salaire reçu.",
      },
      { id: "overtimeBaseB", label: "Heures supplémentaires à 57,75 %", codes: ["1234", "2234"] },
      {
        id: "holidayPay",
        label: "Pécule de vacances anticipé",
        codes: ["1251", "2251"],
        info: "Quand vous quittez un employeur, il vous paie à l'avance les vacances de l'année suivante. Ce montant est imposé à part.",
      },
      {
        id: "arrears",
        label: "Arriérés de salaire",
        codes: ["1252", "2252"],
        info: "Du salaire payé en retard, pour une année précédente. Il est imposé au taux moyen de votre dernière année normale.",
      },
      { id: "severancePay", label: "Indemnités de licenciement", codes: ["1308", "2308"] },
      {
        id: "previousAverageRate",
        label: "Taux moyen d'imposition de votre dernière année normale",
        unit: "%",
        help: "À remplir seulement avec des arriérés ou une indemnité de licenciement. Il figure sur votre avertissement-extrait de rôle.",
      },
      {
        id: "casualWork",
        label: "Travail occasionnel dans l'horeca",
        codes: ["1263", "2263"],
        info: "Des journées dans un hôtel, un restaurant ou un café, déclarées comme « extra » par l'employeur. Elles sont imposées à un taux fixe.",
      },
      {
        id: "flexiJob",
        info: "Un travail d'appoint dans certains secteurs, comme l'horeca ou le commerce, quand vous avez déjà un emploi principal. L'employeur paie une cotisation spéciale et votre salaire est exonéré d'impôt jusqu'à un plafond annuel.",
        label: "Flexi-job",
        codes: ["1262", "2262"],
        help: "Exonéré jusqu'à un plafond annuel. Rien à indiquer si vous êtes pensionné.",
      },
      {
        id: "youngAthletePay",
        label: "Sportif de moins de 23 ans",
        codes: ["1273", "2273"],
        info: "Les premiers revenus d'un jeune sportif sont imposés à un taux réduit, jusqu'à un plafond.",
      },
      {
        id: "sportPay",
        info: "Un taux réduit s'applique quand votre activité principale rapporte plus que le sport.",
        label: "Sportif de 23 ans ou plus, arbitre ou entraîneur",
        help: "Codes 1273 et 1277, ou 2273 et 2277 pour votre partenaire.",
      },
    ],
  },
  {
    title: "Allocations et pensions",
    fields: [
      { id: "unemployment", label: "Allocations de chômage", codes: ["1260", "2260"] },
      {
        id: "sickness",
        label: "Indemnités de maladie ou d'invalidité",
        codes: ["1266", "2266"],
        info: "Les montants payés par votre mutuelle ou votre assurance pendant une maladie ou une invalidité.",
      },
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
        info: "Ce salaire n'est pas imposé une seconde fois en Belgique. Il compte seulement pour fixer le taux de vos autres revenus et la taxe communale.",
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
        info: "Votre banque retient en général 30 % sur vos dividendes. Une première partie de vos dividendes d'actions est exonérée : l'impôt retenu dessus vous est rendu si vous le demandez.",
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
    info: "Le revenu cadastral est le loyer annuel théorique d'un bien, fixé par l'administration. Il figure sur votre avertissement-extrait de rôle du précompte immobilier.",
    label: "Revenu cadastral des biens non loués, ou loués à un particulier",
    codes: ["1106", "2106"],
    help: "Montant non indexé.",
  },
  {
    id: "businessCadastralIncome",
    info: "Le revenu cadastral est le loyer annuel théorique d'un bien, fixé par l'administration. Il figure sur votre avertissement-extrait de rôle du précompte immobilier.",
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
    info: "L'administration déduit un forfait sans rien vous demander. Si vos frais réels sont plus élevés et que vous avez les preuves, vous pouvez les déclarer à la place.",
    label: "Frais professionnels réels",
    codes: ["1258", "2258"],
    help: "Facultatif. Sans montant, le forfait légal est appliqué. Magifin garde le plus avantageux des deux.",
  },
  { id: "alimonyPaid", label: "Pension alimentaire payée", codes: ["1390", "2390"] },
  {
    id: "longTermSavings",
    info: "Une assurance-vie de longue durée, en dehors de l'épargne pension, donne aussi une réduction d'impôt.",
    label: "Épargne à long terme ou assurance-vie",
    codes: ["1353", "2353"],
    help: "Sans l'épargne pension ni l'assurance de votre prêt.",
  },
]

export const OTHER_EXPENSE_FIELDS: PersonField[] = [
  {
    id: "aleCheques",
    label: "Chèques ALE",
    codes: ["3365", "4365"],
    help: "Montant des chèques achetés à votre nom.",
    info: "Un chèque ALE paie de petits travaux faits par un demandeur d'emploi via l'agence locale pour l'emploi : jardinage, garde, petites réparations.",
  },
  {
    id: "roofInsulation",
    label: "Isolation du toit",
    codes: ["3317", "4317"],
    help: "Facture d'un entrepreneur, pour une habitation occupée depuis au moins 5 ans.",
    info: "La réduction vaut pour des travaux facturés par un entrepreneur, avec son attestation. Les travaux faits vous-même ne comptent pas.",
  },
  {
    id: "listedBuilding",
    label: "Entretien ou restauration d'un bien classé",
    codes: ["3385", "4385"],
    help: "Dépenses non couvertes par des subsides.",
    info: "Un bien classé est protégé comme monument ou site par la Région. Il faut une attestation de l'Agence wallonne du Patrimoine.",
  },
  {
    id: "socialRentalWorks",
    label: "Rénovation d'un logement loué via une agence immobilière sociale",
    codes: ["3395", "4395"],
    help: "Coût total des travaux qui donnent encore droit à la réduction cette année.",
    info: "Si vous confiez votre logement à une agence immobilière sociale, une partie des travaux réduit votre impôt pendant 9 ans.",
  },
  {
    id: "employerShares",
    label: "Actions de votre employeur",
    codes: ["1362", "2362"],
    help: "Ne se cumule pas avec l'épargne pension : Magifin garde le plus avantageux.",
    info: "Il s'agit d'actions nouvelles de la société qui vous emploie, achetées lors d'une augmentation de capital.",
  },
  {
    id: "startupShares",
    label: "Actions d'une start-up, réduction de 30 %",
    codes: ["1318", "2318"],
    help: "Montant investi.",
    info: "En investissant dans une jeune petite société, directement ou par une plateforme de financement participatif reconnue, vous réduisez votre impôt. Vous devez garder les actions 4 ans.",
  },
  {
    id: "smallStartupShares",
    label: "Actions d'une très petite start-up, réduction de 45 %",
    codes: ["1320", "2320"],
    help: "Montant investi.",
    info: "Même système que pour une start-up, avec un taux plus élevé pour les microsociétés.",
  },
  {
    id: "growthShares",
    label: "Actions d'une société en croissance, réduction de 25 %",
    codes: ["1334", "2334"],
    help: "Montant investi.",
    info: "Même système que pour une start-up, pour une société un peu plus ancienne qui grandit vite.",
  },
  {
    id: "businessLoanRecent",
    label: "Prêt Coup de pouce, 4 premières années",
    help: "Prêt conclu avant juin 2026. Indiquez la moyenne du solde au 1er janvier et au 31 décembre.",
    info: "Vous prêtez de l'argent à une petite entreprise ou à un indépendant wallon, et recevez chaque année un crédit d'impôt.",
  },
  {
    id: "businessLoanOlder",
    label: "Prêt Coup de pouce, à partir de la 5e année ou conclu dès juin 2026",
    help: "Moyenne du solde au 1er janvier et au 31 décembre.",
    info: "Le crédit d'impôt est de 2,5 % par an, au lieu de 4 % les premières années des anciens prêts.",
  },
  {
    id: "businessLoanLost",
    label: "Prêt Coup de pouce qui ne sera jamais remboursé",
    codes: ["3389", "4389"],
    help: "Montant définitivement perdu.",
    info: "Si l'entreprise fait faillite et ne peut plus rembourser, une partie de la perte vous revient en une fois.",
  },
]
