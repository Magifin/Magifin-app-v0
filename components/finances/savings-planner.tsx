"use client"

import { useState, type ReactNode } from "react"
import { SavingsChart } from "@/components/finances/savings-chart"
import { Fold } from "@/components/ui/fold"
import { AmountInput } from "@/components/wizard/amount-input"
import { InfoTip } from "@/components/wizard/info-tip"
import { useAuth } from "@/lib/auth-context"
import { formatCents, formatMoney } from "@/lib/formatMoney"
import { paymentFor, savingsByYear, yearsInEurosOfToday } from "@/lib/savings"
import { cn } from "@/lib/utils"

const MAX_AMOUNT = 10_000_000
const MODES = [
  { id: "goal", title: "Atteindre mon objectif", question: "Combien dois-je verser\u00A0?" },
  { id: "payments", title: "Faire grandir mon épargne", question: "Combien vais-je avoir\u00A0?" },
] as const
const MONTHLY = 12
const FREQUENCIES = [
  { perYear: 52, label: "Chaque semaine", text: "chaque semaine" },
  { perYear: 24, label: "Deux fois par mois", text: "deux fois par mois" },
  { perYear: MONTHLY, label: "Chaque mois", text: "chaque mois" },
  { perYear: 1, label: "Chaque année", text: "chaque année" },
  { perYear: 0, label: "Je ne verse rien de plus", text: "" },
]

interface Plan {
  mode: (typeof MODES)[number]["id"]
  target?: number
  start?: number
  payment?: number
  /** Payments in a year, 0 without regular payments */
  perYear: number
  years: number
  /** In percent, by year */
  rate: number
  inflation: number
}

/** The example of the prototype */
const EXAMPLE: Plan = { mode: "goal", target: 15_000, start: 3_000, payment: 200, perYear: MONTHLY, years: 5, rate: 0, inflation: 2 }

/** Until the page is loaded again, for the person who typed it. Nothing is sent or saved. */
let kept: { userId?: string; plan: Plan } | null = null
const keep = (userId: string | undefined, plan: Plan) => {
  kept = { userId, plan }
}

const percent = (value: number) => `${value.toLocaleString("fr-FR")}\u00A0%`
const inYears = (years: number) => `${years}\u00A0an${years > 1 ? "s" : ""}`

export function SavingsPlanner() {
  const userId = useAuth().user?.id
  const [plan, setPlan] = useState<Plan>(() => (kept && kept.userId === userId ? kept.plan : EXAMPLE))
  const change = (part: Partial<Plan>) => {
    const next = { ...plan, ...part }
    keep(userId, next)
    setPlan(next)
  }

  const isGoal = plan.mode === "goal"
  const { start, years } = plan
  const rate = plan.rate / 100
  // A target needs payments
  const perYear = isGoal && plan.perYear === 0 ? MONTHLY : plan.perYear
  const often = FREQUENCIES.find((frequency) => frequency.perYear === perYear)!.text
  const asked = isGoal ? plan.target || undefined : perYear === 0 ? 0 : plan.payment
  const isComplete = start !== undefined && asked !== undefined
  const payment = !isComplete ? 0 : isGoal ? paymentFor(asked, { start, perYear, years, rate }) : asked
  const data = isComplete ? savingsByYear({ start, payment, perYear, years, rate }) : null
  const end = data?.at(-1)
  const today = data && yearsInEurosOfToday(data, plan.inflation / 100)
  const endToday = today?.at(-1)
  const difference = end ? end.capital - end.paid : 0

  return (
    <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,22rem)_minmax(0,1fr)]">
      <section aria-label="Votre projet" className="rounded-2xl border border-border bg-card p-5 shadow-sm sm:p-6">
        <div role="group" aria-label="Que voulez-vous savoir ?" className="grid gap-2 sm:grid-cols-2 lg:grid-cols-1">
          {MODES.map(({ id, title, question }) => (
            <button
              key={id}
              type="button"
              aria-pressed={plan.mode === id}
              onClick={() => change({ mode: id, perYear: id === "goal" ? perYear || MONTHLY : perYear })}
              className={cn(
                "rounded-lg border px-4 py-3 text-left transition-colors",
                plan.mode === id
                  ? "border-primary bg-primary text-primary-foreground"
                  : "border-border bg-card text-foreground hover:border-primary/40",
              )}
            >
              <span className="block text-sm font-semibold">{title}</span>
              <span className={cn("mt-0.5 block text-sm", plan.mode !== id && "text-muted-foreground")}>{question}</span>
            </button>
          ))}
        </div>

        <div className="mt-6 space-y-5">
          {isGoal && (
            <Field id="savings-target" label="Combien voulez-vous avoir ?">
              <AmountInput id="savings-target" value={plan.target} max={MAX_AMOUNT} isMissing={!plan.target} onChange={(target) => change({ target })} />
            </Field>
          )}
          <Field id="savings-start" label="Combien avez-vous déjà pour ce projet ?">
            <AmountInput id="savings-start" value={start} max={MAX_AMOUNT} isMissing={start === undefined} onChange={(amount) => change({ start: amount })} />
          </Field>
          <Field id="savings-frequency" label="Quand mettez-vous de l'argent de côté ?">
            <select
              id="savings-frequency"
              value={perYear}
              onChange={(event) => change({ perYear: Number(event.target.value) })}
              className="h-11 w-full cursor-pointer rounded-lg border border-input bg-card px-3 text-sm outline-none hover:border-primary/40 focus-visible:border-ring focus-visible:ring-[3px] focus-visible:ring-ring/50"
            >
              {FREQUENCIES.filter((frequency) => !isGoal || frequency.perYear > 0).map((frequency) => (
                <option key={frequency.perYear} value={frequency.perYear}>
                  {frequency.label}
                </option>
              ))}
            </select>
          </Field>
          {!isGoal && perYear > 0 && (
            <Field id="savings-payment" label={`Combien mettez-vous de côté ${often} ?`}>
              <AmountInput id="savings-payment" value={plan.payment} max={MAX_AMOUNT} isMissing={plan.payment === undefined} onChange={(amount) => change({ payment: amount })} />
            </Field>
          )}
          <Slider id="savings-years" label="Pendant combien de temps ?" value={years} text={inYears(years)} min={1} max={40} step={1} onChange={(value) => change({ years: value })} />
          <Slider
            id="savings-rate"
            label="Que rapporte cet argent par an ?"
            value={plan.rate}
            text={percent(plan.rate)}
            min={-20}
            max={15}
            step={0.5}
            onChange={(value) => change({ rate: value })}
            info={
              <InfoTip
                term="Ce que votre argent rapporte"
                text="C'est une supposition que vous choisissez. Magifin ne prévoit rien et ne conseille aucun placement."
                points={[
                  "0 % : votre argent ne rapporte rien. Vous voyez seulement vos versements.",
                  "Pour un compte d'épargne, regardez le taux que votre banque annonce.",
                  "Un placement peut gagner ou perdre de la valeur. En dessous de 0 %, vous voyez une perte.",
                ]}
              />
            }
          />
          <button
            type="button"
            onClick={() => change({ ...EXAMPLE, mode: plan.mode })}
            className="text-sm font-medium text-primary underline underline-offset-4"
          >
            Revenir à l&apos;exemple
          </button>
        </div>
      </section>

      <section aria-label="Résultat" className="min-w-0 rounded-2xl border border-border bg-card p-5 shadow-sm sm:p-6">
        {data && end && today && endToday && start !== undefined ? (
          <>
            <div aria-live="polite">
              <p className="text-sm font-semibold text-card-foreground">
                {isGoal ? `À mettre de côté ${often}` : `Votre épargne après ${inYears(years)}`}
              </p>
              <p className="mt-1 font-[family-name:var(--font-heading)] text-4xl font-bold text-amount">
                {formatCents(isGoal ? payment : end.capital)}
              </p>
              <p className="mt-2 max-w-xl leading-relaxed text-muted-foreground">
                {isGoal && payment === 0
                  ? "Ce que vous avez déjà suffit pour cet objectif."
                  : isGoal
                    ? `Pendant ${inYears(years)}, pour avoir ${formatMoney(plan.target!)}.`
                    : perYear === 0
                      ? "Sans rien verser de plus."
                      : `En mettant ${formatCents(payment)} de côté ${often}.`}
              </p>
            </div>
            <dl className="mt-5 grid grid-cols-2 gap-x-6 gap-y-3 border-y border-border py-4 text-sm sm:grid-cols-3">
              <Fact label="Déjà là au départ">{formatMoney(start)}</Fact>
              <Fact label="Versé en plus">{formatMoney(end.paid - start)}</Fact>
              {Math.round(difference) !== 0 && (
                <Fact label={difference > 0 ? "Gagné avec le taux choisi" : "Perdu avec le taux choisi"}>
                  {formatMoney(Math.abs(difference))}
                </Fact>
              )}
            </dl>
            <div className="mt-6">
              <SavingsChart data={data} target={isGoal ? plan.target : undefined} />
            </div>
            <div className="mt-6 divide-y divide-border border-y border-border">
              <Fold title="Et si les prix montent ?">
                <div className="space-y-4 pb-5">
                  <Slider id="savings-inflation" label="Hausse des prix par an" value={plan.inflation} text={percent(plan.inflation)} min={0} max={15} step={0.5} onChange={(value) => change({ inflation: value })} />
                  <p className="leading-relaxed text-muted-foreground">
                    Dans {inYears(years)}, {formatMoney(end.capital)} achèteront autant que{" "}
                    <strong className="text-foreground">
                      {formatMoney(endToday.capital)}
                    </strong>{" "}
                    aujourd&apos;hui.
                    {Math.round(difference) !== 0 && <> Sans le taux choisi, ce serait {formatMoney(endToday.paid)}.</>}
                  </p>
                  <SavingsChart data={today} capitalLabel="Ce que votre épargne peut acheter" paidLabel="La même chose à 0 %" />
                </div>
              </Fold>
              <Fold title="Voir année par année">
                <div className="max-h-80 overflow-y-auto pb-5">
                  <table className="w-full text-sm">
                    <thead>
                      <tr className="text-left text-muted-foreground">
                        <th scope="col" className="py-2 font-medium">Après</th>
                        <th scope="col" className="py-2 text-right font-medium">Vos versements</th>
                        <th scope="col" className="py-2 text-right font-medium">Votre épargne</th>
                      </tr>
                    </thead>
                    <tbody className="tabular-nums">
                      {data.slice(1).map(({ year, paid, capital }) => (
                        <tr key={year} className="border-t border-border">
                          <th scope="row" className="py-2 text-left font-medium text-foreground">{inYears(year)}</th>
                          <td className="py-2 text-right text-muted-foreground">{formatMoney(paid)}</td>
                          <td className="py-2 text-right font-semibold text-foreground">{formatMoney(capital)}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </Fold>
            </div>
            <p className="mt-4 text-xs leading-relaxed text-muted-foreground">
              Simple calcul, sans frais ni impôt, avec un taux qui reste le même. Ce n&apos;est ni une promesse ni un conseil
              de placement. Magifin n&apos;enregistre pas ces montants.
            </p>
          </>
        ) : (
          <p role="status" className="py-10 text-center text-muted-foreground">
            Il manque un montant. Écrivez 0 si vous n&apos;avez encore rien.
          </p>
        )}
      </section>
    </div>
  )
}

const Field = ({ id, label, children }: { id: string; label: string; children: ReactNode }) => (
  <div>
    <label htmlFor={id} className="mb-2 block text-sm font-semibold text-card-foreground">
      {label.replace(" ?", "\u00A0?")}
    </label>
    {children}
  </div>
)

const Fact = ({ label, children }: { label: string; children: ReactNode }) => (
  <div>
    <dt className="text-muted-foreground">{label}</dt>
    <dd className="mt-0.5 text-base font-semibold text-foreground">{children}</dd>
  </div>
)

interface SliderProps {
  id: string
  label: string
  value: number
  text: string
  min: number
  max: number
  step: number
  onChange: (value: number) => void
  info?: ReactNode
}

const Slider = ({ id, label, value, text, min, max, step, onChange, info }: SliderProps) => (
  <div>
    <div className="flex items-center gap-1">
      <label htmlFor={id} className="text-sm font-semibold text-card-foreground">
        {label.replace(" ?", "\u00A0?")}
      </label>
      {info}
      <span className="ml-auto shrink-0 pl-2 font-semibold text-foreground tabular-nums">{text}</span>
    </div>
    <input
      id={id}
      type="range"
      min={min}
      max={max}
      step={step}
      value={value}
      aria-valuetext={text}
      onChange={(event) => onChange(Number(event.target.value))}
      className="mt-1 block h-8 w-full cursor-pointer accent-primary"
    />
  </div>
)
