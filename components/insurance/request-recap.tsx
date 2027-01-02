import { Button } from "@/components/ui/button"
import { formatMoney } from "@/lib/formatMoney"
import {
  CALL_TIMES,
  CONTACT_WAYS,
  PRODUCT_NAMES,
  RHYTHMS,
  WISHES,
  type InsuranceRequest,
  type RequestStep,
} from "@/lib/insurance-request"

interface RequestRecapProps {
  request: InsuranceRequest
  /** Goes back to the question. Without it, the answers can only be read. */
  onEdit?: (step: RequestStep) => void
}

/** Everything the partner receives */
export function RequestRecap({ request, onEdit }: RequestRecapProps) {
  const { product, year, people, amount, hasContract, rhythm, wish, birthDate, name, contactBy, phone, callTime, email } = request
  const rows: { label: string; value: string; step?: RequestStep }[] = [
    { label: "Contrat", value: PRODUCT_NAMES[product] },
    { label: "Pour qui", value: people === 2 ? "Vous et votre partenaire" : "Une personne" },
    ...(hasContract ? [{ label: "Contrat actuel", value: "Une épargne pension existe déjà" }] : []),
    {
      label: `Montant en ${year}`,
      value: amount === null ? "À voir avec Maron" : `${formatMoney(amount)}${people === 2 ? " par personne" : ""}`,
      step: "amount",
    },
    { label: "Versement", value: RHYTHMS[rhythm], step: "amount" },
    { label: "Votre préférence", value: WISHES[wish].title, step: "wish" },
    { label: "Date de naissance", value: birthDate.split("-").reverse().join("/"), step: "birth" },
    { label: "Nom", value: name, step: "contact" },
    { label: "Contact par", value: CONTACT_WAYS[contactBy], step: "contact" },
    ...(contactBy === "phone"
      ? [
          { label: "Téléphone", value: phone, step: "contact" as const },
          { label: "Quand vous appeler", value: CALL_TIMES[callTime], step: "contact" as const },
        ]
      : []),
    { label: "Adresse e-mail", value: email, step: "contact" },
  ]
  return (
    <dl className="divide-y divide-border text-sm">
      {rows.map(({ label, value, step }) => (
        <div key={label} className="flex items-center justify-between gap-4 py-2.5">
          <dt className="text-muted-foreground">{label}</dt>
          <dd className="flex min-w-0 items-center gap-3 text-right font-semibold text-card-foreground">
            <span className="min-w-0 break-words">{value}</span>
            {onEdit && step && (
              <Button
                type="button"
                variant="link"
                className="h-auto p-0"
                aria-label={`Modifier : ${label}`}
                onClick={() => onEdit(step)}
              >
                Modifier
              </Button>
            )}
          </dd>
        </div>
      ))}
    </dl>
  )
}
