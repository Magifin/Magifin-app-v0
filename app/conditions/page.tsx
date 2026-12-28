import type { Metadata } from "next"
import { CompanyDetails, WriteToUs } from "@/components/legal/company-details"
import { LegalPage, TextLink } from "@/components/legal/legal-page"
import { PRICES } from "@/lib/offers"

export const metadata: Metadata = { title: "Conditions d'utilisation | Magifin" }

export default function TermsPage() {
  return (
    <LegalPage
      title="Conditions d'utilisation"
      intro="Les règles entre vous et Magifin. En créant un compte, vous les acceptez."
      sections={[
        { id: "qui", title: "1. Qui nous sommes", content: <CompanyDetails /> },
        {
          id: "service",
          title: "2. Ce que Magifin fait",
          content: (
            <>
              <p>
                Magifin estime votre impôt à partir de vos réponses et de vos documents. Il vous montre les avantages à
                vérifier et vous aide à remplir votre déclaration.
              </p>
              <p>Magifin ne fait pas ceci :</p>
              <ul>
                <li>envoyer votre déclaration. Vous l&apos;envoyez vous-même dans MyMinfin ;</li>
                <li>parler au nom du SPF Finances, dont il est indépendant ;</li>
                <li>remplacer un comptable, un conseiller fiscal ou un avocat pour une situation particulière ;</li>
                <li>vendre des assurances ou des placements.</li>
              </ul>
            </>
          ),
        },
        {
          id: "resultat",
          title: "3. Votre résultat est une estimation",
          content: (
            <>
              <p>
                Nous suivons les règles fiscales officielles et nous vérifions nos calculs. Le résultat dépend aussi de
                ce que vous répondez, et certaines situations ne sont pas encore prévues. Le montant définitif est celui
                de votre avertissement-extrait de rôle.
              </p>
              <p>
                Pour une année dont les règles ne sont pas encore toutes officielles, Magifin indique que
                l&apos;estimation est provisoire.
              </p>
              <p>
                La liste des codes postaux et des villages vient des adresses officielles BeST Address du SPF BOSA (licence
                CC BY 4.0), complétée par Magifin.
              </p>
            </>
          ),
        },
        {
          id: "compte",
          title: "4. Votre compte",
          content: (
            <ul>
              <li>Vous avez au moins 18 ans, ou l&apos;accord de vos parents.</li>
              <li>Vous donnez des informations exactes, et vous gardez votre mot de passe pour vous.</li>
              <li>
                Vous pouvez faire une simulation pour un proche qui est d&apos;accord. Pour un usage professionnel,
                demandez d&apos;abord notre accord.
              </li>
              <li>Vous n&apos;essayez pas de bloquer le site, ni d&apos;ouvrir les données d&apos;une autre personne.</li>
            </ul>
          ),
        },
        {
          id: "declaration",
          title: "5. Votre déclaration reste la vôtre",
          content: (
            <p>
              Vérifiez chaque montant avant d&apos;envoyer votre déclaration, et gardez vos preuves. Vous êtes
              responsable de ce que vous déclarez, comme avec le formulaire papier.
            </p>
          ),
        },
        {
          id: "prix",
          title: "6. Les prix et le paiement",
          content: (
            <>
              <p>
                Le compte gratuit reste gratuit. <strong>Le paiement n&apos;est pas encore ouvert.</strong> Les prix
                prévus sont de {PRICES.declaration} € par déclaration, {PRICES.month} € par mois ou {PRICES.year} € par
                an, TVA comprise. Ils sont sur la page <TextLink href="/offres?from=home">Prix</TextLink>.
              </p>
              <p>Quand le paiement ouvrira :</p>
              <ul>
                <li>vous verrez le prix total et ce qu&apos;il contient avant de payer ;</li>
                <li>vous recevrez une confirmation par e-mail ;</li>
                <li>un prix ne changera jamais pour une déclaration déjà payée ;</li>
                <li>
                  un abonnement pourra être arrêté à tout moment, pour la fin de la période déjà payée. Nous vous
                  préviendrons avant de le renouveler.
                </li>
              </ul>
            </>
          ),
        },
        {
          id: "retractation",
          title: "7. Changer d'avis dans les 14 jours",
          content: (
            <>
              <p>
                Après un achat, vous avez 14 jours pour l&apos;annuler, sans donner de raison. Vous le ferez avec un
                bouton dans votre compte, ou en nous écrivant. Nous vous remboursons dans les 14 jours qui suivent, par
                le même moyen de paiement.
              </p>
              <p>
                Si vous nous demandez de commencer tout de suite et que vous annulez ensuite, nous pouvons garder la
                partie du prix qui correspond à ce que vous avez déjà utilisé. Nous vous le dirons clairement avant le
                paiement.
              </p>
              <p>
                Modèle à copier : « Je vous informe que j&apos;annule mon achat de [nom de l&apos;offre], fait le
                [date]. [Votre nom, votre adresse, la date du jour] »
              </p>
            </>
          ),
        },
        {
          id: "assurances",
          title: "8. Les demandes d'assurance",
          content: (
            <p>
              Si vous demandez une offre, Magifin transmet votre demande à Assurances Maron, courtier inscrit à la FSMA
              sous le numéro 048305. Le conseil, l&apos;offre et le contrat viennent de Maron. Votre demande est gratuite
              et ne vous engage à rien.
            </p>
          ),
        },
        {
          id: "responsabilite",
          title: "9. Notre responsabilité",
          content: (
            <>
              <p>
                Nous faisons notre travail avec soin. Si le service ne fait pas ce qui est prévu, vous gardez tous les
                droits que la loi donne aux consommateurs, dont la garantie légale de conformité des services numériques.
              </p>
              <p>
                Nous ne sommes pas responsables d&apos;une erreur qui vient d&apos;une réponse inexacte ou incomplète, ni
                d&apos;une panne d&apos;un service que nous ne gérons pas, comme MyMinfin.
              </p>
              <p>
                Rien dans ce texte ne limite notre responsabilité en cas de fraude, de faute grave ou de dommage à une
                personne, ni quand nous ne faisons pas l&apos;essentiel de ce que nous avons promis.
              </p>
            </>
          ),
        },
        {
          id: "fin",
          title: "10. Arrêter",
          content: (
            <p>
              Vous pouvez arrêter d&apos;utiliser Magifin quand vous voulez et demander la suppression de votre compte.{" "}
              <WriteToUs /> Nous pouvons fermer un compte qui ne respecte pas ces règles. Sauf urgence, nous vous
              prévenons d&apos;abord et vous laissons le temps de récupérer vos documents.
            </p>
          ),
        },
        {
          id: "changements",
          title: "11. Si ces conditions changent",
          content: (
            <p>
              Nous vous prévenons par e-mail au moins 30 jours avant un changement important. Si vous n&apos;êtes pas
              d&apos;accord, vous pouvez arrêter avant cette date. La part déjà payée et pas encore utilisée est alors
              remboursée.
            </p>
          ),
        },
        {
          id: "desaccord",
          title: "12. En cas de désaccord",
          content: (
            <>
              <p>
                Parlez-nous-en d&apos;abord. <WriteToUs /> Si nous ne trouvons pas de solution, le Service de médiation
                pour le consommateur peut vous aider gratuitement : boulevard du Roi Albert II 8 boîte 1, 1000 Bruxelles,
                02 702 52 20,{" "}
                <TextLink href="mailto:contact@mediationconsommateur.be">contact@mediationconsommateur.be</TextLink>.
              </p>
              <p>
                Le droit belge s&apos;applique. Vous pouvez toujours vous adresser au tribunal de votre domicile.
              </p>
            </>
          ),
        },
      ]}
    />
  )
}
