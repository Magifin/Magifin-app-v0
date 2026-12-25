import { extractTaxForm, type PlacedText, type TaxFormContent } from "./extract"
import { extractCertificate, type CertificateContent } from "./extract-certificate"

/** A document that can't be used, with a message for the user */
export class TaxFormError extends Error {}

const MAX_BYTES = 20 * 1024 * 1024

interface Messages {
  /** Completes "choose the PDF ..." */
  source: string
  nothingFound: string
}

/** Reads a PDF in the browser. The file is not sent anywhere. */
async function readPdf<T>(file: File, extract: (pages: PlacedText[][]) => T | null, messages: Messages): Promise<T> {
  if (file.size > MAX_BYTES) throw new TaxFormError("Ce fichier est trop lourd. Le maximum est de 20 Mo.")
  const data = new Uint8Array(await file.arrayBuffer())
  if (!new TextDecoder("latin1").decode(data.subarray(0, 1024)).includes("%PDF-")) {
    throw new TaxFormError(`Ce fichier n'est pas un PDF. Choisissez le PDF ${messages.source}.`)
  }

  const { getDocument, GlobalWorkerOptions } = await import("pdfjs-dist/legacy/build/pdf.mjs")
  GlobalWorkerOptions.workerSrc = new URL("pdfjs-dist/legacy/build/pdf.worker.min.mjs", import.meta.url).toString()
  const task = getDocument({ data, verbosity: 0 })
  try {
    const document = await task.promise
    const pages = []
    for (let number = 1; number <= document.numPages; number++) {
      const { items } = await (await document.getPage(number)).getTextContent()
      pages.push(
        items.flatMap((item) =>
          "str" in item ? [{ text: item.str, x: item.transform[4], y: item.transform[5], width: item.width }] : [],
        ),
      )
    }
    const content = extract(pages)
    if (content) return content
    const hasText = pages.flat().some(({ text }) => text.trim())
    throw new TaxFormError(
      hasText
        ? messages.nothingFound
        : `Ce document est une image. Magifin ne lit pas encore les scans et les photos : choisissez le PDF ${messages.source}.`,
    )
  } catch (error) {
    if (error instanceof TaxFormError) throw error
    if (error instanceof Error && error.name === "PasswordException") {
      throw new TaxFormError("Ce PDF est protégé par un mot de passe. Enregistrez-le sans mot de passe, puis réessayez.")
    }
    throw new TaxFormError(`Ce PDF n'a pas pu être lu. Choisissez à nouveau le PDF ${messages.source}, puis réessayez.`)
  } finally {
    await task.destroy()
  }
}

export const readTaxFormPdf = (file: File): Promise<TaxFormContent> =>
  readPdf(file, extractTaxForm, {
    source: "téléchargé sur MyMinfin",
    nothingFound:
      "Nous n'avons trouvé aucun montant de déclaration dans ce document. Vérifiez que vous avez choisi le bon fichier.",
  })

export const readCertificatePdf = (file: File): Promise<CertificateContent> =>
  readPdf(file, extractCertificate, {
    source: "reçu de votre employeur, ou téléchargé sur MyMinfin",
    nothingFound:
      "Ce document n'est pas une fiche fiscale. Son titre contient normalement « 281 », par exemple 281.10 pour un salaire. Une fiche de paie du mois ne suffit pas.",
  })
