import { cleanScan, type GrayImage } from "./clean-scan"
import type { PlacedText } from "./extract"

/*
 * Text recognition in the browser, free and without sending the image anywhere. The engine is
 * downloaded from Magifin itself, only when someone chooses a scan or a photo.
 */

/** Longest side in pixels, about 240 dots per inch for an A4 page: letters are then large enough */
export const SCAN_SIZE = 2_830
const SECOND_SIZE = 0.8

type Picture = HTMLCanvasElement | ImageBitmap

function toGray(picture: Picture, scale: number): GrayImage {
  const width = Math.round(picture.width * scale)
  const height = Math.round(picture.height * scale)
  const canvas = document.createElement("canvas")
  canvas.width = width
  canvas.height = height
  const context = canvas.getContext("2d", { willReadFrequently: true })
  if (!context) throw new Error("No canvas")
  context.imageSmoothingQuality = "high"
  // A transparent PNG becomes black without paper under it
  context.fillStyle = "white"
  context.fillRect(0, 0, width, height)
  context.drawImage(picture, 0, 0, width, height)
  const { data: pixels } = context.getImageData(0, 0, width, height)
  const data = new Uint8Array(width * height)
  for (let i = 0; i < data.length; i++) {
    data[i] = pixels[i * 4] * 0.299 + pixels[i * 4 + 1] * 0.587 + pixels[i * 4 + 2] * 0.114
  }
  return { data, width, height }
}

/** A grey image in the simplest format there is */
export const toPgm = ({ data, width, height }: GrayImage) =>
  new Blob([`P5\n${width} ${height}\n255\n`, data as Uint8Array<ArrayBuffer>])

interface RecognisedLine {
  words: { text: string; bbox: { x0: number; x1: number; y0: number; y1: number } }[]
}

/** "45" and "000,00", which some fonts print far apart */
const isOneAmount = (start: string, end: string) => /(?:^|\s)\d{1,3}$/.test(start) && /^\d{3}(?:[., ]|$)/.test(end)

/** Words close to each other become one text, so that "45 000,00" stays one amount */
export const placeLines = (lines: RecognisedLine[]): PlacedText[] =>
  lines.flatMap(({ words }, index) => {
    const items: PlacedText[] = []
    let end = 0
    for (const { text, bbox } of words) {
      const last = items.at(-1)
      if (last && bbox.x0 - end < (bbox.y1 - bbox.y0) * (isOneAmount(last.text, text) ? 1.6 : 0.6)) {
        last.text += ` ${text}`
        last.width = bbox.x1 - last.x
      } else {
        // The recognition already knows what is on one line: keep lines well apart
        items.push({ text, x: bbox.x0, y: -100 * index, width: bbox.x1 - bbox.x0 })
      }
      end = bbox.x1
    }
    return items
  })

/** Every page read twice, in two sizes */
export async function recognisePages(pictures: Picture[]): Promise<[PlacedText[][], PlacedText[][]]> {
  const { createWorker, OEM, PSM } = await import("tesseract.js")
  const language = new URL("@tesseract.js-data/fra/4.0.0_best_int/fra.traineddata.gz", import.meta.url)
  const worker = await new Promise<Awaited<ReturnType<typeof createWorker>>>((resolve, reject) => {
    createWorker("fra", OEM.LSTM_ONLY, {
      workerPath: new URL("tesseract.js/dist/worker.min.js", import.meta.url).toString(),
      corePath: new URL("tesseract.js-core/tesseract-core-simd-lstm.wasm.js", import.meta.url).toString(),
      // The engine adds "/fra.traineddata.gz". After a "#" that is not part of the address.
      langPath: `${language}#`,
      workerBlobURL: false,
      cacheMethod: "none",
      // Without this, some failures leave the page waiting for ever
      errorHandler: reject,
    }).then(resolve, reject)
  })
  try {
    await worker.setParameters({ tessedit_pageseg_mode: PSM.SINGLE_BLOCK, user_defined_dpi: "240" })
    const read = async (picture: Picture, size: number) => {
      const scale = (SCAN_SIZE * size) / Math.max(picture.width, picture.height)
      const { data } = await worker.recognize(toPgm(cleanScan(toGray(picture, scale))), {}, { blocks: true })
      return placeLines((data.blocks ?? []).flatMap((block) => block.paragraphs.flatMap((paragraph) => paragraph.lines)))
    }
    const first: PlacedText[][] = []
    const second: PlacedText[][] = []
    for (const picture of pictures) {
      first.push(await read(picture, 1))
      second.push(await read(picture, SECOND_SIZE))
    }
    return [first, second]
  } finally {
    await worker.terminate()
  }
}
