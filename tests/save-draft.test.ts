import { beforeEach, describe, expect, it, vi } from "vitest"

const reply = (status: number, body: unknown) => new Response(JSON.stringify(body), { status })
const saved = (id: string, updated_at: string) => reply(200, { simulation: { id, updated_at } })

async function load() {
  vi.resetModules()
  const { wizardStore } = await import("@/lib/wizard-store")
  const save = await import("@/lib/save-draft")
  return { store: wizardStore, ...save }
}

describe("saving a simulation", () => {
  const server = vi.fn<(url: string, init: RequestInit) => Promise<Response>>()
  const sent = (call: number) => JSON.parse(String(server.mock.calls[call][1].body))

  beforeEach(() => {
    const storage = new Map<string, string>()
    server.mockReset()
    vi.stubGlobal("window", {})
    vi.stubGlobal("fetch", server)
    vi.stubGlobal("localStorage", {
      getItem: (key: string) => storage.get(key) ?? null,
      setItem: (key: string, value: string) => storage.set(key, value),
      removeItem: (key: string) => storage.delete(key),
    })
  })

  it("leaves a visitor's PDF alone when another open tab hears that they signed in", async () => {
    const eraseWaitingFiles = vi.fn(async () => {})
    vi.doMock("@/lib/waiting-files", () => ({ eraseWaitingFiles }))
    const { store } = await load() // This tab knows nothing of the PDF added in the other one
    store.setUser("someone")
    expect(eraseWaitingFiles).toHaveBeenCalledExactlyOnceWith([])
    vi.doUnmock("@/lib/waiting-files")
  })

  it("lets a forgotten tab take over the draft of the tab on screen, instead of saving its own", async () => {
    const tab = { visibilityState: "visible" }
    vi.stubGlobal("document", tab)
    const { store } = await load()
    store.setUser(null)
    store.setAnswer("annualGrossIncome", 1)

    // Another tab writes a newer draft, and signs in
    const newer = { ...store.getSnapshot(), answers: { ...store.getSnapshot().answers, annualGrossIncome: 2 } }
    localStorage.setItem("magifin_wizard_v1", JSON.stringify(newer))
    tab.visibilityState = "hidden"
    store.setUser("someone")
    expect(store.hasUnsavedChanges()).toBe(false)

    tab.visibilityState = "visible"
    store.hydrate()
    expect(store.getSnapshot().answers.annualGrossIncome).toBe(2)
  })

  it("asks before a new or another simulation replaces answers that are not saved", async () => {
    const { store } = await load()
    expect(store.wouldLoseDraft(null)).toBe(false)
    store.setAnswer("annualGrossIncome", 1)
    expect(store.wouldLoseDraft(null)).toBe(true)
    expect(store.wouldLoseDraft("other")).toBe(true)

    store.editSimulation({ id: "a", savedAt: "1", answers: {} })
    expect(store.wouldLoseDraft(null)).toBe(false)
    expect(store.resumeChanges("a")).toBe(false)
    store.setAnswer("annualGrossIncome", 2)
    expect(store.wouldLoseDraft("a")).toBe(false)
    expect(store.wouldLoseDraft("b")).toBe(true)
  })

  it("goes on with changes that are not saved yet, instead of loading the simulation again", async () => {
    const { store } = await load()
    store.editSimulation({ id: "a", savedAt: "1", answers: {} })
    store.setAnswer("annualGrossIncome", 2)
    expect(store.resumeChanges("b", "children")).toBe(false)
    expect(store.resumeChanges("a", "children", "remplir")).toBe(true)
    expect(store.getSnapshot()).toMatchObject({ currentStepId: "children", returnTab: "remplir" })
    expect(store.getSnapshot().answers.annualGrossIncome).toBe(2)
  })

  it("sends the version the changes start from, and then continues from the new one", async () => {
    const { store, saveDraft } = await load()
    store.editSimulation({ id: "s1", savedAt: "v1", answers: { annualGrossIncome: 1 } })
    store.setAnswer("annualGrossIncome", 2)
    server.mockResolvedValueOnce(saved("s1", "v2")).mockResolvedValueOnce(saved("s1", "v3"))
    await saveDraft()
    expect(sent(0)).toMatchObject({ simulation_id: "s1", saved_at: "v1", name: null })
    expect(store.hasUnsavedChanges()).toBe(false)
    store.setAnswer("annualGrossIncome", 3)
    await saveDraft("Nouveau nom")
    expect(sent(1)).toMatchObject({ simulation_id: "s1", saved_at: "v2", name: "Nouveau nom" })
  })

  it("keeps the answers when another tab saved first, and can keep both versions", async () => {
    const { store, saveDraft, saveDraftAsNew, SaveConflictError } = await load()
    store.editSimulation({ id: "s1", savedAt: "v1", answers: { annualGrossIncome: 1 } })
    store.setAnswer("annualGrossIncome", 2)
    server.mockResolvedValueOnce(reply(409, { error: "modifiée ailleurs" }))
    await expect(saveDraft()).rejects.toBeInstanceOf(SaveConflictError)
    expect(store.getSnapshot()).toMatchObject({ editingSimulationId: "s1", savedAt: "v1" })
    expect(store.getSnapshot().answers.annualGrossIncome).toBe(2)

    server.mockResolvedValueOnce(saved("s2", "v1"))
    expect(await saveDraftAsNew()).toBe("s2")
    expect(sent(1)).toMatchObject({ simulation_id: null, saved_at: null })
    expect(sent(1).wizard_answers.annualGrossIncome).toBe(2)
  })

  it("tells that another tab saved, before anything is saved here", async () => {
    const { store, saveDraft, checkSaved } = await load()
    expect(await checkSaved()).toBeNull()
    store.editSimulation({ id: "s1", savedAt: "v1", answers: {} })
    const found = (updated_at: string) => reply(200, { simulation: { id: "s1", name: "Test", updated_at } })
    server.mockResolvedValueOnce(found("v1"))
    expect(await checkSaved()).toEqual({ name: "Test", changedElsewhere: false })
    server.mockResolvedValueOnce(found("v2"))
    expect(await checkSaved()).toEqual({ name: "Test", changedElsewhere: true })

    // A save of this tab is not a change made elsewhere
    store.setAnswer("annualGrossIncome", 2)
    server.mockResolvedValueOnce(found("v3")).mockResolvedValueOnce(saved("s1", "v3"))
    const check = checkSaved()
    await saveDraft()
    expect(await check).toMatchObject({ changedElsewhere: false })
  })

  it("saves the answers as new when the simulation was deleted in the meantime", async () => {
    const { store, saveDraft } = await load()
    store.editSimulation({ id: "s1", savedAt: "v1", answers: {} })
    store.setAnswer("annualGrossIncome", 2)
    server.mockResolvedValueOnce(reply(404, { error: "x" })).mockResolvedValueOnce(saved("s2", "v1"))
    expect(await saveDraft()).toBe("s2")
    expect(sent(1).simulation_id).toBeNull()
  })

  it("creates one simulation when two pages save at the same moment", async () => {
    const { store, saveDraft } = await load()
    store.setAnswer("annualGrossIncome", 2)
    server.mockResolvedValueOnce(saved("s1", "v1"))
    expect(await Promise.all([saveDraft(), saveDraft()])).toEqual(["s1", "s1"])
    expect(server).toHaveBeenCalledTimes(1)
  })

  it.each([
    ["the message of the server", () => Promise.resolve(reply(422, { error: "Indiquez vos revenus." })), "Indiquez vos revenus."],
    ["plain words without a connection", () => Promise.reject(new TypeError("fetch failed")), "Pas de connexion"],
    ["plain words for an answer it cannot read", () => Promise.resolve(new Response("<html>", { status: 502 })), "Une erreur est survenue"],
  ])("explains a failure with %s", async (_, answer, message) => {
    const { store, saveDraft } = await load()
    store.setAnswer("annualGrossIncome", 2)
    server.mockImplementationOnce(answer)
    await expect(saveDraft()).rejects.toThrow(message)
    expect(store.hasUnsavedChanges()).toBe(true)
  })

  it("moves the documents of a visitor to the account, also when the first time fails", async () => {
    const file = new File(["%PDF"], "declaration.pdf")
    const waiting = [{ id: "waiting-1", file, category: "official", year: 2025, addedAt: Date.now() }]
    const removed: string[] = []
    vi.doMock("@/lib/waiting-files", () => ({
      listWaitingFiles: async () => waiting,
      removeWaitingFile: async (id: string) => void removed.push(id),
      eraseWaitingFiles: async () => {},
    }))
    const addDocument = vi.fn().mockRejectedValueOnce(new Error("offline")).mockResolvedValue({ id: "waiting-1" })
    vi.doMock("@/lib/documents", () => ({ addDocument, findSameDocument: () => undefined, listDocuments: async () => [] }))
    const { store, saveDraft } = await load()
    store.changeAnswers((answers) => ({ ...answers, keptDocuments: { taxReturn: ["waiting-1"] } }))
    store.markResultSeen()
    server.mockResolvedValueOnce(saved("s1", "v1"))

    // The answers are saved even when the document can't be, and it stays for the next time
    await saveDraft()
    expect(removed).toEqual([])
    expect(sent(0).wizard_answers.keptDocuments).toEqual({ taxReturn: ["waiting-1"] })

    // It gets the id that the saved answers already have
    const { moveWaitingFiles } = await import("@/lib/move-waiting-files")
    await moveWaitingFiles()
    expect(addDocument).toHaveBeenLastCalledWith(file, "official", 2025, "waiting-1")
    expect(server).toHaveBeenCalledTimes(1)
    expect(removed).toEqual(["waiting-1"])
    expect(store.getSnapshot().resultSeen).toBe(true)
    vi.doUnmock("@/lib/waiting-files")
    vi.doUnmock("@/lib/documents")
  })
})
