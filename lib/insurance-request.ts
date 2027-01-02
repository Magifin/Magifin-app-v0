import { INSURANCE_URL } from "@/lib/offers"

/** The contracts that lower the tax. The names are those of the advantages of the tax report. */
export type InsuranceProduct = "pension" | "long_term"

export const PRODUCT_NAMES: Record<InsuranceProduct, string> = {
  pension: "Épargne pension",
  long_term: "Épargne à long terme",
}

export const RHYTHMS = {
  month: "Chaque mois",
  year: "Une fois par an",
  once_then_month: "En une fois cette année, puis chaque mois",
}
/** From October, a whole year no longer fits in monthly payments */
export const offersOnceThenMonth = (year: number, today = new Date()) =>
  year === today.getFullYear() && today.getMonth() >= 9
export const CONTACT_WAYS = { phone: "Téléphone", email: "E-mail" }
export const WISHES = {
  safe: {
    title: "La sécurité",
    text: "Un taux fixé d'avance pour chaque versement. Les assureurs disent « branche 21 ».",
  },
  growth: {
    title: "La croissance",
    text: "L'argent suit la bourse : il peut monter ou baisser, sans garantie. On dit « branche 23 ».",
  },
  advice: { title: "Je ne sais pas encore", text: "Maron vous explique la différence." },
}
export const CALL_TIMES = { morning: "Le matin", noon: "À midi", evening: "En fin de journée" }

export const isInsuranceProduct = (id: string): id is InsuranceProduct => Object.hasOwn(PRODUCT_NAMES, id)

/** What the partner receives. Nothing about the income, the tax or the documents. */
export interface InsuranceRequest {
  product: InsuranceProduct
  /** Year of the payments */
  year: number
  people: 1 | 2
  /** For each person, over the whole year. Null: to be discussed with the partner. */
  amount: number | null
  /** Someone already has this kind of contract */
  hasContract: boolean
  rhythm: keyof typeof RHYTHMS
  wish: keyof typeof WISHES
  /** YYYY-MM-DD */
  birthDate: string
  name: string
  contactBy: keyof typeof CONTACT_WAYS
  /** Empty for someone who prefers an e-mail */
  phone: string
  /** Where the partner writes. It may differ from the e-mail of the account. */
  email: string
  callTime: keyof typeof CALL_TIMES
}

export interface SavedInsuranceRequest extends InsuranceRequest {
  id: string
  createdAt: string
}

/** The questions, in order, with the check of the answers at the end */
export const STEPS = ["amount", "wish", "birth", "contact", "check"] as const
export type RequestStep = (typeof STEPS)[number]

export const getStepLabel = (step: RequestStep) =>
  step === "check" ? "Dernière vérification" : `Question ${STEPS.indexOf(step) + 1} sur ${STEPS.length - 1}`

export const MIN_AGE = 18
/** A contract that lowers the tax has to start before this birthday */
const MAX_AGE = 65

function ageOn(day: Date, birthDate: string): number {
  const [year, month, date] = birthDate.split("-").map(Number)
  const hadBirthday = day.getMonth() + 1 > month || (day.getMonth() + 1 === month && day.getDate() >= date)
  return day.getFullYear() - year - (hadBirthday ? 0 : 1)
}

function isRealDate(value: string): boolean {
  const date = new Date(`${value}T00:00:00Z`)
  return /^\d{4}-\d{2}-\d{2}$/.test(value) && !Number.isNaN(date.getTime()) && date.toISOString().startsWith(value)
}

/** The first answer that is missing or wrong, for the browser and the server alike */
export function findProblem(
  request: Partial<InsuranceRequest>,
  today = new Date(),
): { step: RequestStep; message: string } | null {
  const { wish, birthDate = "", name = "", phone = "", email = "", contactBy = "phone", product, hasContract } = request
  if (!wish) return { step: "wish", message: "Choisissez une réponse pour continuer." }
  if (!birthDate) return { step: "birth", message: "Choisissez le jour, le mois et l'année." }
  if (!isRealDate(birthDate)) return { step: "birth", message: "Cette date n'existe pas. Vérifiez le jour et le mois." }
  const age = ageOn(today, birthDate)
  if (age < MIN_AGE || age > 110) return { step: "birth", message: "Vérifiez votre date de naissance : il faut avoir 18 ans." }
  if (age >= MAX_AGE && !(product === "pension" && hasContract)) {
    return { step: "birth", message: "Ce contrat se commence entre 18 et 64 ans." }
  }
  if (name.trim().length < 2) return { step: "contact", message: "Ajoutez votre prénom et votre nom." }
  const digits = phone.replace(/\D/g, "").length
  if (contactBy === "phone" && (!/^\+?[\d\s./()-]+$/.test(phone.trim()) || digits < 8 || digits > 15)) {
    return { step: "contact", message: "Vérifiez votre numéro de téléphone." }
  }
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
    return { step: "contact", message: "Vérifiez votre adresse e-mail." }
  }
  return null
}

const isKey = <T extends object>(options: T, value: unknown): value is keyof T & string =>
  typeof value === "string" && Object.hasOwn(options, value)

/** Reads what the browser sent. Null when it is not a complete request. */
export function parseRequest(body: unknown, today = new Date()): InsuranceRequest | null {
  if (typeof body !== "object" || body === null) return null
  const { product, year, people, amount, hasContract, rhythm, wish, birthDate, name, phone, email, callTime, contactBy } = body as Record<
    string,
    unknown
  >
  if (!isKey(PRODUCT_NAMES, product) || !isKey(RHYTHMS, rhythm) || !isKey(WISHES, wish) || !isKey(CALL_TIMES, callTime) || !isKey(CONTACT_WAYS, contactBy)) {
    return null
  }
  // A request of last year can still be changed
  if (typeof year !== "number" || Math.abs(year - today.getFullYear()) > 1) return null
  if ((people !== 1 && people !== 2) || typeof hasContract !== "boolean") return null
  if (amount !== null && !(typeof amount === "number" && amount > 0 && amount < 100_000)) return null
  if (typeof birthDate !== "string" || typeof name !== "string" || typeof phone !== "string" || typeof email !== "string") {
    return null
  }
  if (name.trim().length > 120 || phone.trim().length > 25 || email.trim().length > 320) return null
  const request = {
    product,
    year,
    people,
    amount,
    hasContract,
    rhythm,
    wish,
    birthDate,
    name: name.trim(),
    contactBy,
    // Nothing that the partner does not need
    phone: contactBy === "phone" ? phone.trim() : "",
    email: email.trim(),
    callTime,
  } satisfies InsuranceRequest
  return findProblem(request, today) ? null : request
}

export const REQUEST_URL = `${INSURANCE_URL}/demande`

const CHANGE = "modifier"
/** One question of the saved request. The answer is saved right away. */
export const buildChangeUrl = (step: RequestStep) => `${REQUEST_URL}?${CHANGE}=${step}`
/** The question to change, or null for a new request */
export const readChange = (params: URLSearchParams): RequestStep | null =>
  STEPS.find((step) => step !== "check" && step === params.get(CHANGE)) ?? null

/** The page about insurance, with the details of the request open */
export const REQUEST_DETAILS_URL = `${INSURANCE_URL}?demande=ouverte`

/** The questions for an offer. `amount` is the choice made on the page before, for each person. */
export function buildRequestUrl(product: InsuranceProduct, amount?: number): string {
  const params = new URLSearchParams({ produit: product, ...(amount !== undefined && { montant: String(amount) }) })
  return `${REQUEST_URL}?${params}`
}
