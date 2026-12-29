"use client"

import { ChevronDown } from "lucide-react"
import { Choice } from "@/components/documents/choice"
import { ExtraPaper } from "@/components/documents/extra-paper"
import { InfoTip } from "@/components/wizard/info-tip"
import { AmountInput } from "@/components/wizard/amount-input"
import { formatAmount } from "@/lib/amount"
import { MONTH_NAMES } from "@/lib/months"
import type { Payslip, PayslipAmountId } from "@/lib/tax-form/extract-payslip"
import { extraAmounts, type ExtraId, type PayslipAnswers, type PayslipYear } from "@/lib/wizard/payslip"

const AMOUNTS: { id: PayslipAmountId; label: string; help: string }[] = [
  { id: "gross", label: "Salaire brut", help: "Sert seulement à estimer la prime et le pécule de vacances." },
  { id: "taxable", label: "Imposable", help: "Le brut, moins les cotisations sociales." },
  { id: "withheld", label: "Précompte professionnel", help: "L'impôt retenu ce mois-là." },
  { id: "contribution", label: "Cotisation spéciale de sécurité sociale", help: "Laissez vide si elle n'est pas sur votre fiche." },
]

const YES_NO = [
  { value: "yes" as const, label: "Oui" },
  { value: "no" as const, label: "Non" },
]
const toChoice = (value: boolean | null) => (value === null ? null : value ? "yes" : "no")

const EXTRA_NAMES = { holidayPay: "un pécule de vacances", bonus: "une prime de fin d'année" }
const PART_NAMES = { salary: "Salaire", holidayPay: "Pécule de vacances", bonus: "Prime de fin d'année" }

interface MonthSelectProps {
  label: string
  value: number | null
  onChange: (month: number) => void
}

const MonthSelect = ({ label, value, onChange }: MonthSelectProps) => (
  <label className="flex items-center gap-2 text-sm text-foreground">
    {label}
    <span className="relative">
      <select
        value={value ?? ""}
        onChange={(e) => onChange(Number(e.target.value))}
        className="h-10 cursor-pointer appearance-none rounded-lg border border-input bg-card pr-9 pl-3 text-sm outline-none hover:border-primary/40 focus-visible:border-ring focus-visible:ring-[3px] focus-visible:ring-ring/50"
      >
        <option value="" disabled>
          Mois
        </option>
        {MONTH_NAMES.map((name, index) => (
          <option key={name} value={index + 1}>
            {name}
          </option>
        ))}
      </select>
      <ChevronDown
        aria-hidden
        className="pointer-events-none absolute top-1/2 right-2.5 h-4 w-4 -translate-y-1/2 text-muted-foreground"
      />
    </span>
  </label>
)

interface PayslipFormProps {
  /** Null when the person copies the amounts from the payslip */
  payslip: Payslip | null
  answers: PayslipAnswers
  onChange: (answers: PayslipAnswers) => void
  year: PayslipYear | { missing: string }
  taxYear: number
  /** The payslips of holiday pay and of a bonus that were added */
  extraFiles: Partial<Record<ExtraId, File>>
  /** The payslip of a bonus or holiday pay was read, to keep it with the other one */
  onExtraFile: (id: ExtraId, file: File) => void
}

/** The amounts of one payslip, and the few questions that turn a month into a year */
export function PayslipForm({ payslip, answers, onChange, year, taxYear, extraFiles, onExtraFile }: PayslipFormProps) {
  const incomeYear = taxYear - 1
  const set = (change: Partial<PayslipAnswers>) => onChange({ ...answers, ...change })
  const setAmount = (id: PayslipAmountId, value: number | null) => set({ amounts: { ...answers.amounts, [id]: value } })
  const isBlueCollar = answers.worker === "worker"

  const extra = (id: ExtraId) => {
    if (!answers[id].isPaid) return null
    const { taxable, withheld, isEstimate } = extraAmounts(id, answers, taxYear)
    const name = PART_NAMES[id]
    const isFund = id === "holidayPay" && isBlueCollar
    return (
      <div className="mt-3 rounded-xl border border-border p-3">
        <p className="text-sm text-muted-foreground">
          {isEstimate
            ? "Montants estimés par Magifin. Vous avez déjà la fiche de ce paiement\u00A0? Ajoutez-la, ou mettez ses montants."
            : answers[id].isRead
              ? "Lus sur votre fiche, sans le salaire du mois. À vérifier."
              : isFund
                ? "Ajoutez le décompte de votre caisse de vacances, ou mettez ses montants."
                : "Ajoutez la fiche de ce paiement, ou mettez ses montants."}
        </p>
        <div className="mt-3 flex flex-wrap gap-x-6 gap-y-3">
          <div>
            <p className="mb-1 text-sm font-medium text-foreground">Imposable</p>
            <AmountInput
              value={taxable}
              onChange={(value) => set({ [id]: { ...answers[id], taxable: value ?? null } })}
              isMissing={taxable === null}
              aria-label={`${name}, imposable`}
            />
          </div>
          <div>
            <p className="mb-1 text-sm font-medium text-foreground">Précompte retenu</p>
            <AmountInput
              value={withheld}
              onChange={(value) => set({ [id]: { ...answers[id], withheld: value ?? null } })}
              isMissing={withheld === null}
              aria-label={`${name}, précompte retenu`}
            />
          </div>
        </div>
        <ExtraPaper
          label={isFund ? "Ajouter ce décompte" : "Ajouter la fiche de ce paiement"}
          name={name}
          id={id}
          incomeYear={incomeYear}
          usual={answers.amounts}
          canHoldSalary={!isFund}
          file={extraFiles[id]}
          isRead={answers[id].isRead === true}
          onRead={(amounts) => set({ [id]: { isPaid: true, isRead: amounts.taxable !== null, ...amounts } })}
          onFile={(file) => onExtraFile(id, file)}
        />
      </div>
    )
  }

  return (
    <>
      <section>
        <h3 className="text-sm font-semibold text-foreground">
          {payslip ? "Lus sur votre fiche de paie, à vérifier" : "Recopiez votre fiche de paie"}
        </h3>
        <div className="divide-y divide-border">
          {AMOUNTS.map(({ id, label, help }) => {
            const candidates = payslip?.amounts[id].candidates ?? []
            return (
              <div key={id} className="flex flex-wrap items-center justify-between gap-2 py-3">
                <div className="min-w-0 flex-1 basis-40">
                  <p className="text-sm font-medium text-foreground">{label}</p>
                  <p className="text-xs text-muted-foreground">{help}</p>
                  {candidates.length > 0 && (
                    <p className="mt-1 flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
                      Peut-être :
                      {candidates.map((candidate) => (
                        <button
                          key={candidate}
                          type="button"
                          onClick={() => setAmount(id, candidate)}
                          className="rounded-md border border-border px-2 py-1 font-medium text-foreground hover:border-primary"
                        >
                          {formatAmount(candidate)} €
                        </button>
                      ))}
                    </p>
                  )}
                </div>
                <AmountInput
                  value={answers.amounts[id]}
                  onChange={(value) => setAmount(id, value ?? null)}
                  isMissing={id !== "contribution" && id !== "gross" && answers.amounts[id] === null}
                  aria-label={label}
                />
              </div>
            )
          })}
        </div>
      </section>

      {payslip?.extra && (
        <p className="text-sm text-foreground">
          Cette fiche contient aussi {payslip.extra.id ? EXTRA_NAMES[payslip.extra.id] : "un paiement exceptionnel"} de{" "}
          {formatAmount(payslip.extra.taxable)} € imposables.{" "}
          {payslip.extra.id
            ? "Ce montant est compté à part de votre salaire habituel."
            : "Il n'est pas compté dans votre salaire habituel. Si c'est votre pécule ou votre prime, ajoutez cette même fiche plus bas."}
        </p>
      )}

      <div>
        <Choice
          legend="Cette fiche montre-t-elle un mois complet, avec votre salaire habituel&nbsp;?"
          options={YES_NO}
          value={toChoice(answers.isUsualMonth)}
          onChange={(value) => set({ isUsualMonth: value === "yes" })}
        />
        {answers.isUsualMonth === false && (
          <p className="mt-2 text-sm text-foreground">
            Choisissez plutôt la fiche d&apos;un mois complet. Vous pouvez aussi mettre ci-dessus les montants d&apos;un
            mois habituel, puis répondre « Oui ».
          </p>
        )}
      </div>

      <div>
        <Choice
          legend={`Travaillez-vous chez cet employeur toute l'année ${incomeYear}, de janvier à décembre\u00A0?`}
          options={YES_NO}
          value={toChoice(answers.isWholeYear)}
          onChange={(value) => set({ isWholeYear: value === "yes" })}
        />
        {answers.isWholeYear === false && (
          <>
            <div className="mt-3 flex flex-wrap gap-x-6 gap-y-3">
              <MonthSelect label="De" value={answers.firstMonth} onChange={(firstMonth) => set({ firstMonth })} />
              <MonthSelect label="à" value={answers.lastMonth} onChange={(lastMonth) => set({ lastMonth })} />
            </div>
            <p className="mt-2 text-sm text-muted-foreground">
              Un autre employeur ou du chômage le reste de l&apos;année ? Ajoutez cette fiche-là ensuite.
            </p>
          </>
        )}
      </div>

      <Choice
        legend="Vous êtes"
        options={[
          { value: "employee", label: "Employé" },
          { value: "worker", label: "Ouvrier" },
          { value: "official", label: "Fonctionnaire nommé" },
        ]}
        value={answers.worker}
        // The estimate changes: what was typed belongs to the other answer, but what was read stays true
        onChange={(worker) =>
          set({
            worker,
            holidayPay: answers.holidayPay.isRead ? answers.holidayPay : { isPaid: answers.holidayPay.isPaid },
            bonus: answers.bonus.isRead ? answers.bonus : { isPaid: answers.bonus.isPaid },
          })
        }
      />

      {answers.worker && (
        <>
          <div>
            <Choice
              legend={
                isBlueCollar
                  ? `Avez-vous reçu un pécule de votre caisse de vacances en ${incomeYear}\u00A0?`
                  : `Recevez-vous un double pécule de vacances en ${incomeYear}\u00A0?`
              }
              info={
                <InfoTip
                  term="Le pécule de vacances"
                  text={
                    isBlueCollar
                      ? "Vos 4 semaines de vacances ne sont pas payées par votre employeur, mais par une caisse de vacances, souvent en mai ou juin. Son montant est donc en plus de votre salaire."
                      : "Un supplément payé en général en mai ou juin : 92\u00A0% d'un mois de salaire brut, si vous avez travaillé toute l'année précédente."
                  }
                />
              }
              options={YES_NO}
              value={toChoice(answers.holidayPay.isPaid)}
              onChange={(value) => set({ holidayPay: { ...answers.holidayPay, isPaid: value === "yes" } })}
            />
            {extra("holidayPay")}
          </div>
          <div>
            <Choice
              legend={`Recevez-vous une prime de fin d'année ou un 13e mois en ${incomeYear}\u00A0?`}
              info={
                <InfoTip
                  term="La prime de fin d'année"
                  text="Elle dépend de votre secteur. Magifin l'estime à un mois de salaire brut, ou moins si vous n'avez pas travaillé toute l'année. L'impôt retenu dessus est plus élevé que sur un mois normal."
                />
              }
              options={YES_NO}
              value={toChoice(answers.bonus.isPaid)}
              onChange={(value) => set({ bonus: { ...answers.bonus, isPaid: value === "yes" } })}
            />
            {extra("bonus")}
          </div>
        </>
      )}

      {!("missing" in year) && (
        <section aria-live="polite" className="rounded-xl border border-border p-4">
          <h3 className="font-semibold text-foreground">Votre année {incomeYear}, estimée</h3>
          <table className="mt-2 w-full text-xs sm:text-sm">
            <thead>
              <tr className="text-xs text-muted-foreground">
                <th className="py-1 text-left font-normal">
                  <span className="sr-only">Paiement</span>
                </th>
                <th className="py-1 pl-2 text-right font-normal">Imposable</th>
                <th className="py-1 pl-2 text-right font-normal">Impôt retenu</th>
              </tr>
            </thead>
            <tbody>
              {year.parts.map((part) => (
                <tr key={part.id} className="border-t border-border text-muted-foreground">
                  <td className="py-2">{PART_NAMES[part.id]}</td>
                  <td className="py-2 pl-2 text-right whitespace-nowrap tabular-nums">{formatAmount(part.taxable)} €</td>
                  <td className="py-2 pl-2 text-right whitespace-nowrap tabular-nums">{formatAmount(part.withheld)} €</td>
                </tr>
              ))}
              <tr className="border-t border-border font-semibold text-foreground">
                <td className="py-2">Total</td>
                <td className="py-2 pl-2 text-right whitespace-nowrap tabular-nums">{formatAmount(year.salary)} €</td>
                <td className="py-2 pl-2 text-right whitespace-nowrap tabular-nums">{formatAmount(year.taxWithheld)} €</td>
              </tr>
            </tbody>
          </table>
        </section>
      )}
    </>
  )
}
