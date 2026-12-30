import type { Metadata } from "next"
import { CompanyDetails, WriteToUs } from "@/components/legal/company-details"
import { Facts, LegalPage, TextLink } from "@/components/legal/legal-page"

export const metadata: Metadata = { title: "Politique de confidentialité | Magifin" }

export default function PrivacyPage() {
  return (
    <LegalPage
      title="Politique de confidentialité"
      intro="Magifin utilise vos données pour calculer votre impôt et vous aider à remplir votre déclaration. Nous ne les vendons pas."
      sections={[
        {
          id: "responsable",
          title: "Qui est responsable de vos données",
          content: (
            <>
              <p>La société qui gère Magifin est responsable de vos données, au sens du RGPD.</p>
              <CompanyDetails />
            </>
          ),
        },
        {
          id: "donnees",
          title: "Les données que nous utilisons",
          content: (
            <>
              <Facts
                items={[
                  {
                    label: "Votre compte",
                    value: "Votre e-mail, votre prénom, votre nom si vous le donnez, et votre mot de passe chiffré.",
                  },
                  {
                    label: "Vos réponses",
                    value:
                      "Votre commune, votre situation familiale, votre travail, vos revenus, vos dépenses et votre logement. Aussi celles qui concernent votre partenaire et les personnes à votre charge.",
                  },
                  {
                    label: "Vos documents",
                    value:
                      "Les fichiers que vous ajoutez à votre espace. Ils peuvent contenir votre nom, votre adresse et votre numéro national. Magifin les garde pour vous et n'utilise que les montants et les cases cochées.",
                  },
                  {
                    label: "Une demande d'assurance",
                    value:
                      "Votre nom, votre e-mail, votre téléphone, votre date de naissance, le moment où vous appeler et vos choix.",
                  },
                  {
                    label: "Données techniques",
                    value:
                      "Votre adresse IP, votre navigateur et l'heure des visites, pour faire fonctionner et protéger le site.",
                  },
                ]}
              />
              <p>
                Pour créer un compte, seuls l&apos;e-mail, le prénom et le mot de passe sont obligatoires. Certaines
                questions sont nécessaires pour calculer un résultat. Vous pouvez passer les autres.
              </p>
              <p>
                Si vous répondez pour votre partenaire ou pour une autre personne adulte, demandez-lui d&apos;abord son
                accord.
              </p>
            </>
          ),
        },
        {
          id: "sante",
          title: "Les questions sur le handicap",
          content: (
            <p>
              Un handicap reconnu diminue l&apos;impôt, c&apos;est pourquoi le questionnaire en parle. C&apos;est une
              donnée de santé, que la loi protège plus que les autres. Vous n&apos;êtes pas obligé de répondre. Si vous
              le faites, vous acceptez que Magifin l&apos;utilise pour calculer votre impôt, et pour rien d&apos;autre.
              Pour retirer votre accord, décochez la réponse.
            </p>
          ),
        },
        {
          id: "raisons",
          title: "Pourquoi nous les utilisons",
          content: (
            <>
              <p>La loi demande une raison précise, appelée base légale, pour chaque utilisation.</p>
              <Facts
                items={[
                  {
                    label: "Calculer votre impôt, garder vos simulations et vos documents",
                    value: "C'est le service que vous nous demandez (exécution du contrat).",
                  },
                  {
                    label: "Transmettre votre demande d'assurance",
                    value: "Seulement si vous cochez la case prévue (votre consentement).",
                  },
                  {
                    label: "Calculer avec une donnée de santé",
                    value: "Seulement si vous répondez à cette question (votre consentement explicite).",
                  },
                  {
                    label: "Protéger le site et corriger les erreurs",
                    value: "Pour offrir un service sûr à tout le monde (notre intérêt légitime).",
                  },
                ]}
              />
              <p>
                Magifin ne prend aucune décision automatique qui a un effet juridique pour vous. Le résultat est une
                estimation, et c&apos;est vous qui décidez.
              </p>
            </>
          ),
        },
        {
          id: "destinataires",
          title: "Qui les reçoit",
          content: (
            <>
              <Facts
                items={[
                  { label: "Supabase", value: "Garde les comptes, les simulations et les documents, à Francfort." },
                  { label: "Vercel", value: "Fait fonctionner le site et les calculs, à Francfort." },
                  {
                    label: "Assurances Maron",
                    value:
                      "Reçoit seulement votre demande d'assurance, si vous l'acceptez. Maron est ensuite responsable de ces informations. Vos revenus, votre déclaration et vos documents ne sont pas transmis.",
                  },
                ]}
              />
              <p>
                Magifin n&apos;envoie rien au SPF Finances. Nous communiquons des données à une autorité seulement si la
                loi nous y oblige.
              </p>
            </>
          ),
        },
        {
          id: "hors-ue",
          title: "En dehors de l'Union européenne",
          content: (
            <p>
              Vos données sont gardées en Allemagne. Vercel et Supabase sont des sociétés établies aussi en dehors de
              l&apos;Union européenne, et certaines données techniques ou d&apos;assistance peuvent y être traitées. Dans
              ce cas, elles sont protégées par le cadre de protection des données entre l&apos;Union européenne et les
              États-Unis pour Vercel, et par les clauses contractuelles types de la Commission européenne pour Supabase.
            </p>
          ),
        },
        {
          id: "duree",
          title: "Combien de temps nous les gardons",
          content: (
            <Facts
              items={[
                {
                  label: "Sans compte",
                  value:
                    "Magifin ne garde pas vos réponses. Elles restent dans votre navigateur, et vos documents aussi, 24 heures au maximum.",
                },
                {
                  label: "Avec un compte",
                  value: "Tant que votre compte existe, ou jusqu'à ce que vous supprimiez la simulation ou le document. Quand vous supprimez votre compte, tout est effacé tout de suite.",
                },
                {
                  label: "Une demande d'assurance",
                  value:
                    "Si vous l'annulez avant sa transmission, elle est effacée. Après, nous gardons une trace de son annulation tant que votre compte existe.",
                },
                {
                  label: "Données techniques",
                  value: "Le temps nécessaire pour protéger le site et corriger une erreur.",
                },
              ]}
            />
          ),
        },
        {
          id: "droits",
          title: "Vos droits (RGPD)",
          content: (
            <>
              <p>Vous pouvez à tout moment :</p>
              <ul>
                <li>voir les données que nous avons sur vous, et en recevoir une copie ;</li>
                <li>les corriger ;</li>
                <li>les effacer vous-même, avec tout votre compte, dans « Mon compte », puis « Mon profil » ;</li>
                <li>les recevoir dans un format que vous pouvez donner à un autre service ;</li>
                <li>limiter leur utilisation, ou vous y opposer ;</li>
                <li>retirer un accord que vous avez donné. Ce qui a été fait avant reste valable.</li>
              </ul>
              <p>
                <WriteToUs /> Nous répondons dans le mois, et c&apos;est gratuit. Nous pouvons vous demander une preuve
                de votre identité, pour ne pas donner vos données à quelqu&apos;un d&apos;autre.
              </p>
              <p>
                Vous n&apos;êtes pas d&apos;accord avec notre réponse ? Vous pouvez introduire une plainte auprès de
                l&apos;Autorité de protection des données, rue de la Presse 35, 1000 Bruxelles,{" "}
                <TextLink href="mailto:contact@apd-gba.be">contact@apd-gba.be</TextLink>,{" "}
                <TextLink href="https://www.autoriteprotectiondonnees.be">autoriteprotectiondonnees.be</TextLink>.
              </p>
            </>
          ),
        },
        {
          id: "protection",
          title: "Comment nous les protégeons",
          content: (
            <p>
              Les échanges sont chiffrés, et chaque compte n&apos;ouvre que ses propres données. La page{" "}
              <TextLink href="/securite">Sécurité et données</TextLink> l&apos;explique en détail. Si un incident met vos
              données en danger, nous prévenons l&apos;Autorité de protection des données, et vous aussi quand le risque
              est élevé.
            </p>
          ),
        },
        {
          id: "changements",
          title: "Si ce texte change",
          content: (
            <p>
              La date en haut de la page montre la dernière version. Si un changement est important pour vous, nous vous
              prévenons par e-mail avant qu&apos;il s&apos;applique.
            </p>
          ),
        },
      ]}
    />
  )
}
