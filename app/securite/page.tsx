import type { Metadata } from "next"
import { WriteToUs } from "@/components/legal/company-details"
import { LegalPage, TextLink } from "@/components/legal/legal-page"

export const metadata: Metadata = { title: "Sécurité et données | Magifin" }

export default function SecurityPage() {
  return (
    <LegalPage
      title="Sécurité et données"
      intro="Votre déclaration dit beaucoup sur vous. Voici ce que Magifin en voit, et comment il la protège."
      sections={[
        {
          id: "lecture",
          title: "Vos PDF sont lus sur votre appareil",
          content: (
            <>
              <p>
                Quand vous ajoutez votre déclaration ou une fiche, c&apos;est votre navigateur qui la lit. Seuls{" "}
                <strong>les montants et les cases cochées</strong> partent vers Magifin pour le calcul.
              </p>
              <p>Votre nom et votre numéro national ne sont pas envoyés pour cette lecture.</p>
            </>
          ),
        },
        {
          id: "sans-compte",
          title: "Sans compte",
          content: (
            <p>
              Vos réponses restent dans votre navigateur. Magifin les reçoit pour calculer votre résultat, mais ne les
              garde pas. Vos documents restent sur votre appareil, 24 heures au maximum.
            </p>
          ),
        },
        {
          id: "avec-compte",
          title: "Avec un compte",
          content: (
            <ul>
              <li>
                Vos simulations et vos documents sont gardés à <strong>Francfort, en Allemagne</strong>, donc dans
                l&apos;Union européenne.
              </li>
              <li>La base de données vérifie à chaque demande que vous ouvrez seulement vos propres données.</li>
              <li>Tout ce qui circule entre votre appareil et Magifin est chiffré.</li>
              <li>Votre mot de passe n&apos;est jamais gardé en clair. Nous ne pouvons pas le lire.</li>
              <li>Vous supprimez une simulation, un document ou tout votre compte quand vous voulez.</li>
            </ul>
          ),
        },
        {
          id: "jamais",
          title: "Ce que Magifin ne fait jamais",
          content: (
            <ul>
              <li>Vendre vos données.</li>
              <li>Envoyer votre déclaration à l&apos;administration à votre place.</li>
              <li>Vous demander votre code itsme, votre code de carte d&apos;identité ou votre code bancaire.</li>
              <li>Transmettre quelque chose à un assureur sans votre accord.</li>
            </ul>
          ),
        },
        {
          id: "vous",
          title: "Ce que vous pouvez faire",
          content: (
            <ul>
              <li>Choisissez un mot de passe long, que vous n&apos;utilisez nulle part ailleurs.</li>
              <li>Déconnectez-vous sur un ordinateur partagé, et effacez vos réponses en cours.</li>
              <li>
                Vous voyez quelque chose d&apos;anormal ? <WriteToUs />
              </li>
            </ul>
          ),
        },
        {
          id: "suite",
          title: "Les règles complètes",
          content: (
            <p>
              La <TextLink href="/confidentialite">politique de confidentialité</TextLink> explique vos droits et la
              durée de conservation. La page <TextLink href="/cookies">Cookies</TextLink> dit ce qui reste sur votre
              appareil.
            </p>
          ),
        },
      ]}
    />
  )
}
