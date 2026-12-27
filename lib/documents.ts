import { createClient } from "@/lib/supabase/client"
import type { StoredDocument } from "@/lib/supabase/types"

/** The files that a user keeps in Magifin. They go straight from the browser to the private storage. */

export type DocumentCategory = StoredDocument["category"]

export const DOCUMENT_CATEGORIES: { value: DocumentCategory; label: string }[] = [
  { value: "income", label: "Revenus" },
  { value: "advantages", label: "Avantages fiscaux" },
  { value: "proofs", label: "Preuves" },
  { value: "official", label: "Documents officiels" },
  { value: "other", label: "Autres documents" },
]

/** The storage refuses anything else too: scripts 006, 007 and 009 */
const MAX_SIZE = 10 * 1024 * 1024
const MAX_DOCUMENTS = 100
/** The tax return, and two other files */
export const FREE_DOCUMENTS = 3
/** How many files an account can keep. One unlocked declaration is enough for the higher number. */
export const maxDocuments = (unlockedYears: number[]) => (unlockedYears.length > 0 ? MAX_DOCUMENTS : FREE_DOCUMENTS)
const FILE_TYPES: Record<string, string> = {
  pdf: "application/pdf",
  jpg: "image/jpeg",
  jpeg: "image/jpeg",
  png: "image/png",
  webp: "image/webp",
  heic: "image/heic",
}
export const ACCEPTED_FILES = Object.keys(FILE_TYPES)
  .map((extension) => `.${extension}`)
  .join(",")

const extensionOf = (name: string) => name.split(".").pop()?.toLowerCase() ?? ""

/** Why this file can't be kept, or null */
export function getFileProblem(file: { name: string; size: number }): string | null {
  if (!Object.hasOwn(FILE_TYPES, extensionOf(file.name))) return "Choisissez un PDF ou une photo (JPG, PNG, WEBP ou HEIC)."
  if (file.size === 0) return "Ce fichier est vide."
  if (file.size > MAX_SIZE) return "Ce fichier dépasse 10 Mo. Choisissez un fichier plus léger."
  return null
}

export function formatFileSize(bytes: number): string {
  if (bytes < 1024 * 1024) return `${Math.max(1, Math.round(bytes / 1024))} Ko`
  return `${(bytes / 1024 / 1024).toLocaleString("fr-BE", { maximumFractionDigits: 1 })} Mo`
}

export async function listDocuments(): Promise<StoredDocument[]> {
  const { data, error } = await createClient()
    .from("documents")
    .select("*")
    .order("created_at", { ascending: false })
  if (error) throw new Error("Vos fichiers n'ont pas pu être chargés. Rechargez la page pour réessayer.")
  return data as StoredDocument[]
}

/** The copy of this file that is already kept, so that it is not kept twice */
export const findSameDocument = (
  documents: StoredDocument[],
  file: File,
  category: DocumentCategory,
  year: number | null,
) =>
  documents.find(
    (other) =>
      other.name === file.name.slice(-200) &&
      other.size === file.size &&
      other.category === category &&
      other.tax_year === year,
  )

/** With an `id`, answers that already point to this document keep working */
export async function addDocument(
  file: File,
  category: DocumentCategory,
  year: number | null,
  id?: string,
): Promise<StoredDocument> {
  const problem = getFileProblem(file)
  if (problem) throw new Error(problem)
  const failure = new Error("Le fichier n'a pas été ajouté. Veuillez réessayer.")

  const supabase = createClient()
  const {
    data: { session },
  } = await supabase.auth.getSession()
  if (!session) throw new Error("Reconnectez-vous pour ajouter un fichier.")

  const extension = extensionOf(file.name)
  const mimeType = FILE_TYPES[extension]
  // The name typed by the user is never part of the address of the file
  const path = `${session.user.id}/${crypto.randomUUID()}.${extension}`
  const storage = supabase.storage.from("documents")
  // Some browsers don't know the type of a HEIC photo, so it comes from the extension
  const { error: uploadError } = await storage.upload(path, new Blob([file], { type: mimeType }), {
    contentType: mimeType,
  })
  if (uploadError) throw failure

  const { data, error } = await supabase
    .from("documents")
    .insert({ ...(id && { id }), category, tax_year: year, name: file.name.slice(-200), path, mime_type: mimeType, size: file.size })
    .select()
    .single()
  if (error) {
    // Without its row, nobody could find or delete the file
    await storage.remove([path])
    throw failure
  }
  return data as StoredDocument
}

/** The file goes first: a row without a file can still be deleted, but not the other way round */
export async function deleteDocument(document: StoredDocument): Promise<void> {
  const supabase = createClient()
  const { error: fileError } = await supabase.storage.from("documents").remove([document.path])
  const { error } = fileError
    ? { error: fileError }
    : await supabase.from("documents").delete().eq("id", document.id)
  if (error) throw new Error("Le fichier n'a pas été supprimé. Veuillez réessayer.")
}
