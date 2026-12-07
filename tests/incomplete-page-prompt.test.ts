import { readFileSync } from "node:fs"
import { join } from "node:path"
import { JSDOM } from "jsdom"
import { describe, expect, it, vi } from "vitest"
import {
  handleCommand,
  MARKDOWN_EXPORT_COMMAND,
  PDF_EXPORT_COMMAND,
  type PendingAction,
  type PendingActionStore,
} from "../src/commands/pending-action"
import { initPopup, NothingToExportError, type ExportSummary } from "../src/popup/controller"

const popupHtml = readFileSync(
  join(import.meta.dirname, "..", "src", "entrypoints", "popup", "index.html"),
  "utf8",
)
const enMessages = JSON.parse(
  readFileSync(join(import.meta.dirname, "..", "public", "_locales", "en", "messages.json"), "utf8"),
) as Record<string, { message: string; placeholders?: Record<string, { content: string }> }>

function getMessage(key: string, substitutions: string[] = []): string {
  const entry = enMessages[key]
  if (!entry) return ""
  let text = entry.message
  for (const [name, { content }] of Object.entries(entry.placeholders ?? {})) {
    text = text.replaceAll(new RegExp(`\\$${name}\\$`, "gi"), content)
  }
  return text.replace(/\$(\d)/g, (_, index) => substitutions[Number(index) - 1] ?? "")
}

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

const PARTIAL: ExportSummary = { counts: { translated: 1, total: 6 }, originalUnavailable: false }

function popupOver(page: { incomplete: boolean }, pendingActions = createMemoryStore()) {
  const doc = new JSDOM(popupHtml).window.document
  const deps = {
    message: getMessage,
    exportMarkdown: vi.fn(async () => PARTIAL),
    exportPdf: vi.fn(async () => PARTIAL),
    isIncompletePage: vi.fn(async () => page.incomplete),
    pendingActions,
  }
  const query = <T extends Element = HTMLButtonElement>(selector: string) => doc.querySelector<T & Element>(selector)!
  const ui = {
    prompt: () => query<HTMLElement>("#incomplete-page"),
    status: () => query<HTMLElement>("#status").textContent,
    button: (name: string) =>
      [...doc.querySelectorAll<HTMLButtonElement>("button")].find((button) => button.textContent === name)!,
  }
  return { doc, deps, ui, init: () => initPopup(doc, deps) }
}

describe("Incomplete Page prompt", () => {
  it("offers three choices instead of exporting when a unit is Pending", async () => {
    const { deps, ui, init } = popupOver({ incomplete: true })
    await init()

    ui.button("Download Markdown").click()

    await vi.waitFor(() => expect(ui.prompt().hidden).toBe(false))
    expect(ui.prompt().textContent).toContain("Read Frog is still translating part of this page.")
    expect(ui.button("Export what is translated").disabled).toBe(false)
    expect(ui.button("Wait for translation to finish")).toBeDefined()
    expect(ui.button("Cancel").disabled).toBe(false)
    expect(ui.button("Download Markdown").disabled).toBe(true)
    expect(ui.button("Export PDF").disabled).toBe(true)
    expect(deps.exportMarkdown).not.toHaveBeenCalled()
  })

  it("shows waiting for translation as unavailable until the Completion Scroll exists", async () => {
    const { ui, init } = popupOver({ incomplete: true })
    await init()

    ui.button("Download Markdown").click()

    await vi.waitFor(() => expect(ui.prompt().hidden).toBe(false))
    expect(ui.button("Wait for translation to finish").disabled).toBe(true)
  })

  it("exports what is translated and reports the count when chosen", async () => {
    const { deps, ui, init } = popupOver({ incomplete: true })
    await init()
    ui.button("Download Markdown").click()
    await vi.waitFor(() => expect(ui.prompt().hidden).toBe(false))

    ui.button("Export what is translated").click()

    await vi.waitFor(() => expect(ui.status()).toBe("Markdown downloaded. 1 of 6 units translated."))
    expect(deps.exportMarkdown).toHaveBeenCalledTimes(1)
    expect(ui.prompt().hidden).toBe(true)
    expect(ui.button("Download Markdown").disabled).toBe(false)
  })

  it("exports nothing when cancelled", async () => {
    const { deps, ui, init } = popupOver({ incomplete: true })
    await init()
    ui.button("Download Markdown").click()
    await vi.waitFor(() => expect(ui.prompt().hidden).toBe(false))

    ui.button("Cancel").click()

    await vi.waitFor(() => expect(ui.status()).toBe("Export cancelled."))
    expect(deps.exportMarkdown).not.toHaveBeenCalled()
    expect(ui.prompt().hidden).toBe(true)
    expect(ui.button("Download Markdown").disabled).toBe(false)
  })

  it("asks again on the next export after a cancel", async () => {
    const { deps, ui, init } = popupOver({ incomplete: true })
    await init()
    ui.button("Download Markdown").click()
    await vi.waitFor(() => expect(ui.prompt().hidden).toBe(false))
    ui.button("Cancel").click()
    await vi.waitFor(() => expect(ui.status()).toBe("Export cancelled."))

    ui.button("Download Markdown").click()

    await vi.waitFor(() => expect(ui.prompt().hidden).toBe(false))
    expect(deps.isIncompletePage).toHaveBeenCalledTimes(2)
    expect(deps.exportMarkdown).not.toHaveBeenCalled()
  })

  it("applies to the PDF Destination", async () => {
    const { deps, ui, init } = popupOver({ incomplete: true })
    await init()
    ui.button("Export PDF").click()
    await vi.waitFor(() => expect(ui.prompt().hidden).toBe(false))
    expect(deps.exportPdf).not.toHaveBeenCalled()

    ui.button("Export what is translated").click()

    await vi.waitFor(() => expect(ui.status()).toBe("Print page opened. 1 of 6 units translated."))
    expect(deps.exportPdf).toHaveBeenCalledTimes(1)
    expect(deps.exportMarkdown).not.toHaveBeenCalled()
  })

  it("reports nothing translated when exporting what is translated finds no Translation", async () => {
    const { deps, ui, init } = popupOver({ incomplete: true })
    deps.exportMarkdown.mockRejectedValue(new NothingToExportError("no-translation"))
    await init()
    ui.button("Download Markdown").click()
    await vi.waitFor(() => expect(ui.prompt().hidden).toBe(false))

    ui.button("Export what is translated").click()

    await vi.waitFor(() =>
      expect(ui.status()).toBe("Nothing translated to export. Translate the page with Read Frog first."),
    )
    expect(ui.prompt().hidden).toBe(true)
  })

  it("exports straight away without a prompt when nothing is Pending", async () => {
    const { deps, ui, init } = popupOver({ incomplete: false })
    await init()

    ui.button("Download Markdown").click()

    await vi.waitFor(() => expect(ui.status()).toBe("Markdown downloaded. 1 of 6 units translated."))
    expect(deps.exportMarkdown).toHaveBeenCalledTimes(1)
    expect(ui.prompt().hidden).toBe(true)
  })

  it.each([MARKDOWN_EXPORT_COMMAND, PDF_EXPORT_COMMAND])(
    "shows the same prompt for a shortcut-triggered %s on an Incomplete Page",
    async (command) => {
      const store = createMemoryStore()
      const { deps, ui, init } = popupOver({ incomplete: true }, store)

      await handleCommand(command, {
        store,
        openPopup: async () => {
          void init()
        },
      })

      await vi.waitFor(() => expect(ui.prompt().hidden).toBe(false))
      expect(deps.exportMarkdown).not.toHaveBeenCalled()
      expect(deps.exportPdf).not.toHaveBeenCalled()

      ui.button("Cancel").click()

      await vi.waitFor(() => expect(ui.status()).toBe("Export cancelled."))
      expect(deps.exportMarkdown).not.toHaveBeenCalled()
      expect(deps.exportPdf).not.toHaveBeenCalled()
    },
  )
})
