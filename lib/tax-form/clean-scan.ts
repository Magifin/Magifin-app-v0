/*
 * Prepares a scan or a photo for text recognition: even light, straight lines, no table borders.
 * Borders next to digits are the main cause of wrong amounts.
 */

export interface GrayImage {
  /** One byte per pixel, from 0 (black) to 255 (white) */
  data: Uint8Array
  width: number
  height: number
}

/** Pixels darker than this share of the paper around them are ink */
const INK = 0.78
const MAX_ANGLE = 6

/** Each pixel compared with the paper around it, so that a shadow becomes white */
function evenLight({ data, width, height }: GrayImage): GrayImage {
  const radius = Math.round(width / 50)
  const stride = width + 1
  const sums = new Float64Array(stride * (height + 1))
  for (let y = 0; y < height; y++) {
    let row = 0
    for (let x = 0; x < width; x++) {
      row += data[y * width + x]
      sums[(y + 1) * stride + x + 1] = sums[y * stride + x + 1] + row
    }
  }
  const result = new Uint8Array(data.length)
  for (let y = 0; y < height; y++) {
    const top = Math.max(0, y - radius)
    const bottom = Math.min(height, y + radius + 1)
    for (let x = 0; x < width; x++) {
      const left = Math.max(0, x - radius)
      const right = Math.min(width, x + radius + 1)
      const sum =
        sums[bottom * stride + right] - sums[top * stride + right] - sums[bottom * stride + left] + sums[top * stride + left]
      const paper = sum / ((bottom - top) * (right - left))
      result[y * width + x] = Math.min(255, (data[y * width + x] / Math.max(paper, 1)) * 255)
    }
  }
  return { data: result, width, height }
}

const isInk = (value: number) => value < INK * 255

/** Degrees by which the lines of text go down to the right. Straight lines give the sharpest rows. */
function findAngle({ data, width, height }: GrayImage): number {
  const points: number[] = []
  const margin = Math.round(width / 12)
  for (let y = margin; y < height - margin; y += 2) {
    for (let x = margin; x < width - margin; x += 3) if (isInk(data[y * width + x])) points.push(x, y)
  }
  const sharpness = (angle: number) => {
    const slope = Math.tan((angle * Math.PI) / 180)
    const rows = new Float64Array(Math.ceil((height + width) / 2))
    for (let i = 0; i < points.length; i += 2) {
      const row = Math.floor((points[i + 1] - points[i] * slope + width / 4) / 2)
      if (row >= 0 && row < rows.length) rows[row]++
    }
    let total = 0
    for (let i = 1; i < rows.length; i++) total += (rows[i] - rows[i - 1]) ** 2
    return total
  }
  const best = (from: number, to: number, step: number) => {
    let winner = 0
    let highest = -1
    for (let angle = from; angle <= to + step / 2; angle += step) {
      const value = sharpness(angle)
      if (value > highest) [winner, highest] = [angle, value]
    }
    return winner
  }
  const rough = best(-MAX_ANGLE, MAX_ANGLE, 0.5)
  return best(rough - 0.4, rough + 0.4, 0.1)
}

function straighten(image: GrayImage, angle: number): GrayImage {
  if (Math.abs(angle) < 0.05) return image
  const { data, width, height } = image
  const cos = Math.cos((angle * Math.PI) / 180)
  const sin = Math.sin((angle * Math.PI) / 180)
  const result = new Uint8Array(data.length).fill(255)
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const dx = x - width / 2
      const dy = y - height / 2
      const sourceX = cos * dx - sin * dy + width / 2
      const sourceY = sin * dx + cos * dy + height / 2
      const x0 = Math.floor(sourceX)
      const y0 = Math.floor(sourceY)
      if (x0 < 0 || y0 < 0 || x0 >= width - 1 || y0 >= height - 1) continue
      const fx = sourceX - x0
      const fy = sourceY - y0
      const at = y0 * width + x0
      result[y * width + x] =
        (data[at] * (1 - fx) + data[at + 1] * fx) * (1 - fy) + (data[at + width] * (1 - fx) + data[at + width + 1] * fx) * fy
    }
  }
  return { data: result, width, height }
}

/** Whitens every unbroken line of ink that is longer than a letter */
function removeBorders({ data, width, height }: GrayImage): GrayImage {
  const result = data.slice()
  const clear = (count: number, length: number, longest: number, at: (line: number, position: number) => number, side: number) => {
    for (let line = 1; line < count - 1; line++) {
      let start = 0
      for (let position = 0; position <= length; position++) {
        if (position < length && isInk(data[at(line, position)])) continue
        if (position - start > longest) {
          for (let i = start; i < position; i++) for (const shift of [-side, 0, side]) result[at(line, i) + shift] = 255
        }
        start = position + 1
      }
    }
  }
  clear(height, width, width / 28, (y, x) => y * width + x, width)
  clear(width, height, width / 42, (x, y) => y * width + x, 1)
  return { data: result, width, height }
}

export function cleanScan(source: GrayImage): GrayImage {
  const even = evenLight(source)
  return removeBorders(straighten(even, findAngle(even)))
}
