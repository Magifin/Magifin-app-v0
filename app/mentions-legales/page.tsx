import type { Metadata } from "next"
import { CompanyDetails } from "@/components/legal/company-details"
import { Facts, LegalPage, TextLink } from "@/components/legal/legal-page"

export const metadata: Metadata = { title: "Mentions légales | Magifin" }

export default function LegalNoticePage() {
  return (
    <LegalPage
      title="Mentions légales"
      intro="Qui est derrière Magifin, et comment nous joindre."
      sections={[
        { id: "societe", title: "La société", content: <CompanyDetails /> },
        {
          id: "administration",
          title: "Magifin et l'administration",
          content: (
            <p>
              Magifin est un service privé et indépendant. Il ne fait pas partie du SPF Finances et ne parle pas en son
              nom. Le site officiel pour remplir et envoyer votre déclaration est MyMinfin.
            </p>
          ),
        },
        {
          id: "assurances",
          title: "Les assurances",
          content: (
            <p>
              Magifin ne vend pas d&apos;assurances et ne donne pas de conseil en assurances. Les offres et les conseils
              viennent d&apos;Assurances Maron, courtier inscrit à la FSMA, l&apos;autorité belge des services
              financiers, sous le numéro 048305.
            </p>
          ),
        },
        {
          id: "hebergement",
          title: "L'hébergement",
          content: (
            <Facts
              items={[
                { label: "Le site", value: "Vercel Inc., États-Unis. Les calculs tournent à Francfort, en Allemagne." },
                { label: "Vos données", value: "Supabase, dans un centre de données situé à Francfort, en Allemagne." },
              ]}
            />
          ),
        },
        {
          id: "contenu",
          title: "Le contenu du site",
          content: (
            <p>
              Les textes, le logo et les outils de Magifin sont protégés par le droit d&apos;auteur. Vous pouvez les
              utiliser pour vous, mais pas les copier pour un autre service sans notre accord. Les règles complètes sont
              dans les <TextLink href="/conditions">conditions d&apos;utilisation</TextLink>.
            </p>
          ),
        },
      ]}
    />
  )
}
