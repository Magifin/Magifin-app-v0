/** A tax return that was dropped on another page. It stays in this browser, until the import page takes it. */
let waiting: File | null = null

export const handOverTaxReturn = (file: File) => {
  waiting = file
}

/** Gives the file once */
export function takeTaxReturn(): File | null {
  const file = waiting
  waiting = null
  return file
}
