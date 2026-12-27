import type { Metadata } from "next"
import { Facts, LegalPage, TextLink } from "@/components/legal/legal-page"

export const metadata: Metadata = { title: "Cookies | Magifin" }

export default function CookiesPage() {
  return (
    <LegalPage
      title="Cookies"
      intro="Magifin garde sur votre appareil seulement ce qu'il faut pour fonctionner. Pas de publicité, et pas de suivi."
      sections={[
        {
          id: "liste",
          title: "Ce qui est gardé sur votre appareil",
          content: (
            <>
              <Facts
                items={[
                  {
                    label: "Votre connexion",
                    value:
                      "Un cookie, seulement si vous avez un compte. Il évite de vous demander votre mot de passe à chaque page. Il disparaît quand vous vous déconnectez, et au plus tard après 400 jours.",
                  },
                  {
                    label: "Vos réponses en cours",
                    value:
                      "Le questionnaire garde vos réponses dans votre navigateur, pour que vous puissiez continuer plus tard. Elles y restent jusqu'à ce que vous les effaciez.",
                  },
                  {
                    label: "Vos documents sans compte",
                    value:
                      "Un document que vous ajoutez sans compte reste dans votre navigateur, 24 heures au maximum. Il rejoint votre espace si vous créez un compte.",
                  },
                  {
                    label: "Votre demande d'assurance",
                    value:
                      "Une demande commencée et pas encore envoyée reste dans votre navigateur, jusqu'à l'envoi ou jusqu'à ce que vous la supprimiez.",
                  },
                  {
                    label: "Votre dernière simulation",
                    value: "Son numéro, pour vous montrer la bonne simulation quand vous revenez.",
                  },
                ]}
              />
              <p>Seul Magifin lit ces informations. Aucune autre société ne place de cookie par notre site.</p>
            </>
          ),
        },
        {
          id: "accord",
          title: "Pourquoi nous ne demandons pas votre accord",
          content: (
            <p>
              La loi demande votre accord pour les cookies qui ne sont pas nécessaires, par exemple pour la publicité ou
              les statistiques. Magifin n&apos;en utilise pas. Si cela change, nous vous demanderons d&apos;abord votre
              accord, et refuser sera aussi simple qu&apos;accepter.
            </p>
          ),
        },
        {
          id: "effacer",
          title: "Les effacer",
          content: (
            <p>
              Vous pouvez tout effacer dans les réglages de votre navigateur, à la rubrique « Confidentialité ». Vous
              perdez alors les réponses qui ne sont pas enregistrées dans un compte. Pour le reste de vos données, lisez
              la <TextLink href="/confidentialite">politique de confidentialité</TextLink>.
            </p>
          ),
        },
      ]}
    />
  )
}
