import type { FiscalRuleValues } from "@/lib/wizard/use-fiscal-rules"
import { firstPerson } from "@/lib/wizard/people"
import { isCouple, withDefaultAnswers, type WizardAnswers } from "@/lib/wizard/answers"
import { formatMoney } from "@/lib/formatMoney"

export interface Tip {
  id: string
  title: string
  /** Only for people with an account */
  detail: string
}

/** "Le saviez-vous ?": possibilities that people often miss. The amounts come from the fiscal rules. */
export function getTips(saved: WizardAnswers, rules: FiscalRuleValues | null): Tip[] {
  if (!rules || !saved.taxYear) return []
  const answers = withDefaultAnswers(saved)
  const people = isCouple(answers) ? [firstPerson(answers), answers.partner] : [firstPerson(answers)]
  const nobodyHas = (id: "flexiJob" | "dividendTaxWithheld" | "roofInsulation") => people.every((p) => !p[id])
  const income = saved.taxYear - 1
  const owner =
    answers.housingStatus === "ProprietaireAvecPret" || answers.housingStatus === "ProprietaireSansPret"

  const tips: (Tip | false)[] = [
    nobodyHas("dividendTaxWithheld") && {
      id: "dividends",
      title: "Vous avez touché des dividendes ? Vous pouvez récupérer une partie de l'impôt retenu",
      detail: `Jusqu'à ${formatMoney(rules.dividend_exempt_max * rules.dividend_withholding_rate)} par personne pour les revenus de ${income}. Demandez à votre banque le précompte mobilier retenu, puis indiquez-le dans « Autres revenus ».`,
    },
    answers.status === "Salarie" &&
      nobodyHas("flexiJob") && {
        id: "flexi_job",
        title: "Un flexi-job peut compléter votre salaire sans impôt",
        detail: `Pour les revenus de ${income}, un salarié peut gagner jusqu'à ${formatMoney(rules.flexi_job_exempt_max)} en flexi-job sans payer d'impôt dessus. Il faut déjà travailler au moins à 4/5e temps et choisir un secteur autorisé.`,
      },
    owner &&
      nobodyHas("roofInsulation") && {
        id: "roof",
        title: "Isoler votre toit réduit encore votre impôt",
        detail: `Réduction de ${Math.round(rules.roof_insulation_rate * 100)} % de la facture, avec un maximum de ${formatMoney(rules.roof_insulation_max)} par habitation. La Wallonie a annoncé la fin de cet avantage : vérifiez les conditions en vigueur avant de signer un devis.`,
      },
  ]
  return tips.filter((tip) => tip !== false)
}
