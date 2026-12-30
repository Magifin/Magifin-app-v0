/**
 * Amounts asked for each person. The codes of the tax form must not reach the browser: they are
 * only listed in lib/fiscal/belgium/household/types.ts.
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
  | "foreignDividends"
  | "capitalGains"
  | "capitalGainsTaxWithheld"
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
  | "otherLoanCapital"
  | "otherLoanInterest"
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
  | "businessProfit"
  | "businessPurchases"
  | "businessContributions"
  | "businessExpenses"
  | "professionIncome"
  | "professionContributions"
  | "professionExpenses"
  | "directorPay"
  | "directorContributions"
  | "directorExpenses"
  | "directorTaxWithheld"
  | "directorEmployee"
  | "directorContributionWithheld"
  | "helperPaid"
  | "helperContributions"
  | "helperExpenses"
  | "secondaryActivity"
  | "starter"
  | "publicServant"
  | "advancePayment1"
  | "advancePayment2"
  | "advancePayment3"
  | "advancePayment4"
  | "investmentDeduction"
  | "previousLosses"
  | "ownFundsCredit"
  | "gains10"
  | "gains12"
  | "gains16"
  | "gains33"

export type PersonDetails = Partial<Record<PersonFieldId, number>> & { severeDisability?: boolean }

export interface PersonField {
  id: PersonFieldId
  label: string
  help?: string
  /** Explains a difficult term, behind the "i" */
  info?: string
  unit?: "€" | "%" | "titres"
  /** A choice instead of an amount */
  options?: { label: string; value: number }[]
  /** Only asked when this other answer of the same person is above 0 */
  onlyWith?: PersonFieldId
  /** First declaration year that asks this amount */
  fromYear?: number
  /** Last declaration year that asks this amount */
  untilYear?: number
}

export interface FieldGroup {
  title: string
  fields: PersonField[]
}

export const SALARY_FIELDS: PersonField[] = [
  {
    id: "salary",
    label: "Salaire imposable",
    help: "Le total imposable de votre fiche fiscale 281.10, pas votre salaire brut.",
  },
  {
    id: "taxWithheld",
    label: "Précompte professionnel",
    help: "L'impôt déjà retenu sur votre salaire. N'ajoutez pas les cotisations sociales.",
  },
  {
    id: "socialContributionWithheld",
    label: "Cotisation spéciale de sécurité sociale",
    help: "Le montant déjà retenu, indiqué sous ce nom sur votre fiche fiscale.",
  },
]

/** The same amount as on the page about the salary, shown next to a benefit or a pension of the same year */
export const TOTAL_WITHHELD_FIELD: PersonField = {
  id: "taxWithheld",
  label: "Précompte professionnel, au total",
  help: "L'impôt déjà retenu sur toutes vos fiches ensemble : salaire, chômage, mutuelle ou pension.",
}

export const OTHER_INCOME_GROUPS: FieldGroup[] = [
  {
    title: "Autres montants de votre fiche de salaire",
    fields: [
      {
        id: "commutingPublicTransport",
        label: "Trajets domicile-travail remboursés, transports en commun",
      },
      {
        id: "commutingOther",
        label: "Trajets domicile-travail remboursés, voiture, vélo ou autre",
      },
      {
        id: "resultBonus",
        label: "Bonus lié aux résultats (CCT 90)",
        info: "Une prime accordée quand l'entreprise atteint des objectifs collectifs. Elle est exonérée d'impôt jusqu'à un plafond.",
      },
      {
        id: "workBonusA",
        label: "Bonus à l'emploi, au taux le plus bas",
        info: "Un avantage pour les bas salaires. Une partie vous est rendue avec votre déclaration. Votre fiche de salaire indique deux montants, chacun avec son taux.",
      },
      { id: "workBonusB", label: "Bonus à l'emploi, au taux le plus élevé" },
      {
        id: "overtimeBaseA",
        label: "Heures supplémentaires à 66,81\u00A0%",
        info: "Certaines heures supplémentaires donnent droit à une réduction d'impôt. Le montant à indiquer est la base de calcul de votre fiche, pas le salaire reçu.",
      },
      { id: "overtimeBaseB", label: "Heures supplémentaires à 57,75\u00A0%" },
      {
        id: "holidayPay",
        label: "Pécule de vacances anticipé",
        info: "Quand vous quittez un employeur, il vous paie à l'avance les vacances de l'année suivante. Ce montant est imposé à part.",
      },
      {
        id: "arrears",
        label: "Arriérés de salaire",
        info: "Du salaire payé en retard, pour une année précédente. Il est imposé au taux moyen de votre dernière année normale.",
      },
      { id: "severancePay", label: "Indemnités de licenciement" },
      {
        id: "previousAverageRate",
        label: "Taux moyen d'imposition de votre dernière année normale",
        unit: "%",
        help: "À remplir seulement avec des arriérés ou une indemnité de licenciement. Il figure sur votre avertissement-extrait de rôle.",
      },
      {
        id: "casualWork",
        label: "Travail occasionnel dans l'horeca",
        info: "Des journées dans un hôtel, un restaurant ou un café, déclarées comme « extra » par l'employeur. Elles sont imposées à un taux fixe.",
      },
      {
        id: "flexiJob",
        info: "Un travail d'appoint dans certains secteurs, comme l'horeca ou le commerce, quand vous avez déjà un emploi principal. L'employeur paie une cotisation spéciale et votre salaire est exonéré d'impôt jusqu'à un plafond annuel.",
        label: "Flexi-job",
        help: "Exonéré jusqu'à un plafond annuel. Rien à indiquer si vous êtes pensionné.",
      },
      {
        id: "youngAthletePay",
        label: "Sportif de moins de 23 ans",
        info: "Les premiers revenus d'un jeune sportif sont imposés à un taux réduit, jusqu'à un plafond.",
      },
      {
        id: "sportPay",
        info: "Un taux réduit s'applique quand votre activité principale rapporte plus que le sport.",
        label: "Sportif de 23 ans ou plus, arbitre ou entraîneur",
      },
    ],
  },
  {
    title: "Allocations et pensions",
    fields: [
      { id: "unemployment", label: "Allocations de chômage" },
      {
        id: "sickness",
        label: "Indemnités de maladie ou d'invalidité",
        info: "Les montants payés par votre mutuelle ou votre assurance pendant une maladie ou une invalidité.",
      },
      {
        id: "otherReplacement",
        label: "Autres revenus de remplacement",
        help: "Par exemple un congé parental ou un accident du travail.",
      },
      { id: "pension", label: "Pension" },
    ],
  },
  {
    title: "Autres revenus",
    fields: [
      { id: "alimonyReceived", label: "Pension alimentaire reçue" },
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
        info: "Votre banque retient en général 30\u00A0% sur vos dividendes. Une première partie de vos dividendes d'actions est exonérée : l'impôt retenu dessus vous est rendu si vous le demandez.",
        label: "Précompte mobilier retenu sur vos dividendes",
        help: "Vous pouvez récupérer le précompte sur une première partie de vos dividendes d'actions.",
      },
      {
        id: "foreignDividends",
        label: "Dividendes d'actions reçus chez un courtier étranger",
        help: "Le total arrivé sur votre compte dans l'année, après l'impôt du pays de la société. Sans les dividendes de fonds (ETF).",
      },
      {
        id: "capitalGains",
        fromYear: 2027,
        info: "Depuis le 1er janvier 2026, le gain sur la vente d'actions, d'obligations, de fonds, de crypto-monnaies ou d'or est imposé à 10\u00A0%. Une première partie est exonérée chaque année, pour chaque personne. Seul le gain réalisé depuis 2026 compte : pour un placement plus ancien, partez de sa valeur au 31 décembre 2025.",
        label: "Gain sur la vente d'actions, de fonds ou de crypto-monnaies",
        help: "Vos gains moins vos pertes de l'année. Pas encore compris : une participation de 20\u00A0% ou plus dans une société.",
      },
      {
        id: "capitalGainsTaxWithheld",
        fromYear: 2027,
        info: "Votre banque retient 10\u00A0% sans tenir compte de la partie exonérée. Vous pouvez récupérer ce qu'elle a retenu en trop, si vous indiquez aussi votre gain.",
        label: "Impôt retenu par la banque sur ces gains",
      },
      {
        id: "investmentStandard",
        label: "Intérêts et dividendes de fonds (ETF) sans précompte, imposés à 30\u00A0%",
      },
      {
        id: "investmentReduced",
        label: "Intérêts de comptes d'épargne au-dessus de la partie exonérée, sans précompte",
        help: "Imposés à 15\u00A0%.",
      },
      {
        id: "investmentIncome",
        label: "Autres revenus de placements à déclarer",
        help: "Pas encore compris dans le calcul.",
      },
    ],
  },
]

const incomeField = (id: PersonFieldId) =>
  OTHER_INCOME_GROUPS.flatMap((group) => group.fields).find((field) => field.id === id)!

/** Asked as a question of its own, because many people forget it */
export const DIVIDEND_FIELD = incomeField("dividendTaxWithheld")
/** Share dividends without Belgian tax withheld. The first part is exempt, so not the same as other investment income. */
export const FOREIGN_DIVIDEND_FIELD = incomeField("foreignDividends")
export const DIVIDEND_FIELDS = [DIVIDEND_FIELD, FOREIGN_DIVIDEND_FIELD]

/** The list to tick, with only what exists for this declaration year */
export function otherIncomeGroups(taxYear: number | null): FieldGroup[] {
  return OTHER_INCOME_GROUPS.map((group) => ({
    ...group,
    fields: group.fields.filter(
      (field) => !DIVIDEND_FIELDS.includes(field) && (!field.fromYear || (taxYear ?? 0) >= field.fromYear),
    ),
  }))
}

/** From the declaration 2026, interest on a loan for another property no longer lowers the tax */
export const OTHER_LOAN_INTEREST_UNTIL = 2025

export const PROPERTY_FIELDS: PersonField[] = [
  {
    id: "otherCadastralIncome",
    info: "Le revenu cadastral est le loyer annuel théorique d'un bien, fixé par l'administration. Il figure sur votre avertissement-extrait de rôle du précompte immobilier.",
    label: "Revenu cadastral des biens non loués, ou loués à un particulier",
    help: "Montant non indexé.",
  },
  {
    id: "businessCadastralIncome",
    info: "Le revenu cadastral est le loyer annuel théorique d'un bien, fixé par l'administration. Il figure sur votre avertissement-extrait de rôle du précompte immobilier.",
    label: "Revenu cadastral des biens loués à une entreprise",
    help: "Montant non indexé.",
  },
  { id: "businessRent", label: "Loyers bruts reçus de l'entreprise" },
  {
    id: "otherLoanInterest",
    untilYear: OTHER_LOAN_INTEREST_UNTIL,
    info: "Les intérêts d'un prêt pour un bien que vous n'habitez pas se déduisent des revenus de vos biens, pour la dernière fois dans la déclaration 2025.",
    label: "Intérêts payés pour le prêt de ce bien",
  },
  {
    id: "otherLoanCapital",
    label: "Capital remboursé pour le prêt de ce bien",
    help: "Le montant de votre déclaration.",
  },
]

export const PENSION_FIELD: PersonField = {
  id: "pensionSavings",
  label: "Montant versé dans l'année",
}

export const VOUCHERS_FIELD: PersonField = {
  id: "serviceVouchers",
  label: "Nombre de titres-services achetés dans l'année",
  unit: "titres",
}

export const EXPENSE_FIELDS: PersonField[] = [
  {
    id: "actualWorkExpenses",
    info: "L'administration déduit un forfait sans rien vous demander. Si vos frais réels sont plus élevés et que vous avez les preuves, vous pouvez les déclarer à la place.",
    label: "Frais professionnels réels",
    help: "Facultatif. Sans montant, le forfait légal est appliqué. Magifin garde le plus avantageux des deux.",
  },
  { id: "alimonyPaid", label: "Pension alimentaire payée" },
  {
    id: "longTermSavings",
    info: "Une assurance-vie de longue durée, en dehors de l'épargne pension, donne aussi une réduction d'impôt.",
    label: "Épargne à long terme ou assurance-vie",
    help: "Sans l'épargne pension ni l'assurance de votre prêt.",
  },
]

export const OTHER_EXPENSE_FIELDS: PersonField[] = [
  {
    id: "aleCheques",
    label: "Chèques ALE",
    help: "Montant des chèques achetés à votre nom.",
    info: "Un chèque ALE paie de petits travaux faits par un demandeur d'emploi via l'agence locale pour l'emploi : jardinage, garde, petites réparations.",
  },
  {
    id: "roofInsulation",
    label: "Isolation du toit",
    help: "Facture d'un entrepreneur, pour une habitation occupée depuis au moins 5 ans.",
    info: "La réduction vaut pour des travaux facturés par un entrepreneur, avec son attestation. Les travaux faits vous-même ne comptent pas.",
  },
  {
    id: "listedBuilding",
    label: "Entretien ou restauration d'un bien classé",
    help: "Dépenses non couvertes par des subsides.",
    info: "Un bien classé est protégé comme monument ou site par la Région. Il faut une attestation de l'Agence wallonne du Patrimoine.",
  },
  {
    id: "socialRentalWorks",
    label: "Rénovation d'un logement loué via une agence immobilière sociale",
    help: "Coût total des travaux qui donnent encore droit à la réduction cette année.",
    info: "Si vous confiez votre logement à une agence immobilière sociale, une partie des travaux réduit votre impôt pendant 9 ans.",
  },
  {
    id: "employerShares",
    label: "Actions de votre employeur",
    help: "Ne se cumule pas avec l'épargne pension : Magifin garde le plus avantageux.",
    info: "Il s'agit d'actions nouvelles de la société qui vous emploie, achetées lors d'une augmentation de capital.",
  },
  {
    id: "startupShares",
    label: "Actions d'une start-up, réduction de 30\u00A0%",
    help: "Montant investi.",
    info: "En investissant dans une jeune petite société, directement ou par une plateforme de financement participatif reconnue, vous réduisez votre impôt. Vous devez garder les actions 4 ans.",
  },
  {
    id: "smallStartupShares",
    label: "Actions d'une très petite start-up, réduction de 45\u00A0%",
    help: "Montant investi.",
    info: "Même système que pour une start-up, avec un taux plus élevé pour les microsociétés.",
  },
  {
    id: "growthShares",
    label: "Actions d'une société en croissance, réduction de 25\u00A0%",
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
    info: "Le crédit d'impôt est de 2,5\u00A0% par an, au lieu de 4\u00A0% les premières années des anciens prêts.",
  },
  {
    id: "businessLoanLost",
    label: "Prêt Coup de pouce qui ne sera jamais remboursé",
    help: "Montant définitivement perdu.",
    info: "Si l'entreprise fait faillite et ne peut plus rembourser, une partie de la perte vous revient en une fois.",
  },
]

/** Yes or no for each person, stored as 1 or nothing */
export const PUBLIC_SERVANT_FIELD: PersonField = {
  id: "publicServant",
  label: "Fonctionnaire nommé, sans contrat de travail",
  info: "Un agent statutaire (nommé) n'a pas droit au bonus à l'emploi. Avec un revenu bas, il peut recevoir un crédit d'impôt à la place.",
}

const CONTRIBUTIONS =
  "Vos cotisations trimestrielles d'indépendant, et votre pension libre complémentaire (PLCI)."
const REAL_COSTS =
  "Le total de vos frais déductibles, sans les cotisations sociales. Vide, le forfait légal est appliqué : Magifin garde toujours le plus avantageux des deux."
const REAL_COSTS_INFO =
  "Par exemple : loyer et énergie du local, matériel, téléphone, comptable, assurances, formation, amortissements. Certains frais ne comptent qu'en partie : 69\u00A0% pour le restaurant, 50\u00A0% pour les cadeaux et les réceptions, et un pourcentage propre à votre voiture. Indiquez le montant après cette limite, et gardez vos preuves."

export interface ActivityKind {
  id: string
  title: string
  text: string
  /** Only for a couple */
  isHelper?: boolean
  fields: PersonField[]
}

/** The first amount of each kind tells whether it applies */
export const ACTIVITY_KINDS: ActivityKind[] = [
  {
    id: "business",
    title: "Commerçant, artisan ou agriculteur",
    text: "Magasin, horeca, bâtiment, vente en ligne, services commerciaux…",
    fields: [
      {
        id: "businessProfit",
        label: "Vos ventes et prestations de l'année",
        help: "Tout ce que vous avez facturé à vos clients, hors TVA. C'est votre chiffre d'affaires.",
      },
      {
        id: "businessPurchases",
        label: "Vos achats de marchandises",
        help: "Ce que vous avez acheté pour le revendre ou le transformer, hors TVA. Rien acheté\u00A0? Laissez vide.",
        info: "Magifin retire ces achats de vos ventes et prestations. Si votre stock a baissé pendant l'année, ajoutez la baisse. S'il a augmenté, retirez la hausse. Vos montants viennent d'une déclaration MyMinfin\u00A0? Les achats y sont déjà retirés : laissez vide.",
      },
      { id: "businessContributions", label: "Cotisations sociales payées", help: CONTRIBUTIONS },
      { id: "businessExpenses", label: "Frais professionnels réels", help: REAL_COSTS, info: REAL_COSTS_INFO },
    ],
  },
  {
    id: "profession",
    title: "Profession libérale ou intellectuelle",
    text: "Médecin, avocat, architecte, consultant, formateur, artiste…",
    fields: [
      { id: "professionIncome", label: "Vos revenus de l'année", help: "Tout ce que vous avez facturé, hors TVA, avant vos frais." },
      { id: "professionContributions", label: "Cotisations sociales payées", help: CONTRIBUTIONS },
      { id: "professionExpenses", label: "Frais professionnels réels", help: REAL_COSTS, info: REAL_COSTS_INFO },
    ],
  },
  {
    id: "director",
    title: "Dirigeant de votre société",
    text: "Vous êtes administrateur ou gérant d'une SRL, SA ou autre société, qui vous remet une fiche 281.20. Directeur ou manager avec un contrat d'employé (fiche 281.10)\u00A0? Indiquez plutôt votre salaire.",
    fields: [
      {
        id: "directorPay",
        label: "Rémunération imposable, avantages compris",
        help: "Le total imposable de votre fiche fiscale 281.20.",
      },
      {
        id: "directorTaxWithheld",
        label: "Précompte professionnel de cette rémunération",
        help: "Ne l'ajoutez pas au précompte de votre salaire.",
      },
      {
        id: "directorContributions",
        label: "Cotisations sociales que vous avez payées",
        help: "Indiquez 0 si votre société les a payées et qu'elles ne sont pas dans votre rémunération.",
      },
      { id: "directorExpenses", label: "Frais professionnels réels", help: REAL_COSTS, info: REAL_COSTS_INFO },
      {
        id: "directorEmployee",
        label: "Quel est votre statut social pour cette rémunération\u00A0?",
        help: "La plupart des administrateurs et gérants sont indépendants : ils paient eux-mêmes leurs cotisations sociales. Salarié : la société retient l'ONSS sur leur rémunération.",
        info: "Les personnes soumises à la sécurité sociale des salariés doivent une cotisation spéciale en plus de l'impôt. Les indépendants ne la doivent pas.",
        options: [
          { label: "Indépendant", value: 0 },
          { label: "Salarié (ONSS)", value: 1 },
        ],
        onlyWith: "directorPay",
      },
      {
        id: "directorContributionWithheld",
        label: "Acompte déjà retenu pour la cotisation spéciale",
        help: "Les salariés doivent une cotisation spéciale de sécurité sociale. La société en retient souvent une partie pendant l'année : ce montant est sur votre fiche 281.20. Rien sur la fiche\u00A0? Indiquez 0, elle sera à payer en entier.",
        onlyWith: "directorEmployee",
      },
    ],
  },
  {
    id: "helper",
    title: "Conjoint aidant",
    text: "L'un de vous aide l'autre dans son activité et reçoit une rémunération pour cela.",
    isHelper: true,
    fields: [
      {
        id: "helperPaid",
        label: "Rémunération attribuée au conjoint aidant",
        help: "Dans la colonne de la personne qui la paie. Ne la comptez pas aussi dans les frais réels.",
        info: "En principe, maximum 30\u00A0% du revenu net de l'activité, sauf si l'aide justifie clairement une part plus grande. Le conjoint aidant doit payer ses propres cotisations sociales d'indépendant.",
      },
      {
        id: "helperContributions",
        label: "Cotisations sociales du conjoint aidant",
        help: "Dans la colonne du conjoint aidant.",
      },
      {
        id: "helperExpenses",
        label: "Frais réels du conjoint aidant",
        help: "Dans la colonne du conjoint aidant. Facultatif : sinon, le forfait légal est appliqué.",
      },
    ],
  },
]

export const ACTIVITY_CHOICES: PersonField[] = [
  {
    id: "secondaryActivity",
    label: "Activité complémentaire",
    info: "Votre activité est complémentaire quand vous avez un autre emploi principal et que votre caisse d'assurances sociales vous a accordé ce statut.",
  },
  {
    id: "starter",
    label: "Indépendant à titre principal depuis 3 ans ou moins",
    info: "Pendant vos trois premières années d'activité principale, vous ne payez pas de majoration si vous n'avez pas fait de versements anticipés.",
  },
]

/** The last day of each period moves when it falls in a weekend, so it belongs to one declaration year */
const ADVANCE_DATES: Record<number, { october: number; december: number }> = {
  2025: { october: 10, december: 20 },
  2026: { october: 10, december: 22 },
  2027: { october: 12, december: 21 },
}

export function advanceFields(taxYear: number | null): PersonField[] {
  const dates = taxYear ? ADVANCE_DATES[taxYear] : undefined
  return [
    { id: "advancePayment1", label: "Versé au plus tard le 10 avril" },
    { id: "advancePayment2", label: "Du 11 avril au 10 juillet" },
    { id: "advancePayment3", label: dates ? `Du 11 juillet au ${dates.october} octobre` : "Troisième période" },
    {
      id: "advancePayment4",
      label: dates ? `Du ${dates.october + 1} octobre au ${dates.december} décembre` : "Quatrième période",
    },
  ]
}

const ADVANCE_FIELDS = advanceFields(null)

export const RARE_ACTIVITY_FIELDS: PersonField[] = [
  {
    id: "investmentDeduction",
    label: "Déduction pour investissement",
    help: "Le montant à déduire, pas le prix de l'investissement.",
    info: "Un pourcentage du prix de certains investissements neufs, déduit en plus de l'amortissement. Votre comptable le calcule sur un formulaire séparé.",
  },
  {
    id: "previousLosses",
    label: "Pertes professionnelles des années précédentes",
    help: "Le montant pas encore déduit. Il figure sur votre dernier avertissement-extrait de rôle.",
  },
  {
    id: "ownFundsCredit",
    label: "Crédit d'impôt pour moyens propres",
    help: "Le crédit calculé, pas l'augmentation de vos moyens propres.",
    info: "Un avantage pour les indépendants qui financent davantage leur activité avec leur propre argent.",
  },
  {
    id: "gains10",
    label: "Plus-values ou indemnités de cessation imposées à 10\u00A0%",
    info: "Des taux réduits s'appliquent à certains montants reçus en vendant ou en arrêtant votre activité. Votre comptable vous dit quel taux s'applique.",
  },
  { id: "gains12", label: "Primes et indemnités imposées à 12,5\u00A0%" },
  { id: "gains16", label: "Plus-values ou indemnités imposées à 16,5\u00A0%" },
  { id: "gains33", label: "Plus-values ou indemnités imposées à 33\u00A0%" },
]

/** A director has to say which social security they fall under */
export const needsDirectorStatus = (person: PersonDetails) =>
  (person.directorPay ?? 0) > 0 && person.directorEmployee === undefined

/** The name of an amount in this declaration year */
export const fieldLabel = (field: PersonField, taxYear: number | null) =>
  advanceFields(taxYear).find(({ id }) => id === field.id)?.label ?? field.label

/** Everything asked on the page about self-employed work */
export const ACTIVITY_FIELDS: PersonField[] = [
  ...ACTIVITY_KINDS.flatMap((kind) => kind.fields),
  ...ACTIVITY_CHOICES,
  ...ADVANCE_FIELDS,
  ...RARE_ACTIVITY_FIELDS,
]

/** The name and explanation of an amount, to ask it outside its own page */
export function personField(id: PersonFieldId): PersonField {
  const field = [...SALARY_FIELDS, ...ACTIVITY_FIELDS].find((one) => one.id === id)
  if (!field) throw new Error(`Unknown amount: ${id}`)
  return field
}
