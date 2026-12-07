import { readFileSync } from "node:fs"
import { join } from "node:path"
import { JSDOM } from "jsdom"
import { describe, expect, it, vi } from "vitest"
import {
  handleCommand,
  PDF_EXPORT_COMMAND,
  type PendingAction,
  type PendingActionStore,
} from "../src/commands/pending-action"
import { initPopup } from "../src/popup/controller"

const noSummary = { counts: { translated: 0, total: 0 }, originalUnavailable: false }

function createMemoryStore(): PendingActionStore {
  let pending: PendingAction | null = null
  return {
    async set(action) {
      pending = action
    },
    async consume() {
      const action = pending
      pending = null
      return action
    },
    async clear() {
      pending = null
    },
  }
}

const popupHtml = readFileSync(
  join(import.meta.dirname, "..", "src", "entrypoints", "popup", "index.html"),
  "utf8",
)
const enMessages = JSON.parse(
  readFileSync(join(import.meta.dirname, "..", "public", "_locales", "en", "messages.json"), "utf8"),
) as Record<string, { message: string }>

function getMessage(key: string): string {
  return enMessages[key]?.message ?? ""
}

function exports() {
  return { exportMarkdown: vi.fn(async () => noSummary), exportPdf: vi.fn(async () => {}) }
}

describe("Export PDF button", () => {
  it("opens the print page and reports it", async () => {
    const doc = new JSDOM(popupHtml).window.document
    const deps = exports()
    await initPopup(doc, { message: getMessage, pendingActions: createMemoryStore(), ...deps })

    const button = doc.querySelector<HTMLButtonElement>("#export-pdf")!
    expect(button.textContent).toBe("Export PDF")
    button.click()

    await vi.waitFor(() => {
      expect(doc.querySelector("#status")!.textContent).toBe("Print page opened.")
    })
    expect(deps.exportPdf).toHaveBeenCalledTimes(1)
    expect(deps.exportMarkdown).not.toHaveBeenCalled()
  })

  it("reports a failed export", async () => {
    const errorSpy = vi.spyOn(console, "error").mockImplementation(() => {})
    try {
      const doc = new JSDOM(popupHtml).window.document
      await initPopup(doc, {
        message: getMessage,
        pendingActions: createMemoryStore(),
        exportMarkdown: async () => noSummary,
        exportPdf: async () => {
          throw new Error("No active tab")
        },
      })

      doc.querySelector<HTMLButtonElement>("#export-pdf")!.click()

      await vi.waitFor(() => {
        expect(doc.querySelector("#status")!.textContent).toBe(
          "The export failed. Reload the page and try again.",
        )
      })
    } finally {
      errorSpy.mockRestore()
    }
  })
})

describe("PDF keyboard command", () => {
  it("opens the popup, which runs the PDF export on load like clicking Export PDF", async () => {
    const store = createMemoryStore()
    const shortcutDoc = new JSDOM(popupHtml).window.document
    const deps = exports()

    const handled = await handleCommand(PDF_EXPORT_COMMAND, {
      store,
      openPopup: () => initPopup(shortcutDoc, { message: getMessage, pendingActions: store, ...deps }),
    })

    expect(handled).toBe(true)
    expect(deps.exportPdf).toHaveBeenCalledTimes(1)
    expect(deps.exportMarkdown).not.toHaveBeenCalled()
    expect(shortcutDoc.querySelector("#status")!.textContent).toBe("Print page opened.")
    await expect(store.consume()).resolves.toBeNull()
  })
})
