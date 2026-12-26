const FOLDER = "https://fin.belgium.be/sites/default/files/media/documents"

/** The official preparatory document (Wallonia), per declaration year and part */
const FORMS: Record<number, Record<number, { file: string; firstPage: number }>> = {
  2026: {
    1: { file: "doc-preparatoire-partie-1-rw-2026.pdf", firstPage: 1 },
    // Part 2 is a separate file, but its page numbers continue those of part 1
    2: { file: "doc-preparatoire-partie-2-2026.pdf", firstPage: 15 },
  },
}

/** Opens the official form at the page printed on the paper. Null when Magifin does not know the form of that year. */
export function officialFormUrl(filingYear: number, part: number, page: number): string | null {
  const form = FORMS[filingYear]?.[part]
  return form ? `${FOLDER}/${form.file}#page=${page - form.firstPage + 1}` : null
}
