import type { WizardAnswers } from "@/lib/wizard/answers"

/*
 * Adds up what someone gained by selling investments. The tax exists since income 2026. Someone's own bank
 * only sees its own sales, without the losses and the exempt part: here everything comes together.
 * Rules: law of 2026 on the tax on capital gains, explained in circular 2026/C/74.
 */

export const GAIN_KINDS = ["bank", "abroad", "crypto", "gold", "life"] as const
export type GainKind = (typeof GAIN_KINDS)[number]
export type GainOwner = "you" | "partner"

/** Totals of a statement of one bank, broker or platform */
export interface Statement {
  up?: number
  down?: number
  held?: number
  /** The kept copy, to open it again */
  fileId?: string
}

/** One sale, when there is no statement with the gain */
export interface Sale {
  /** Bought before 2026: only the gain since 31 December 2025 counts */
  isOld: boolean
  price?: number
  /** On 31 December 2025, or the purchase price of something newer */
  value?: number
  /** A higher purchase price from before 2026 */
  paid?: number
}

export interface Holding {
  isKnown?: boolean
  statements: Statement[]
  sales: Sale[]
  /** Tax the bank withheld on these sales */
  held?: number
}

/** What was typed stays with the simulation, so it can be changed later */
export interface GainDetails {
  chosen: GainKind[]
  holdings: Partial<Record<GainKind, Holding>>
  /** The amounts of the declaration follow this calculation */
  isUsed: boolean
}

export type AllGainDetails = Partial<Record<GainOwner, GainDetails>>

interface KindInfo {
  label: string
  description: string
  /** Belgian banks and insurers withhold the tax themselves */
  isWithheld?: boolean
  /** Most people have a statement with the gain */
  isKnown: boolean
  info: string
}

export const KINDS: Record<GainKind, KindInfo> = {
  bank: {
    label: "Banque ou courtier belge",
    description: "Actions, fonds, ETF, obligations",
    isWithheld: true,
    isKnown: true,
    info: "Depuis le 1er juin 2026, votre banque retient 10\u00A0% sur chaque gain, sauf si vous avez demandé de ne rien retenir. De janvier à mai 2026, rien n'était retenu à la vente : regardez sur votre relevé si l'impôt a été payé ensuite. Elle ne compte ni la partie exonérée, ni vos pertes. Son relevé annuel donne les montants. Une participation de 20\u00A0% ou plus dans une société suit d'autres règles : elle n'est pas encore comprise.",
  },
  abroad: {
    label: "Courtier étranger",
    description: "Aucun impôt belge retenu",
    isKnown: true,
    info: "Le courtier ne retient pas l'impôt belge : c'est à vous de déclarer le gain. Convertissez en euros au cours du jour de l'achat et du jour de la vente.",
  },
  crypto: {
    label: "Crypto-monnaies",
    description: "Bitcoin, Ether et autres",
    isKnown: false,
    info: "Échanger une crypto contre une autre, ou payer avec, compte aussi comme une vente. Un transfert entre vos propres portefeuilles ne compte pas.",
  },
  gold: {
    label: "Or d'investissement",
    description: "Lingots et pièces",
    isKnown: false,
    info: "Seulement l'or d'investissement. Les bijoux ne comptent pas.",
  },
  life: {
    label: "Assurance-placement",
    description: "Branche 21 ou 23",
    isWithheld: true,
    isKnown: true,
    info: "Votre épargne pension et votre assurance-groupe ne sont pas concernées.",
  },
}

export const emptyGains: GainDetails = { chosen: [], holdings: {}, isUsed: false }
export const newSale: Sale = { isOld: true }

const cents = (amount: number) => Math.round(amount * 100) / 100

export const gainsOf = (answers: WizardAnswers, owner: GainOwner) => answers.gainDetails[owner] ?? emptyGains

/** With at least one empty statement and one empty sale to fill in */
export function holdingOf(details: GainDetails, kind: GainKind) {
  const { isKnown = KINDS[kind].isKnown, statements = [], sales = [], held } = details.holdings[kind] ?? {}
  return {
    isKnown,
    held,
    statements: statements.length ? statements : [{}],
    sales: sales.length ? sales : [newSale],
  }
}

/**
 * The gain of one sale, negative for a loss. Until the end of 2030, a purchase price above the value on
 * 31 December 2025 can lower the gain. It never makes a loss. Null until the sale is complete.
 */
export function gainOfSale({ isOld, price, value, paid }: Sale): number | null {
  if (price === undefined || !value) return null
  const gain = cents(price - value)
  return isOld && gain > 0 && paid !== undefined && paid > value ? Math.max(0, cents(price - paid)) : gain
}

export const gainOfStatement = ({ up = 0, down = 0 }: Statement): number | null =>
  up > 0 || down > 0 ? cents(up - down) : null

interface Counted {
  up: number
  down: number
  held: number
  isComplete: boolean
}

function countHolding(details: GainDetails, kind: GainKind): Counted {
  const { isKnown, statements, sales, held = 0 } = holdingOf(details, kind)
  const gains = isKnown ? statements.map(gainOfStatement) : sales.map(gainOfSale)
  const sum = (amounts: (number | undefined)[]) => cents(amounts.reduce<number>((all, amount) => all + (amount ?? 0), 0))
  const withheld = isKnown ? sum(statements.map((statement) => statement.held)) : held
  return {
    up: isKnown ? sum(statements.map(({ up }) => up)) : sum(gains.map((gain) => Math.max(0, gain ?? 0))),
    down: isKnown ? sum(statements.map(({ down }) => down)) : sum(gains.map((gain) => Math.max(0, -(gain ?? 0)))),
    held: KINDS[kind].isWithheld ? withheld : 0,
    isComplete: gains.every((gain) => gain !== null),
  }
}

export const isHoldingComplete = (details: GainDetails, kind: GainKind) => countHolding(details, kind).isComplete

export interface GainTotals {
  up: number
  down: number
  /** Below zero when there are more losses */
  net: number
  held: number
}

export function countGains(details: GainDetails): GainTotals {
  const counted = details.chosen.map((kind) => countHolding(details, kind))
  const sum = (of: (one: Counted) => number) => cents(counted.reduce((all, one) => all + of(one), 0))
  const [up, down] = [sum((one) => one.up), sum((one) => one.down)]
  return { up, down, net: cents(up - down), held: sum((one) => one.held) }
}

/** The tax on this gain, and what comes back. Below zero when there is tax left to pay. */
export function taxGains({ net, held }: Pick<GainTotals, "net" | "held">, exempt: number, rate: number) {
  const taxed = Math.max(0, cents(net - exempt))
  const tax = cents(taxed * rate)
  return { free: Math.min(exempt, Math.max(0, net)), taxed, tax, back: cents(held - tax) }
}

/** The two amounts of the declaration. A year with more losses than gains counts as no gain at all. */
function amountsFor(details: GainDetails) {
  const { up, down, net, held } = countGains(details)
  const isStarted = up > 0 || down > 0 || details.chosen.some((kind) => isHoldingComplete(details, kind))
  return { capitalGains: isStarted ? Math.max(0, net) : undefined, capitalGainsTaxWithheld: held || undefined }
}

const withAmounts = (answers: WizardAnswers, owner: GainOwner, details: GainDetails): WizardAnswers => ({
  ...answers,
  gainDetails: { ...answers.gainDetails, [owner]: details },
  ...(details.isUsed ? { [owner]: { ...answers[owner], ...amountsFor(details) } } : {}),
})

/** Whether the amounts of the declaration come from this calculation, and were not typed */
export function isGainsUsed(answers: WizardAnswers, owner: GainOwner): boolean {
  const details = gainsOf(answers, owner)
  const { capitalGains, capitalGainsTaxWithheld } = amountsFor(details)
  return (
    details.isUsed &&
    details.chosen.length > 0 &&
    answers[owner].capitalGains === capitalGains &&
    answers[owner].capitalGainsTaxWithheld === capitalGainsTaxWithheld
  )
}

export const applyGains = (answers: WizardAnswers, owner: GainOwner) =>
  withAmounts(answers, owner, { ...gainsOf(answers, owner), isUsed: true })

/** What was typed changed. Amounts that came from the calculation follow. */
export const changeGains = (
  answers: WizardAnswers,
  owner: GainOwner,
  change: (details: GainDetails) => GainDetails,
): WizardAnswers =>
  withAmounts(answers, owner, { ...change(gainsOf(answers, owner)), isUsed: isGainsUsed(answers, owner) })

export const changeHolding = (details: GainDetails, kind: GainKind, change: Partial<Holding>): GainDetails => ({
  ...details,
  holdings: { ...details.holdings, [kind]: { ...holdingOf(details, kind), ...change } },
})

/** The same document was already in the account: every statement points to that copy */
export const replaceStatementFile = (all: AllGainDetails, from: string, to: string): AllGainDetails =>
  mapHoldings(all, (holding) => ({
    ...holding,
    statements: holding.statements.map((statement) =>
      statement.fileId === from ? { ...statement, fileId: to } : statement,
    ),
  }))

const mapHoldings = (all: AllGainDetails, change: (holding: Holding) => Holding): AllGainDetails =>
  Object.fromEntries(
    Object.entries(all).map(([owner, details]) => [
      owner,
      {
        ...details,
        holdings: Object.fromEntries(Object.entries(details.holdings).map(([kind, one]) => [kind, change(one)])),
      },
    ]),
  )

const MAX_ROWS = 200
const FILE_ID = /^[\da-f]{8}(?:-[\da-f]{4}){3}-[\da-f]{12}$/i

/** Gains received from a browser. Anything that does not belong here is left out. */
export function readGainDetails(value: unknown): AllGainDetails {
  const isObject = (item: unknown): item is Record<string, unknown> =>
    typeof item === "object" && item !== null && !Array.isArray(item)
  const amounts = (item: Record<string, unknown>, keys: string[]) =>
    Object.fromEntries(
      keys.flatMap((key) => {
        const amount = item[key]
        return typeof amount === "number" && Number.isFinite(amount) && amount >= 0 && amount < 1e9 ? [[key, amount]] : []
      }),
    )
  const rows = (item: unknown) => (Array.isArray(item) ? item.filter(isObject).slice(0, MAX_ROWS) : [])
  const read: AllGainDetails = {}
  if (!isObject(value)) return read
  for (const owner of ["you", "partner"] as const) {
    const details = value[owner]
    if (!isObject(details) || !Array.isArray(details.chosen)) continue
    const { chosen, holdings } = details
    read[owner] = {
      chosen: GAIN_KINDS.filter((kind) => chosen.includes(kind)),
      holdings: Object.fromEntries(
        GAIN_KINDS.flatMap((kind) => {
          const one = isObject(holdings) ? holdings[kind] : undefined
          if (!isObject(one)) return []
          const holding: Holding = {
            ...(typeof one.isKnown === "boolean" ? { isKnown: one.isKnown } : {}),
            ...amounts(one, ["held"]),
            statements: rows(one.statements).map((row) => ({
              ...amounts(row, ["up", "down", "held"]),
              ...(typeof row.fileId === "string" && FILE_ID.test(row.fileId) ? { fileId: row.fileId } : {}),
            })),
            sales: rows(one.sales).map((row) => ({
              isOld: row.isOld !== false,
              ...amounts(row, ["price", "value", "paid"]),
            })),
          }
          return [[kind, holding]]
        }),
      ),
      isUsed: details.isUsed === true,
    }
  }
  return read
}
