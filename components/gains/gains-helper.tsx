"use client"

import { useState, type ReactNode } from "react"
import { Bitcoin, Check, ChevronDown, Coins, Globe, Landmark, ShieldCheck, type LucideIcon } from "lucide-react"
import { StatementFields } from "@/components/gains/statement-fields"
import { changeAnswers, useGains, useStatementFiles, type StatementFiles } from "@/components/gains/use-gains"
import { Button } from "@/components/ui/button"
import { AmountInput } from "@/components/wizard/amount-input"
import { HELPER_HEADING as HEADING, HelperWindow } from "@/components/wizard/helper-window"
import { InfoTip } from "@/components/wizard/info-tip"
import { TopicCard } from "@/components/wizard/topic-card"
import { linkPaper } from "@/lib/dashboard-items"
import { formatMoney } from "@/lib/formatMoney"
import { cn } from "@/lib/utils"
import {
  applyGains,
  changeGains,
  changeHolding,
  GAIN_KINDS,
  gainOfSale,
  gainOfStatement,
  holdingOf,
  isGainsUsed,
  isHoldingComplete,
  KINDS,
  newSale,
  type GainDetails,
  type GainKind,
  type GainOwner,
  type GainTotals,
  type Holding,
  type Sale,
  type Statement,
} from "@/lib/wizard/gains"

const ICONS: Record<GainKind, LucideIcon> = {
  bank: Landmark,
  abroad: Globe,
  crypto: Bitcoin,
  gold: Coins,
  life: ShieldCheck,
}

const STEPS = ["choose", "amounts", "result"] as const
export type GainsStep = (typeof STEPS)[number]

const CARD = "rounded-2xl border border-border bg-card shadow-sm"
/** An unused exempt part goes to the next year for this amount at most. Circular 2026/C/74. */
const CARRIED_OVER = 1_000

type Tax = NonNullable<ReturnType<ReturnType<typeof useGains>["tax"]>>

interface GainsHelperProps {
  owner: GainOwner
  /** Whose investments, for a couple */
  name: string | null
  firstStep: GainsStep
  onClose: () => void
}

/** Adds up the sold investments in three steps. Every answer is kept at once, so it can be closed at any time. */
export function GainsHelper({ owner, name, firstStep, onClose }: GainsHelperProps) {
  const { answers, details, totals, tax: taxOf, incomeYear } = useGains(owner)
  const files = useStatementFiles(answers, incomeYear)
  const [step, setStep] = useState<GainsStep>(firstStep)
  /** Asked for the next step: from then on, what is missing is shown */
  const [isChecked, setIsChecked] = useState(false)

  const tax = taxOf(totals)
  const chosen = GAIN_KINDS.filter((kind) => details.chosen.includes(kind))
  const unfinished = chosen.filter((kind) => !isHoldingComplete(details, kind))

  const change = (update: (details: GainDetails) => GainDetails) =>
    changeAnswers((all) => changeGains(all, owner, update))
  const toggle = (kind: GainKind) =>
    change((all) => ({
      ...all,
      chosen: all.chosen.includes(kind) ? all.chosen.filter((other) => other !== kind) : [...all.chosen, kind],
    }))
  const setHolding = (kind: GainKind, update: (holding: Holding) => Partial<Holding>) =>
    changeAnswers((all) => {
      const next = changeGains(all, owner, (one) => changeHolding(one, kind, update(holdingOf(one, kind))))
      // The documents of the declaration are the statements that are still here
      const idsOf = (one: typeof all) =>
        Object.values(one.gainDetails).flatMap(({ holdings }) =>
          Object.values(holdings).flatMap(({ statements }) => statements.flatMap(({ fileId }) => fileId ?? [])),
        )
      const [before, now] = [idsOf(all), idsOf(next)]
      const removed = before.filter((id) => !now.includes(id))
      const kept = {
        ...next,
        keptDocuments: {
          ...next.keptDocuments,
          ...(removed.length ? { gains: next.keptDocuments.gains?.filter((id) => !removed.includes(id)) ?? [] } : {}),
        },
      }
      return now.filter((id) => !before.includes(id)).reduce((linked, id) => linkPaper(linked, "gains", id), kept)
    })

  const goTo = (next: GainsStep) => {
    const isBlocked = (next !== "choose" && !chosen.length) || (next === "result" && unfinished.length > 0)
    setIsChecked(isBlocked)
    if (!isBlocked) setStep(next)
  }
  const stepIndex = STEPS.indexOf(step)

  return (
    <HelperWindow
      title="Vos placements vendus"
      name={name}
      steps={["Vos placements", "Vos ventes", "Résultat"]}
      stepIndex={stepIndex}
      aside={step === "amounts" && tax && <Counter totals={totals} tax={tax} />}
      summary={step === "amounts" ? { label: "Votre gain", amount: gainText(totals.net) } : undefined}
      warning={
        !isChecked
          ? null
          : !chosen.length
            ? "Choisissez au moins un placement."
            : step === "amounts" && unfinished.length
              ? `Complétez ou retirez : ${unfinished.map((kind) => KINDS[kind].label).join(", ")}.`
              : null
      }
      nextLabel={
        step === "choose"
          ? "Suivant"
          : step === "amounts"
            ? "Voir le résultat"
            : isGainsUsed(answers, owner)
              ? "Terminer"
              : "Ajouter à ma déclaration"
      }
      onNext={() => {
        if (step !== "result") return goTo(STEPS[stepIndex + 1])
        changeAnswers((all) => applyGains(all, owner))
        onClose()
      }}
      onBack={() => (step === "choose" ? onClose() : goTo(STEPS[stepIndex - 1]))}
      onClose={onClose}
    >
      {step === "choose" && (
        <>
          <div>
            <h2 className={cn(HEADING, "text-2xl sm:text-3xl")}>
              {`${name === "Partenaire" ? "Qu'a vendu votre partenaire" : "Qu'avez-vous vendu"} en ${incomeYear}\u00A0?`}
            </h2>
            <p className="mt-2 text-muted-foreground">
              Choisissez tout ce qui vous concerne. Un placement que vous gardez ne compte pas.
            </p>
          </div>
          <div className="grid gap-3 sm:grid-cols-2">
            {GAIN_KINDS.map((kind) => (
              <TopicCard
                key={kind}
                icon={ICONS[kind]}
                label={KINDS[kind].label}
                description={KINDS[kind].description}
                isOn={details.chosen.includes(kind)}
                onToggle={() => toggle(kind)}
              />
            ))}
          </div>
        </>
      )}

      {step === "amounts" && (
        <>
          <div>
            <h2 className={cn(HEADING, "text-2xl sm:text-3xl")}>
              {name === "Partenaire" ? "Combien votre partenaire a-t-il gagné\u00A0?" : "Combien avez-vous gagné\u00A0?"}
            </h2>
            {name && (
              <p className="mt-2 text-muted-foreground">
                Avec un compte commun, indiquez la moitié pour chacun : chaque personne a sa propre partie exonérée.
              </p>
            )}
          </div>
          {chosen.map((kind) => (
            <HoldingSection
              key={kind}
              kind={kind}
              details={details}
              files={files}
              incomeYear={incomeYear}
              isChecked={isChecked}
              onChange={(update) => setHolding(kind, update)}
              onRemove={() => toggle(kind)}
            />
          ))}
          <Button type="button" variant="outline" onClick={() => goTo("choose")}>
            Ajouter un autre placement
          </Button>
        </>
      )}

      {step === "result" && tax && (
        <Result totals={totals} tax={tax} incomeYear={incomeYear} isAbroad={chosen.includes("abroad")} />
      )}
    </HelperWindow>
  )
}

const gainText = (net: number) => (net < 0 ? `− ${formatMoney(-net)}` : formatMoney(net))

interface HoldingSectionProps {
  kind: GainKind
  details: GainDetails
  files: StatementFiles
  incomeYear: number
  isChecked: boolean
  onChange: (update: (holding: Holding) => Partial<Holding>) => void
  onRemove: () => void
}

/** The sales of one kind of investment: from a statement, or one by one */
function HoldingSection({ kind, details, files, incomeYear, isChecked, onChange, onRemove }: HoldingSectionProps) {
  const Icon = ICONS[kind]
  const { label, info, isWithheld = false } = KINDS[kind]
  const { isKnown, statements, sales, held } = holdingOf(details, kind)

  const changeStatement = (index: number, change: Partial<Statement>) =>
    onChange((all) => ({ statements: all.statements.map((one, i) => (i === index ? { ...one, ...change } : one)) }))
  const changeSale = (index: number, change: Partial<Sale>) =>
    onChange((all) => ({ sales: all.sales.map((one, i) => (i === index ? { ...one, ...change } : one)) }))

  return (
    <section className={cn(CARD, "p-5")}>
      <div className="flex items-center gap-3">
        <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-accent/15 text-primary">
          <Icon className="h-5 w-5" aria-hidden />
        </span>
        <h3 className={cn(HEADING, "min-w-0 text-lg")}>{label}</h3>
        <InfoTip term={label} text={info} />
        <TextButton label={`Retirer : ${label}`} onClick={onRemove}>
          Retirer
        </TextButton>
      </div>
      <Pills
        question="Avez-vous un relevé avec le gain&nbsp;?"
        options={[
          { value: true, label: "Oui" },
          { value: false, label: "Non, à calculer" },
        ]}
        value={isKnown}
        onChange={(value) => onChange(() => ({ isKnown: value }))}
      />
      {isKnown && !isWithheld && (
        <p className="mt-3 text-sm text-muted-foreground">
          Acheté avant 2026 ? Votre gain commence à la valeur du 31 décembre 2025. Si votre relevé part du prix
          d&apos;achat, choisissez « Non, à calculer ».
        </p>
      )}

      <div className="mt-5 space-y-5">
        {isKnown
          ? statements.map((statement, index) => (
              <Row
                key={index}
                title={statements.length > 1 ? `Relevé ${index + 1}` : null}
                gain={gainOfStatement(statement)}
                onRemove={() => onChange((all) => ({ statements: all.statements.filter((_, i) => i !== index) }))}
              >
                <StatementFields
                  label={statements.length > 1 ? `${label} ${index + 1}` : label}
                  statement={statement}
                  files={files}
                  incomeYear={incomeYear}
                  isWithheld={isWithheld}
                  isMissing={isChecked && gainOfStatement(statement) === null}
                  onChange={(change) => changeStatement(index, change)}
                />
              </Row>
            ))
          : sales.map((sale, index) => (
              <Row
                key={index}
                title={sales.length > 1 ? `Vente ${index + 1}` : null}
                gain={gainOfSale(sale)}
                onRemove={() => onChange((all) => ({ sales: all.sales.filter((_, i) => i !== index) }))}
              >
                <SaleFields
                  label={sales.length > 1 ? `${label} ${index + 1}` : label}
                  sale={sale}
                  isChecked={isChecked}
                  onChange={(change) => changeSale(index, change)}
                />
              </Row>
            ))}
      </div>
      <Button
        type="button"
        variant="outline"
        size="sm"
        className="mt-5"
        onClick={() =>
          onChange((all) => (isKnown ? { statements: [...all.statements, {}] } : { sales: [...all.sales, newSale] }))
        }
      >
        {isKnown ? "Ajouter un autre relevé" : "Ajouter une vente"}
      </Button>
      {!isKnown && isWithheld && (
        <div className="mt-5 border-t border-border pt-5">
          <Amount
            label={label}
            name="Impôt déjà retenu sur ces ventes"
            isOptional
            value={held}
            onChange={(value) => onChange(() => ({ held: value }))}
          />
        </div>
      )}
    </section>
  )
}

interface RowProps {
  title: string | null
  gain: number | null
  onRemove: () => void
  children: ReactNode
}

/** One statement or one sale, with its gain */
const Row = ({ title, gain, onRemove, children }: RowProps) => (
  <div className={cn(title && "rounded-xl border border-border p-4")}>
    {title && (
      <div className="mb-3 flex items-center justify-between gap-3">
        <h4 className="font-semibold text-foreground">{title}</h4>
        <TextButton label={`Retirer : ${title}`} onClick={onRemove}>
          Retirer
        </TextButton>
      </div>
    )}
    {children}
    <p className="mt-5 flex items-baseline justify-between gap-4 border-t border-border pt-4 text-sm">
      {gain === null ? (
        <span className="font-semibold text-amber-800">À compléter</span>
      ) : (
        <>
          <span className="text-muted-foreground">{gain < 0 ? "Perte" : "Gain"}</span>
          <strong className="text-lg text-amount">{formatMoney(Math.abs(gain))}</strong>
        </>
      )}
    </p>
  </div>
)

const TextButton = ({ label, onClick, children }: { label: string; onClick: () => void; children: string }) => (
  <button
    type="button"
    aria-label={label}
    onClick={onClick}
    className="ml-auto min-h-11 shrink-0 text-sm font-medium text-foreground underline-offset-4 hover:underline"
  >
    {children}
  </button>
)

interface PillsProps {
  question: string
  options: { value: boolean; label: string }[]
  value: boolean
  onChange: (value: boolean) => void
}

const Pills = ({ question, options, value, onChange }: PillsProps) => (
  <div role="group" aria-label={question} className="mt-4">
    <p className="text-sm font-medium text-foreground">{question}</p>
    <div className="mt-2 flex flex-wrap gap-2">
      {options.map((option) => (
        <button
          key={option.label}
          type="button"
          aria-pressed={value === option.value}
          onClick={() => onChange(option.value)}
          className={cn(
            "min-h-11 rounded-lg border px-4 text-sm font-semibold transition-colors",
            value === option.value
              ? "border-primary bg-primary text-primary-foreground"
              : "border-border bg-card text-foreground hover:border-primary/40",
          )}
        >
          {option.label}
        </button>
      ))}
    </div>
  </div>
)

interface AmountProps {
  /** Of the investment, for a screen reader */
  label: string
  name: string
  isOptional?: boolean
  isMissing?: boolean
  value: number | undefined
  onChange: (value: number | undefined) => void
}

const Amount = ({ label, name, isOptional, isMissing, value, onChange }: AmountProps) => (
  <div>
    <p className="mb-1.5 text-sm font-medium text-foreground">
      {name}
      {isOptional && <span className="font-normal text-muted-foreground"> (facultatif)</span>}
    </p>
    <AmountInput value={value} onChange={onChange} isMissing={isMissing} aria-label={`${label}, ${name}`} />
  </div>
)

interface SaleFieldsProps {
  label: string
  sale: Sale
  isChecked: boolean
  onChange: (change: Partial<Sale>) => void
}

function SaleFields({ label, sale, isChecked, onChange }: SaleFieldsProps) {
  const [isOpen, setIsOpen] = useState(false)
  const showPaid = isOpen || sale.paid !== undefined
  return (
    <div className="space-y-4">
      <Pills
        question="Quand l'aviez-vous acheté&nbsp;?"
        options={[
          { value: true, label: "Avant 2026" },
          { value: false, label: "Depuis 2026" },
        ]}
        value={sale.isOld}
        onChange={(isOld) => onChange({ isOld })}
      />
      <div className="grid items-end gap-x-6 gap-y-4 sm:grid-cols-2">
        <Amount
          label={label}
          name="Vendu pour"
          value={sale.price}
          isMissing={isChecked && sale.price === undefined}
          onChange={(price) => onChange({ price })}
        />
        <Amount
          label={label}
          name={sale.isOld ? "Valeur au 31 décembre 2025" : "Prix d'achat"}
          value={sale.value}
          isMissing={isChecked && !sale.value}
          onChange={(value) => onChange({ value })}
        />
      </div>
      {sale.isOld && (
        <div>
          <button
            type="button"
            aria-expanded={showPaid}
            onClick={() => setIsOpen(!isOpen)}
            className="inline-flex min-h-11 items-center gap-1.5 text-sm font-medium text-foreground"
          >
            Vous l&apos;aviez payé plus cher ?
            <ChevronDown className={showPaid ? "h-4 w-4 rotate-180" : "h-4 w-4"} aria-hidden />
          </button>
          {showPaid && (
            <div className="mt-1 space-y-2">
              <Amount
                label={label}
                name="Prix d'achat"
                isOptional
                value={sale.paid}
                onChange={(paid) => {
                  // Stays open while the amount is cleared to type another one
                  setIsOpen(true)
                  onChange({ paid })
                }}
              />
              <p className="text-sm text-muted-foreground">
                Avec une preuve, ce prix plus élevé baisse votre gain. Possible pour les ventes jusqu&apos;à fin 2030.
              </p>
            </div>
          )}
        </div>
      )}
    </div>
  )
}

/** The gain so far, and how much of it is exempt */
function Counter({ totals: { up, down, net, held }, tax: { exempt, taxed, tax } }: { totals: GainTotals; tax: Tax }) {
  const shown = Math.max(0, net)
  const scale = Math.max(exempt * 1.35, shown * 1.1)
  return (
    <section aria-live="polite" className={cn(CARD, "p-6")}>
      <h3 className="text-sm font-medium text-muted-foreground">Votre gain de l&apos;année</h3>
      <p className="mt-1 font-[family-name:var(--font-heading)] text-3xl font-extrabold tracking-tight text-amount">
        {formatMoney(shown)}
      </p>
      {down > 0 && (
        <p className="mt-1 text-sm text-muted-foreground">
          {formatMoney(up)} de gains, moins {formatMoney(down)} de pertes
        </p>
      )}
      <div className="mt-5">
        <p className="mb-2 text-sm font-medium text-foreground">Exonéré jusqu&apos;à {formatMoney(exempt)}</p>
        <div className="relative h-3 rounded-full bg-border">
          <span
            className="absolute inset-y-0 left-0 rounded-full bg-primary transition-[width] motion-reduce:transition-none"
            style={{ width: `${(shown / scale) * 100}%` }}
          />
          <span className="absolute -inset-y-1.5 w-0.5 bg-foreground" style={{ left: `${(exempt / scale) * 100}%` }} />
        </div>
      </div>
      <p className="mt-4 text-sm text-foreground">
        {up === 0 && down === 0
          ? "Cette première partie n'est pas imposée, pour chaque personne."
          : net <= 0
            ? "Pas de gain cette année, donc pas d'impôt."
            : taxed === 0
              ? `Tout est exonéré.${held > 0 ? ` Vous récupérez les ${formatMoney(held)} retenus.` : ""}`
              : `${formatMoney(taxed)} dépassent la partie exonérée. Impôt : ${formatMoney(tax)}.`}
      </p>
    </section>
  )
}

/** What the result means in a few words, also on the card in the questionnaire */
export function describeResult({ tax, back }: Pick<Tax, "tax" | "back">, held: number) {
  if (back >= 0.5) {
    return { title: "Votre banque a trop retenu", amount: formatMoney(back), text: "à récupérer avec votre déclaration" }
  }
  if (back <= -0.5) {
    return { title: "Une partie de votre gain est imposée", amount: formatMoney(-back), text: "d'impôt à payer avec votre déclaration" }
  }
  return held > 0 && tax > 0
    ? { title: "La retenue de votre banque est juste", amount: formatMoney(0), text: "à payer en plus" }
    : { title: "Votre gain n'est pas imposé", amount: formatMoney(0), text: "d'impôt sur vos ventes" }
}

interface ResultProps {
  totals: GainTotals
  tax: Tax
  incomeYear: number
  /** Sold with a foreign broker, that may leave the stock exchange tax to the person */
  isAbroad: boolean
}

function Result({ totals, tax, incomeYear, isAbroad }: ResultProps) {
  const { up, down, net, held } = totals
  const { free, taxed, exempt, rate } = tax
  const { title, amount, text } = describeResult(tax, held)
  const percent = `${Math.round(rate * 100)} %`
  const bars =
    held > 0
      ? [
          { name: "Retenu par votre banque", value: held, isMain: false },
          { name: "Votre impôt réel", value: tax.tax, isMain: true },
        ]
      : [
          { name: "Gain exonéré", value: free, isMain: true },
          { name: `Gain imposé à ${percent}`, value: taxed, isMain: false },
        ]
  const scale = Math.max(...bars.map(({ value }) => value), 1)
  const left = exempt - Math.max(0, net)
  const lines = [
    { label: "Vos gains", amount: formatMoney(up) },
    ...(down > 0
      ? [{ label: "Vos pertes", how: "Elles baissent les gains de la même année", amount: `− ${formatMoney(down)}` }]
      : []),
    { label: "Partie exonérée", how: `${formatMoney(exempt)} par personne en ${incomeYear}`, amount: `− ${formatMoney(free)}` },
    { label: "Gain imposé", amount: formatMoney(taxed) },
    { label: "Impôt", how: `${percent} du gain imposé`, amount: formatMoney(tax.tax) },
    ...(held > 0 ? [{ label: "Déjà retenu", amount: `− ${formatMoney(held)}` }] : []),
  ]
  return (
    <>
      <section className={cn(CARD, "space-y-6 p-5 sm:p-7")}>
        <div>
          <h2 className={cn(HEADING, "text-2xl sm:text-3xl")}>{title}</h2>
          <p className="mt-2 font-[family-name:var(--font-heading)] text-4xl font-extrabold tracking-tight text-amount sm:text-5xl">
            {amount}
          </p>
          <p className="mt-1 text-foreground">{text}</p>
        </div>
        <div className="space-y-4">
          {bars.map(({ name, value, isMain }) => (
            <div key={name}>
              <p className={cn("flex justify-between gap-4 text-sm text-foreground", isMain && "font-semibold")}>
                {name}
                <span className="shrink-0">{formatMoney(value)}</span>
              </p>
              <span
                aria-hidden
                className={cn("mt-1.5 block h-4 min-w-1 rounded-md", isMain ? "bg-primary" : "bg-primary/25")}
                style={{ width: `${(value / scale) * 100}%` }}
              />
            </div>
          ))}
        </div>
      </section>

      <section className={cn(CARD, "p-5 sm:p-7")}>
        <h3 className={cn(HEADING, "text-lg")}>Le calcul</h3>
        <ul className="mt-3 divide-y divide-border">
          {lines.map(({ label, how, amount: value }) => (
            <li key={label} className="flex items-baseline justify-between gap-4 py-3">
              <span className="min-w-0 text-foreground">
                {label}
                {how && <span className="block text-sm text-muted-foreground">{how}</span>}
              </span>
              <strong className="shrink-0">{value}</strong>
            </li>
          ))}
        </ul>
      </section>

      {isAbroad && <ExchangeTax />}

      {/* Only as long as something can still be sold in that year */}
      {left > 0 && new Date().getFullYear() === incomeYear && (
        <section className={cn(CARD, "p-5 sm:p-7")}>
          <h3 className={cn(HEADING, "flex items-center gap-2 text-lg")}>
            <Check className="h-5 w-5 text-primary" aria-hidden />
            Encore {formatMoney(left)} exonérés en {incomeYear}
          </h3>
          <p className="mt-2 text-muted-foreground">
            Un gain réalisé avant le 31 décembre {incomeYear} peut encore en profiter. Si vous ne l&apos;utilisez pas,{" "}
            {formatMoney(CARRIED_OVER)} au maximum passent à l&apos;année suivante.
          </p>
        </section>
      )}

      <section className={cn(CARD, "p-5 sm:p-7")}>
        <h3 className={cn(HEADING, "text-lg")}>Gardez vos preuves</h3>
        <ul className="mt-3 list-disc space-y-1.5 pl-5 text-foreground marker:text-primary">
          <li>Le relevé annuel de votre banque ou plateforme</li>
          <li>La valeur de vos placements au 31 décembre 2025</li>
          <li>Les preuves d&apos;achat</li>
        </ul>
        <p className="mt-3 text-sm text-muted-foreground">Les frais et la taxe boursière ne baissent pas le gain.</p>
      </section>
    </>
  )
}

/** Another tax, outside the yearly declaration. Explained, not calculated. */
const ExchangeTax = () => (
  <details className={cn(CARD, "group")}>
    <summary className="flex min-h-11 cursor-pointer list-none items-center justify-between gap-4 p-5 sm:px-7 [&::-webkit-details-marker]:hidden">
      <span className={cn(HEADING, "text-lg")}>Et la taxe boursière&nbsp;?</span>
      <ChevronDown className="h-5 w-5 shrink-0 group-open:rotate-180" aria-hidden />
    </summary>
    <div className="px-5 pb-5 sm:px-7 sm:pb-7">
      <p className="text-foreground">
        C&apos;est une autre taxe, due à chaque achat et à chaque vente en bourse, même sans gain. Elle ne se met pas dans
        votre déclaration annuelle et Magifin ne la calcule pas.
      </p>
      <ul className="mt-3 list-disc space-y-1.5 pl-5 text-foreground marker:text-primary">
        <li>Regardez sur vos relevés si votre courtier l&apos;a payée. Certains courtiers étrangers ne le font pas.</li>
        <li>
          S&apos;il ne l&apos;a pas payée, déclarez-la vous-même sur MyMinfin, au plus tard le dernier jour ouvrable du
          deuxième mois après l&apos;opération.
        </li>
        <li>En 2026, elle est de 0,35&nbsp;% pour les actions, et de 0,12&nbsp;% à 1,32&nbsp;% pour les fonds et les ETF.</li>
      </ul>
      <p className="mt-3 text-sm text-muted-foreground">Un retard peut coûter une amende.</p>
    </div>
  </details>
)
