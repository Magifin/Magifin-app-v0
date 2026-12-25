import { beforeEach, describe, expect, it, vi } from "vitest"
import { addDocument, deleteDocument, formatFileSize, getFileProblem } from "@/lib/documents"

const calls: string[] = []
let failing: "upload" | "insert" | "removeFile" | null = null
const result = (name: "upload" | "insert" | "removeFile", data: unknown = null) =>
  Promise.resolve(failing === name ? { data: null, error: new Error("no") } : { data, error: null })

vi.mock("@/lib/supabase/client", () => ({
  createClient: () => ({
    auth: { getSession: () => Promise.resolve({ data: { session: { user: { id: "user-1" } } } }) },
    storage: {
      from: () => ({
        upload: (path: string, _file: Blob, options: { contentType: string }) => {
          calls.push(`upload ${path.replace(/[0-9a-f-]{36}/, "ID")} ${options.contentType}`)
          return result("upload")
        },
        remove: ([path]: string[]) => {
          calls.push(`remove file ${path.replace(/[0-9a-f-]{36}/, "ID")}`)
          return result("removeFile")
        },
      }),
    },
    from: () => ({
      insert: (row: Record<string, unknown>) => {
        calls.push(`insert ${row.name} ${row.category} ${row.tax_year}`)
        return { select: () => ({ single: () => result("insert", { id: "1", ...row }) }) }
      },
      delete: () => ({
        eq: (_column: string, id: string) => {
          calls.push(`delete row ${id}`)
          return Promise.resolve({ error: null })
        },
      }),
    }),
  }),
}))

const photo = new File(["abc"], "Ma fiche.HEIC")

beforeEach(() => {
  calls.length = 0
  failing = null
})

describe("files kept by a user", () => {
  it("accepts a PDF or a photo up to 10 MB", () => {
    expect(getFileProblem({ name: "a.PDF", size: 10 * 1024 * 1024 })).toBeNull()
    expect(getFileProblem({ name: "a.pdf", size: 10 * 1024 * 1024 + 1 })).toMatch("10 Mo")
    expect(getFileProblem({ name: "a.pdf", size: 0 })).toMatch("vide")
    for (const name of ["a.html", "a.svg", "a.pdf.exe", "pdf.", "constructor"]) {
      expect(getFileProblem({ name, size: 5 })).toMatch("PDF ou une photo")
    }
  })

  it("puts the file in the folder of its owner, without its own name in the address", async () => {
    await addDocument(photo, "proofs", 2025)
    expect(calls).toEqual(["upload user-1/ID.heic image/heic", "insert Ma fiche.HEIC proofs 2025"])
  })

  it("leaves nothing behind when it fails", async () => {
    failing = "upload"
    await expect(addDocument(photo, "other", null)).rejects.toThrow("n'a pas été ajouté")
    expect(calls).toHaveLength(1)

    calls.length = 0
    failing = "insert"
    await expect(addDocument(photo, "other", null)).rejects.toThrow("n'a pas été ajouté")
    expect(calls.at(-1)).toBe("remove file user-1/ID.heic")
  })

  it("keeps a document in the list when its file could not be deleted", async () => {
    const document = await addDocument(photo, "other", null)
    calls.length = 0
    failing = "removeFile"
    await expect(deleteDocument(document)).rejects.toThrow("n'a pas été supprimé")
    expect(calls).toEqual(["remove file user-1/ID.heic"])

    failing = null
    await deleteDocument(document)
    expect(calls.at(-1)).toBe("delete row 1")
  })

  it("shows sizes in French", () => {
    expect(formatFileSize(10)).toBe("1 Ko")
    expect(formatFileSize(2.5 * 1024 * 1024)).toBe("2,5 Mo")
  })
})
