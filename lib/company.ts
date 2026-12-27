/**
 * The company behind Magifin, in one place for every legal page.
 * The company does not exist yet. Fill in every line before Magifin opens to the public:
 * the pages then stop saying that they are provisional.
 */
export interface Company {
  /** Name and legal form, for example "Exemple SRL" */
  name: string | null
  address: string | null
  /** Number in the Banque-Carrefour des Entreprises, also the VAT number */
  number: string | null
  email: string | null
  phone: string | null
}

export const COMPANY: Company = {
  name: null,
  address: null,
  number: null,
  email: null,
  phone: null,
}

export const isComplete = (company: Company) => Object.values(company).every(Boolean)

/** Day of the last change in the legal pages */
export const LEGAL_UPDATED = "27 décembre 2026"

export const LEGAL_LINKS = [
  { href: "/confidentialite", label: "Politique de confidentialité" },
  { href: "/conditions", label: "Conditions d'utilisation" },
  { href: "/cookies", label: "Cookies" },
  { href: "/mentions-legales", label: "Mentions légales" },
]
