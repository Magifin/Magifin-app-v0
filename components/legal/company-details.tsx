import { Facts, TextLink } from "@/components/legal/legal-page"
import { COMPANY } from "@/lib/company"

const MISSING = "Sera ajouté avant l'ouverture au public"

export const CompanyDetails = () => (
  <Facts
    items={[
      { label: "Société", value: COMPANY.name ?? MISSING },
      { label: "Adresse", value: COMPANY.address ?? MISSING },
      { label: "Numéro d'entreprise (BCE) et TVA", value: COMPANY.number ?? MISSING },
      { label: "E-mail", value: <ContactEmail /> },
      { label: "Téléphone", value: COMPANY.phone ?? MISSING },
    ]}
  />
)

export const ContactEmail = () =>
  COMPANY.email ? <TextLink href={`mailto:${COMPANY.email}`}>{COMPANY.email}</TextLink> : MISSING

/** "Écrivez-nous", with the address once it exists */
export const WriteToUs = () =>
  COMPANY.email ? (
    <>
      Écrivez à <TextLink href={`mailto:${COMPANY.email}`}>{COMPANY.email}</TextLink>.
    </>
  ) : (
    <>
      Écrivez-nous à l&apos;adresse e-mail des <TextLink href="/mentions-legales">mentions légales</TextLink>.
    </>
  )
