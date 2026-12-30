import { beforeEach, describe, expect, it, vi } from "vitest"

const ID = "11111111-1111-1111-1111-111111111111"
let files: string[]
let answer: (left: number) => { data?: string; error?: { code: string } }
let password: string

vi.mock("@/lib/supabase/server", () => ({
  createClient: async () => ({
    auth: {
      getUser: async () => ({ data: { user: { id: ID, email: "test@example.com" } } }),
      signInWithPassword: async (typed: { password: string }) =>
        typed.password === password
          ? { data: { user: { id: ID } }, error: null }
          : { data: { user: null }, error: { code: "invalid_credentials" } },
      signOut: async () => ({}),
    },
    rpc: async () => answer(files.length),
    storage: {
      from: () => ({
        list: async () => ({ data: files.map((name) => ({ name })), error: null }),
        remove: async (paths: string[]) => {
          files = files.filter((name) => !paths.includes(`${ID}/${name}`))
          return { error: null }
        },
      }),
    },
  }),
}))

const erase = async (body: unknown) => {
  const { DELETE } = await import("@/app/api/account/route")
  return DELETE(new Request("http://localhost/api/account", { method: "DELETE", body: JSON.stringify(body) }))
}

beforeEach(() => {
  files = ["a.pdf", "b.jpg"]
  password = "secret12"
  answer = (left) => ({ data: left ? "files_left" : "deleted" })
  vi.spyOn(console, "error").mockImplementation(() => {})
})

describe("erasing an account", () => {
  it("erases the files, then the account", async () => {
    expect((await erase({ password })).status).toBe(200)
    expect(files).toEqual([])
  })

  it("keeps everything without the right password", async () => {
    expect((await erase({})).status).toBe(400)
    expect((await erase({ password: "autre123" })).status).toBe(400)
    expect(files).toHaveLength(2)
  })

  it("keeps the files when the database can't erase the account", async () => {
    answer = () => ({ error: { code: "PGRST202" } })
    expect((await erase({ password })).status).toBe(500)
    expect(files).toHaveLength(2)
  })
})
