import { COVERED_PEOPLE, COVERED_PLACES, NOT_COVERED_YET } from "@/lib/coverage"
import { FREE_DOCUMENTS } from "@/lib/documents"
import { readsPayslips } from "@/lib/wizard/payslip"
import { LATEST_OFFICIAL_TAX_YEAR, PROVISIONAL_TAX_YEARS } from "@/lib/fiscal/tax-year"
import { PRICES } from "@/lib/offers"
import { PENSION_HIGH, PENSION_MAX, PENSION_OFFICIAL_UNTIL, PENSION_RATE } from "@/lib/pension-rule"

export interface Question {
  question: string
  answer: string
}

const euros = (price: number) => `${price.toLocaleString("fr-BE")}\u00A0€`

const IS_FREE: Question = {
  question: "Est-ce vraiment gratuit\u00A0?",
  answer:
    "Oui. Le questionnaire, la lecture de vos documents fiscaux et votre résultat sont gratuits. Vous payez seulement si vous voulez le guide complet pour remplir votre déclaration.",
}
const MY_PDF: Question = {
  question: "Que devient mon PDF\u00A0?",
  answer:
    "La lecture se fait sur votre appareil. Seuls les montants et les cases cochées sont envoyés à Magifin, sans votre nom ni votre numéro national. Avec un compte, le PDF est aussi gardé dans votre espace privé. Sans compte, il reste sur votre appareil, 24 heures au maximum, et rejoint votre espace si vous en créez un.",
}
const WHO_SENDS: Question = {
  question: "Magifin envoie-t-il ma déclaration\u00A0?",
  answer:
    "Non. Vous l'envoyez vous-même dans MyMinfin, le site officiel du SPF Finances. Magifin vous aide à la vérifier et à la compléter.",
}
const IS_GUARANTEED: Question = {
  question: "Le résultat est-il garanti\u00A0?",
  answer:
    "Aucune simulation ne peut garantir un montant. Magifin calcule votre impôt avec les règles fiscales officielles, à partir de vos réponses. Ensuite, c'est toujours le SPF Finances qui vérifie votre déclaration et fixe le montant définitif, dans votre avertissement-extrait de rôle.",
}

/** The questions on the home page */
export const MAIN_QUESTIONS = [IS_FREE, MY_PDF, WHO_SENDS, IS_GUARANTEED]

/** The questions about the prices, also on the page with the offers */
export const PRICE_QUESTIONS: Question[] = [
  {
    question: "Qu'est-ce qui reste gratuit\u00A0?",
    answer:
      "Vos simulations, votre résultat et la lecture de vos documents fiscaux. Vous pouvez aussi remplir votre déclaration vous-même, sans rien payer.",
  },
  {
    question: `Quelle est la différence entre ${euros(PRICES.declaration)} et ${euros(PRICES.year)}\u00A0?`,
    answer: `Pour ${euros(PRICES.declaration)}, vous débloquez une seule déclaration. Pour ${euros(PRICES.year)} par an, une déclaration est incluse chaque année, et vous aurez aussi les outils de finances personnelles quand ils seront prêts.`,
  },
  {
    question: "Puis-je déjà payer\u00A0?",
    answer: "Pas encore. Le paiement ouvrira au lancement, et les prix peuvent encore changer d'ici là.",
  },
]

export const FAQ: { title: string; items: Question[] }[] = [
  {
    title: "Commencer",
    items: [
      {
        question: "À qui s'adresse Magifin\u00A0?",
        answer:
          `Aux personnes qui habitent ${COVERED_PLACES} : ${COVERED_PEOPLE}, seuls ou en couple. ${NOT_COVERED_YET}`.trim(),
      },
      {
        question: "De quoi ai-je besoin\u00A0?",
        answer:
          "Le plus rapide est le PDF de votre déclaration, à télécharger dans MyMinfin. Sinon, prenez vos fiches de revenus et les attestations de vos dépenses, par exemple la garde d'enfants ou l'épargne pension. Vous pouvez aussi commencer sans rien et ajouter les montants plus tard.",
      },
      {
        question: "Dois-je créer un compte\u00A0?",
        answer:
          "Non, vous voyez votre résultat sans compte. Un compte gratuit garde vos simulations et vos documents, et vous montre les avantages à vérifier.",
      },
      {
        question: "Puis-je arrêter et continuer plus tard\u00A0?",
        answer:
          "Oui. Vos réponses restent dans votre navigateur. Avec un compte, vous retrouvez vos simulations enregistrées sur tous vos appareils.",
      },
    ],
  },
  {
    title: "Votre résultat",
    items: [
      IS_GUARANTEED,
      {
        question: "Pourquoi mon résultat est-il différent de celui de MyMinfin\u00A0?",
        answer:
          "Magifin et MyMinfin suivent les mêmes règles officielles. Le plus souvent, un montant manque d'un côté ou n'est pas le même. Comparez vos réponses avec votre déclaration, ligne par ligne. Quelques situations rares ne sont pas encore prévues dans Magifin.",
      },
      {
        question: `Déclaration ${LATEST_OFFICIAL_TAX_YEAR} : de quels revenus s'agit-il\u00A0?`,
        answer:
          `Des revenus de ${LATEST_OFFICIAL_TAX_YEAR - 1}. En Belgique, la déclaration d'une année porte toujours sur les revenus de l'année d'avant.`,
      },
      ...PROVISIONAL_TAX_YEARS.map((year) => ({
        question: `Puis-je déjà préparer la déclaration ${year}\u00A0?`,
        answer:
          "Oui, pour avoir une première idée. Le résultat est provisoire, car toutes les règles ne sont pas encore officielles.",
      })),
      ...PROVISIONAL_TAX_YEARS.filter(readsPayslips).map((year) => ({
        question: "Puis-je utiliser une fiche de paie du mois\u00A0?",
        answer: `Oui, pour estimer votre déclaration ${year} avant de recevoir votre fiche annuelle 281.10. Magifin lit les montants, pose quelques questions sur votre année, puis estime le total. Quand vous ajoutez votre fiche 281.10, elle remplace cette estimation.`,
      })),
    ],
  },
  {
    title: "Votre déclaration",
    items: [
      WHO_SENDS,
      {
        question: "J'ai reçu une déclaration simplifiée. Dois-je faire quelque chose\u00A0?",
        answer:
          "Vérifiez-la. L'administration ne connaît pas toujours toutes vos dépenses, par exemple certains frais de garde ou une pension alimentaire. Si un montant manque, vous pouvez la corriger dans MyMinfin avant la date limite.",
      },
      {
        question: "Frais professionnels : forfait ou frais réels\u00A0?",
        answer:
          "Le forfait est compté sans preuve. Si vos dépenses pour travailler sont plus élevées, vous pouvez déclarer vos frais réels, avec des preuves. Magifin additionne vos dépenses, calcule la partie déductible et vous dit ce qui est le plus avantageux.",
      },
      {
        question: "Épargne pension : combien puis-je verser\u00A0?",
        answer: `Pour ${PENSION_OFFICIAL_UNTIL}, vous choisissez entre deux maximums par personne. Jusqu'à ${euros(PENSION_MAX)}, l'impôt baisse au plus de ${PENSION_RATE * 100} % du montant versé. Jusqu'à ${euros(PENSION_HIGH.max)}, il baisse au plus de ${PENSION_HIGH.rate * 100} % : ce choix rapporte plus seulement au-dessus de ${euros((PENSION_MAX * PENSION_RATE) / PENSION_HIGH.rate)}.`,
      },
      {
        question: "Dois-je envoyer mes preuves au fisc\u00A0?",
        answer: "Non, sauf si l'administration vous les demande. Gardez-les : votre espace Magifin sert aussi à cela.",
      },
    ],
  },
  {
    title: "Vos documents et vos données",
    items: [
      MY_PDF,
      {
        question: "Combien de documents puis-je garder\u00A0?",
        answer: `${FREE_DOCUMENTS} avec un compte gratuit, et jusqu'à 100 avec une déclaration débloquée. La lecture de votre déclaration MyMinfin et de vos fiches fiscales est toujours gratuite.`,
      },
      {
        question: "Où sont gardées mes données\u00A0?",
        answer: "À Francfort, en Allemagne, donc dans l'Union européenne. Magifin ne vend pas vos données.",
      },
      {
        question: "Où est mon profil\u00A0?",
        answer:
          "En haut à droite de votre espace. Ouvrez « Mon compte », ou le rond avec votre initiale sur un téléphone, puis « Mon profil ».",
      },
      {
        question: "Comment supprimer mes données\u00A0?",
        answer:
          "Vous supprimez vous-même une simulation ou un document dans votre espace. Pour supprimer tout votre compte, ouvrez « Mon compte » en haut à droite, puis « Mon profil » et « Supprimer mon compte ». Tout est effacé tout de suite.",
      },
    ],
  },
  { title: "Les prix", items: [IS_FREE, ...PRICE_QUESTIONS] },
  {
    title: "Les assurances",
    items: [
      {
        question: "Magifin vend-il des assurances\u00A0?",
        answer:
          "Non. Magifin vous montre ce qu'une épargne pension peut vous faire gagner. Assurances Maron, courtier inscrit à la FSMA, vous conseille et vous fait une offre.",
      },
      {
        question: "Une demande m'engage-t-elle\u00A0?",
        answer:
          "Non. Maron vous contacte, et vous signez seulement si l'offre vous convient. Vous pouvez annuler votre demande dans votre espace.",
      },
      {
        question: "Que reçoit Assurances Maron\u00A0?",
        answer:
          "Seulement votre demande et vos coordonnées, après votre accord. Vos revenus, votre déclaration et vos documents restent dans Magifin.",
      },
    ],
  },
]
