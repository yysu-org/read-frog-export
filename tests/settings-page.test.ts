import { readFileSync } from "node:fs"
import { join } from "node:path"
import { JSDOM } from "jsdom"
import { describe, expect, it, vi } from "vitest"
import { loadSettings, saveSettings, type SyncStorageArea } from "../src/export/settings"
import { initSettingsPage } from "../src/settings-page/controller"

const settingsHtml = readFileSync(
  join(import.meta.dirname, "..", "src", "entrypoints", "options", "index.html"),
  "utf8",
)
const enMessages = JSON.parse(
  readFileSync(join(import.meta.dirname, "..", "public", "_locales", "en", "messages.json"), "utf8"),
) as Record<string, { message: string }>

function message(key: string): string {
  return enMessages[key]?.message ?? ""
}

function createFakeSyncArea(initial: Record<string, unknown> = {}): SyncStorageArea {
  const raw: Record<string, unknown> = structuredClone(initial)
  return {
    async get(key) {
      return key in raw ? { [key]: structuredClone(raw[key]) } : {}
    },
    async set(items) {
      Object.assign(raw, structuredClone(items))
    },
  }
}

async function openSettingsPage(storage: SyncStorageArea) {
  const doc = new JSDOM(settingsHtml).window.document
  await initSettingsPage(doc, { message, storage })
  const field = (name: string) => doc.querySelector<HTMLInputElement>(`[name="${name}"]`)!
  const checked = (name: string) =>
    doc.querySelector<HTMLInputElement>(`[name="${name}"]:checked`)?.value ?? null
  const labelOf = (input: HTMLInputElement) => input.closest("label")!.textContent!.trim()
  return { doc, field, checked, labelOf }
}

describe("settings page", () => {
  it("keeps a Layout chosen in the popup while this page was open when another setting changes", async () => {
    const storage = createFakeSyncArea()
    const { doc } = await openSettingsPage(storage)
    await saveSettings(storage, { ...(await loadSettings(storage)), layout: "translation-omitted" })

    const wholePage = doc.querySelector<HTMLInputElement>('[name="exportScope"][value="whole-page"]')!
    wholePage.checked = true
    wholePage.dispatchEvent(new doc.defaultView!.Event("change", { bubbles: true }))

    await vi.waitFor(async () => expect((await loadSettings(storage)).exportScope).toBe("whole-page"))
    expect((await loadSettings(storage)).layout).toBe("translation-omitted")
  })

  it("offers Translation Omitted as a Layout and saves it", async () => {
    const storage = createFakeSyncArea()
    const { doc, labelOf } = await openSettingsPage(storage)
    const translationOmitted = doc.querySelector<HTMLInputElement>('[name="layout"][value="translation-omitted"]')!

    expect(labelOf(translationOmitted)).toBe("Translation Omitted")
    translationOmitted.checked = true
    translationOmitted.dispatchEvent(new doc.defaultView!.Event("change", { bubbles: true }))

    await vi.waitFor(async () => expect((await loadSettings(storage)).layout).toBe("translation-omitted"))
  })

  it("shows the defaults when nothing has been saved", async () => {
    const { field, checked, doc, labelOf } = await openSettingsPage(createFakeSyncArea())

    expect(field("vaultName").value).toBe("")
    expect(field("folderPath").value).toBe("")
    expect(checked("layout")).toBe("original-quoted")
    expect(checked("exportScope")).toBe("article")
    expect(labelOf(doc.querySelector<HTMLInputElement>('[value="original-folded"]')!)).toBe(
      "Original Folded",
    )
  })

  it("saves each change to synced storage and says so", async () => {
    const storage = createFakeSyncArea()
    const { doc, field } = await openSettingsPage(storage)

    field("vaultName").value = "Reading"
    field("vaultName").dispatchEvent(new doc.defaultView!.Event("change", { bubbles: true }))
    field("folderPath").value = "Clippings/Read Frog"
    field("folderPath").dispatchEvent(new doc.defaultView!.Event("change", { bubbles: true }))
    doc.querySelector<HTMLInputElement>('[value="original-omitted"]')!.click()
    doc.querySelector<HTMLInputElement>('[value="whole-page"]')!.click()

    await vi.waitFor(async () => {
      await expect(loadSettings(storage)).resolves.toEqual({
        vaultName: "Reading",
        folderPath: "Clippings/Read Frog",
        layout: "original-omitted",
        exportScope: "whole-page",
      })
    })
    expect(doc.querySelector("#status")!.textContent).toBe("Settings saved.")
  })

  it("shows the settings saved earlier", async () => {
    const storage = createFakeSyncArea({
      settings: {
        vaultName: "Reading",
        folderPath: "Inbox",
        layout: "original-folded",
        exportScope: "whole-page",
      },
    })

    const { field, checked } = await openSettingsPage(storage)

    expect(field("vaultName").value).toBe("Reading")
    expect(field("folderPath").value).toBe("Inbox")
    expect(checked("layout")).toBe("original-folded")
    expect(checked("exportScope")).toBe("whole-page")
  })
})
