"use client"

import { useState } from "react"
import { ChevronDown } from "lucide-react"
import { describeResult, GainsHelper, type GainsStep } from "@/components/gains/gains-helper"
import { changeAnswers, useGains } from "@/components/gains/use-gains"
import { Button } from "@/components/ui/button"
import { AmountInput } from "@/components/wizard/amount-input"
import { AmountName, useIsMissing } from "@/components/wizard/missing-amounts"
import { formatMoney } from "@/lib/formatMoney"
import { isGainsUsed, isHoldingComplete, KINDS, type GainOwner } from "@/lib/wizard/gains"

const TOTALS = [
  { id: "capitalGains", label: "Gains de l'année, moins les pertes" },
  { id: "capitalGainsTaxWithheld", label: "Impôt retenu par votre banque" },
] as const

/** The sold investments of each person: everyone has their own exempt part */
export const Gains = ({ isCouple }: { isCouple: boolean }) => (
  <div className="space-y-3">
    <GainsOfPerson owner="you" name={isCouple ? "Vous" : null} />
    {isCouple && <GainsOfPerson owner="partner" name="Partenaire" />}
  </div>
)

function GainsOfPerson({ owner, name }: { owner: GainOwner; name: string | null }) {
  const { answers, details, totals, tax: taxOf } = useGains(owner)
  const isMissing = useIsMissing()
  const [step, setStep] = useState<GainsStep | null>(null)
  const [isTyping, setIsTyping] = useState(false)

  const { capitalGains, capitalGainsTaxWithheld } = answers[owner]
  const isUsed = isGainsUsed(answers, owner)
  const isStarted = details.chosen.length > 0 && !isUsed
  const isComplete = details.chosen.every((kind) => isHoldingComplete(details, kind))
  const isTyped = !isUsed && (capitalGains !== undefined || capitalGainsTaxWithheld !== undefined)
  const showOwnTotal = isTyping || isTyped
  const tax = taxOf({ net: capitalGains ?? 0, held: capitalGainsTaxWithheld ?? 0 })
  const result = tax && capitalGains !== undefined && (!isUsed || isComplete) ? describeResult(tax, capitalGainsTaxWithheld ?? 0) : null

  return (
    <section className="rounded-xl border border-border bg-card p-4 sm:p-5">
      {name && <p className="mb-1 text-xs font-medium text-muted-foreground">{name}</p>}
      <h3 className="font-[family-name:var(--font-heading)] text-lg font-bold text-balance text-card-foreground">
        {isUsed ? "Vos ventes sont comptées" : "Récupérez ce que votre banque retient en trop"}
      </h3>
      <p className="mt-1 text-sm text-muted-foreground">
        {isUsed
          ? "Gardez vos relevés et la valeur au 31 décembre 2025."
          : `Elle retient 10\u00A0% sur chaque gain, sans compter vos pertes ni ${tax ? `les ${formatMoney(tax.exempt)} exonérés` : "la partie exonérée"} par an. Magifin calcule votre impôt réel et la différence à récupérer.`}
      </p>
      {!isUsed && (
        <p className="mt-2 text-sm text-muted-foreground">
          <strong className="font-semibold text-foreground">Aucun impôt retenu&nbsp;?</strong> C&apos;est normal pour un
          courtier étranger, les crypto-monnaies et l&apos;or, ou si vous avez dit à votre banque que vous payez vous-même.
          Magifin calcule alors l&apos;impôt à déclarer.
        </p>
      )}

      {isUsed && (
        <div className="mt-4 flex items-baseline justify-between gap-4 border-t border-border pt-4">
          <p className="text-sm text-foreground">
            {totals.net < 0 ? "Votre perte de l'année" : "Votre gain de l'année"}
            <span className="block text-muted-foreground">{details.chosen.map((kind) => KINDS[kind].label).join(", ")}</span>
          </p>
          <strong className="shrink-0 text-lg text-amount">{formatMoney(Math.abs(totals.net))}</strong>
        </div>
      )}
      {isUsed && !isComplete && <p className="mt-3 text-sm font-semibold text-amber-800">Votre calcul est à compléter.</p>}
      {isStarted && (
        <p className="mt-3 text-sm text-foreground">
          {isComplete ? "Votre calcul est prêt, mais pas encore ajouté." : "Votre calcul est commencé."}
        </p>
      )}

      <div className="mt-4 flex flex-wrap items-center gap-x-5 gap-y-2">
        <Button
          type="button"
          variant={isUsed || showOwnTotal ? "outline" : "default"}
          onClick={() => setStep(details.chosen.length ? (isStarted && isComplete ? "result" : "amounts") : "choose")}
        >
          {isUsed ? "Modifier" : isStarted ? "Continuer mon calcul" : "Calculer mes ventes"}
        </Button>
        {!isUsed && (
          <button
            type="button"
            aria-expanded={showOwnTotal}
            onClick={() => setIsTyping(!isTyping)}
            className="inline-flex min-h-11 items-center gap-1.5 text-sm font-medium text-foreground"
          >
            Je connais déjà mon total
            <ChevronDown className={showOwnTotal ? "h-4 w-4 rotate-180" : "h-4 w-4"} aria-hidden />
          </button>
        )}
      </div>

      {!isUsed && showOwnTotal && (
        <div className="mt-2 grid items-end gap-x-6 gap-y-4 sm:grid-cols-2">
          {TOTALS.map(({ id, label }) => (
            <div key={id}>
              <p className="mb-1.5 text-sm font-medium text-foreground">
                <AmountName id={id}>{label}</AmountName>
              </p>
              <AmountInput
                value={answers[owner][id]}
                onChange={(value) => {
                  setIsTyping(true)
                  changeAnswers((all) => ({ ...all, [owner]: { ...all[owner], [id]: value } }))
                }}
                isMissing={isMissing(id, owner)}
                aria-label={`${label}${name ? `, ${name}` : ""}`}
              />
            </div>
          ))}
        </div>
      )}
      {result && (
        <p className="mt-4 text-sm text-foreground">
          <strong className="text-amount">{result.amount}</strong> {result.text}
        </p>
      )}

      {step && <GainsHelper owner={owner} name={name} firstStep={step} onClose={() => setStep(null)} />}
    </section>
  )
}
