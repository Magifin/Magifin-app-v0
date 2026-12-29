import { extractTaxForm, type PlacedText, type TaxFormContent } from "./extract"
import { extractCertificate, extractScannedCertificate, isTaxReturn, type CertificateContent } from "./extract-certificate"
import { extractGains, extractScannedGains, type GainsPaper } from "./extract-gains"
import { extractPayslip, extractScannedPayslip, type Payslip } from "./extract-payslip"
import { findMunicipalities } from "./find-municipalities"
import { recognisePages, SCAN_SIZE } from "./recognise-text"

/** A document that can't be used, with a message for the user */
export class TaxFormError extends Error {}

const MAX_BYTES = 20 * 1024 * 1024
/** A certificate has one or two pages. Reading a page of a scan takes a few seconds. */
const MAX_SCANNED_PAGES = 3

async function readBytes(file: File): Promise<Uint8Array> {
  if (file.size > MAX_BYTES) throw new TaxFormError("Ce fichier est trop lourd. Le maximum est de 20 Mo.")
  return new Uint8Array(await file.arrayBuffer())
}

const isPdf = (data: Uint8Array) => new TextDecoder("latin1").decode(data.subarray(0, 1024)).includes("%PDF-")

interface PdfContent {
  pages: PlacedText[][]
  /** The first pages as images, for a scan */
  render: () => Promise<HTMLCanvasElement[]>
}

/** Opens a PDF in the browser. The file is not sent anywhere. */
async function withPdf<T>(data: Uint8Array, source: string, onOpen: (pdf: PdfContent) => T | Promise<T>): Promise<T> {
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
    const render = async () => {
      const canvases = []
      for (let number = 1; number <= Math.min(document.numPages, MAX_SCANNED_PAGES); number++) {
        const page = await document.getPage(number)
        const { width, height } = page.getViewport({ scale: 1 })
        const viewport = page.getViewport({ scale: SCAN_SIZE / Math.max(width, height) })
        const canvas = window.document.createElement("canvas")
        canvas.width = Math.round(viewport.width)
        canvas.height = Math.round(viewport.height)
        await page.render({ canvas, viewport }).promise
        canvases.push(canvas)
      }
      return canvases
    }
    return await onOpen({ pages, render })
  } catch (error) {
    if (error instanceof TaxFormError) throw error
    if (error instanceof Error && error.name === "PasswordException") {
      throw new TaxFormError("Ce PDF est protégé par un mot de passe. Enregistrez-le sans mot de passe, puis réessayez.")
    }
    throw new TaxFormError(`Ce PDF n'a pas pu être lu. Choisissez à nouveau le PDF ${source}, puis réessayez.`)
  } finally {
    await task.destroy()
  }
}

const hasText = (pages: PlacedText[][]) => pages.flat().some(({ text }) => text.trim())

export interface ReadTaxForm {
  /** What is sent to the server */
  content: TaxFormContent
  /** INS codes of the municipalities in its addresses. They stay in the browser until the user confirms one. */
  municipalities: string[]
}

export async function readTaxFormPdf(file: File): Promise<ReadTaxForm> {
  const source = "téléchargé sur MyMinfin"
  const data = await readBytes(file)
  if (!isPdf(data)) throw new TaxFormError(`Ce fichier n'est pas un PDF. Choisissez le PDF ${source}.`)
  return withPdf(data, source, ({ pages }) => {
    const content = extractTaxForm(pages)
    if (content) return { content, municipalities: findMunicipalities(pages) }
    throw new TaxFormError(
      hasText(pages)
        ? "Nous n'avons trouvé aucun montant de déclaration dans ce document. Vérifiez que vous avez choisi le bon fichier."
        : `Ce document est une image. Une déclaration a trop de pages et de cases pour être lue ainsi : choisissez le PDF ${source}.`,
    )
  })
}

const NOT_A_CERTIFICATE =
  "Magifin n'a reconnu ni une fiche fiscale, ni une déclaration. Le titre d'une fiche contient « 281 », par exemple 281.10 pour un salaire."

/** A tax return was chosen where a certificate is expected */
export class TaxReturnError extends TaxFormError {
  constructor() {
    super("Ce document est une déclaration, pas une fiche fiscale.")
  }
}

/** A tax certificate of a whole year, or the payslip of one month */
export type ReadIncomePaper = ({ content: CertificateContent } | { payslip: Payslip }) & {
  /** Read from an image, where a digit can be wrong */
  isScan: boolean
}

type Picture = HTMLCanvasElement | ImageBitmap

const recognise = (pictures: Picture[]) =>
  recognisePages(pictures).catch(() => {
    throw new TaxFormError("Cette image n'a pas pu être lue. Vérifiez votre connexion, puis réessayez.")
  })

/** Opens a photo, the right way up */
async function withPicture<T>(file: File, onOpen: (picture: Picture) => Promise<T>): Promise<T> {
  const picture = await createImageBitmap(file, { imageOrientation: "from-image" }).catch(() => {
    throw new TaxFormError("Ce fichier n'a pas pu être ouvert. Choisissez un PDF, ou une photo en JPG ou PNG.")
  })
  try {
    return await onOpen(picture)
  } finally {
    picture.close()
  }
}

async function readScan(pictures: Picture[]): Promise<ReadIncomePaper> {
  const readings = await recognise(pictures)
  if (readings.some(isTaxReturn)) throw new TaxReturnError()
  const content = extractScannedCertificate(...readings)
  if (content) return { content, isScan: true }
  const payslip = extractScannedPayslip(...readings)
  if (payslip) return { payslip, isScan: true }
  throw new TaxFormError(
    "Nous n'avons pas reconnu de fiche sur cette image. Prenez la page entière, bien droite et bien éclairée.",
  )
}

/** Reads a certificate or a payslip from a PDF, a scan or a photo */
export async function readIncomePaper(file: File): Promise<ReadIncomePaper> {
  const data = await readBytes(file)
  if (isPdf(data)) {
    return withPdf(data, "reçu de votre employeur, ou téléchargé sur MyMinfin", async ({ pages, render }) => {
      if (!hasText(pages)) return readScan(await render())
      if (isTaxReturn(pages)) throw new TaxReturnError()
      const content = extractCertificate(pages)
      if (content) return { content, isScan: false }
      const payslip = extractPayslip(pages)
      if (payslip) return { payslip, isScan: false }
      throw new TaxFormError(NOT_A_CERTIFICATE)
    })
  }
  return withPicture(file, (picture) => readScan([picture]))
}

/** Reads the gains on the statement of a bank or a platform from a PDF, a scan or a photo */
export async function readGainsPaper(file: File): Promise<GainsPaper & { isScan: boolean }> {
  const found = (paper: GainsPaper | null, isScan: boolean) => {
    if (paper) return { ...paper, isScan }
    throw new TaxFormError(
      "Nous n'avons pas trouvé de plus-values dans ce document. Choisissez l'aperçu annuel de vos plus-values et moins-values, ou tapez les montants.",
    )
  }
  const scan = async (pictures: Picture[]) => found(extractScannedGains(...(await recognise(pictures))), true)
  const data = await readBytes(file)
  if (!isPdf(data)) return withPicture(file, (picture) => scan([picture]))
  return withPdf(data, "reçu de votre banque ou de votre plateforme", async ({ pages, render }) =>
    hasText(pages) ? found(extractGains(pages), false) : scan(await render()),
  )
}
