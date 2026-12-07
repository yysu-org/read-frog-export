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
import { type ExportSummary, initPopup } from "../src/popup/controller"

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
) as Record<string, { message: string; placeholders?: Record<string, { content: string }> }>

// Resolves named placeholders and $1-style substitutions the way browser.i18n does.
function getMessage(key: string, substitutions: string[] = []): string {
  const entry = enMessages[key]
  if (!entry) return ""
  let text = entry.message
  for (const [name, { content }] of Object.entries(entry.placeholders ?? {})) {
    text = text.replaceAll(new RegExp(`\\$${name}\\$`, "gi"), content)
  }
  return text.replace(/\$(\d)/g, (_, index) => substitutions[Number(index) - 1] ?? "")
}

function exports(summary: ExportSummary = noSummary) {
  return { exportMarkdown: vi.fn(async () => noSummary), exportPdf: vi.fn(async () => summary) }
}

async function statusAfterPdfExport(summary: ExportSummary): Promise<string> {
  const doc = new JSDOM(popupHtml).window.document
  await initPopup(doc, { message: getMessage, pendingActions: createMemoryStore(), ...exports(summary) })
  doc.querySelector<HTMLButtonElement>("#export-pdf")!.click()
  const status = doc.querySelector("#status")!
  await vi.waitFor(() => expect(status.textContent).not.toBe(""))
  return status.textContent!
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
      expect(doc.querySelector("#status")!.textContent).toBe("Print page opened. 0 of 0 units translated.")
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

describe("popup status after a PDF export", () => {
  it("reports how many units were translated", async () => {
    expect(
      await statusAfterPdfExport({ counts: { translated: 4, total: 6 }, originalUnavailable: false }),
    ).toBe("Print page opened. 4 of 6 units translated.")
  })

  it("says the Original is unavailable on a Translation-only page", async () => {
    expect(
      await statusAfterPdfExport({ counts: { translated: 2, total: 2 }, originalUnavailable: true }),
    ).toBe(
      "Print page opened. 2 of 2 units translated. The original text is unavailable: Read Frog's Translation-only Mode replaced it on the page.",
    )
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
    expect(shortcutDoc.querySelector("#status")!.textContent).toBe("Print page opened. 0 of 0 units translated.")
    await expect(store.consume()).resolves.toBeNull()
  })
})
