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
import type { CompletionScrollResult } from "../src/completion-scroll/completion-scroll"
import { initPopup, type ExportSummary } from "../src/popup/controller"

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

const COMPLETE: ExportSummary = { counts: { translated: 6, total: 6 }, originalUnavailable: false }
const FINISHED: CompletionScrollResult = { timedOut: false, pending: 0 }
const QUOTA_WARNING =
  "This scrolls through the whole page so Read Frog translates all of it, which may use your paid translation quota."

function popupOver(
  page: { incomplete: boolean; scroll?: CompletionScrollResult },
  pendingActions = createMemoryStore(),
) {
  const doc = new JSDOM(popupHtml).window.document
  // The page stays Incomplete until a Completion Scroll has finished.
  let scrolled = false
  const deps = {
    message: getMessage,
    exportMarkdown: vi.fn(async (): Promise<ExportSummary> => COMPLETE),
    exportPdf: vi.fn(async () => COMPLETE),
    isIncompletePage: vi.fn(async () => page.incomplete && !scrolled),
    completionScroll: vi.fn(async () => {
      scrolled = true
      return page.scroll ?? FINISHED
    }),
    pendingActions,
  }
  const query = <T extends Element = HTMLButtonElement>(selector: string) => doc.querySelector<T & Element>(selector)!
  const visible = (element: Element) => !element.closest("[hidden]")
  const ui = {
    status: () => query<HTMLElement>("#status").textContent,
    // The visible button with this label, so a group's "Cancel" is never
    // confused with a hidden group's.
    button: (name: string) =>
      [...doc.querySelectorAll<HTMLButtonElement>("button")].find(
        (button) => button.textContent === name && visible(button),
      ),
    shows: (text: string) =>
      [...doc.querySelectorAll<HTMLElement>("p")].some((p) => visible(p) && p.textContent === text),
  }
  return { doc, deps, ui, init: () => initPopup(doc, deps) }
}

describe("Completion Scroll from the popup", () => {
  it("runs from the Incomplete Page prompt's wait choice once confirmed, then exports", async () => {
    const { deps, ui, init } = popupOver({ incomplete: true })
    await init()
    ui.button("Download Markdown")!.click()
    await vi.waitFor(() => expect(ui.button("Wait for translation to finish")).toBeDefined())
    expect(ui.button("Wait for translation to finish")!.disabled).toBe(false)

    ui.button("Wait for translation to finish")!.click()
    await vi.waitFor(() => expect(ui.shows(QUOTA_WARNING)).toBe(true))
    expect(deps.completionScroll).not.toHaveBeenCalled()
    ui.button("Scroll and export")!.click()

    await vi.waitFor(() => expect(ui.status()).toBe("Markdown downloaded. 6 of 6 units translated."))
    expect(deps.completionScroll).toHaveBeenCalledTimes(1)
    expect(deps.exportMarkdown).toHaveBeenCalledTimes(1)
    expect(ui.shows(QUOTA_WARNING)).toBe(false)
    expect(ui.button("Download Markdown")!.disabled).toBe(false)
  })

  it("exports nothing and never scrolls when the confirmation is cancelled", async () => {
    const { deps, ui, init } = popupOver({ incomplete: true })
    await init()
    ui.button("Download Markdown")!.click()
    await vi.waitFor(() => expect(ui.button("Wait for translation to finish")).toBeDefined())
    ui.button("Wait for translation to finish")!.click()
    await vi.waitFor(() => expect(ui.shows(QUOTA_WARNING)).toBe(true))

    ui.button("Cancel")!.click()

    await vi.waitFor(() => expect(ui.status()).toBe("Export cancelled."))
    expect(deps.completionScroll).not.toHaveBeenCalled()
    expect(deps.exportMarkdown).not.toHaveBeenCalled()
    expect(ui.shows(QUOTA_WARNING)).toBe(false)
  })

  it("reports how many units are still Pending on timeout and exports anyway when asked", async () => {
    const { deps, ui, init } = popupOver({ incomplete: true, scroll: { timedOut: true, pending: 3 } })
    await init()
    ui.button("Download Markdown")!.click()
    await vi.waitFor(() => expect(ui.button("Wait for translation to finish")).toBeDefined())
    ui.button("Wait for translation to finish")!.click()
    await vi.waitFor(() => expect(ui.button("Scroll and export")).toBeDefined())
    ui.button("Scroll and export")!.click()

    await vi.waitFor(() =>
      expect(ui.shows("Read Frog is still translating 3 units after 60 seconds.")).toBe(true),
    )
    expect(deps.exportMarkdown).not.toHaveBeenCalled()
    ui.button("Export anyway")!.click()

    await vi.waitFor(() => expect(ui.status()).toBe("Markdown downloaded. 6 of 6 units translated."))
    expect(deps.exportMarkdown).toHaveBeenCalledTimes(1)
    expect(ui.shows("Read Frog is still translating 3 units after 60 seconds.")).toBe(false)
  })

  it("exports nothing when cancelled after a timeout", async () => {
    const { deps, ui, init } = popupOver({ incomplete: true, scroll: { timedOut: true, pending: 1 } })
    await init()
    ui.button("Download Markdown")!.click()
    await vi.waitFor(() => expect(ui.button("Wait for translation to finish")).toBeDefined())
    ui.button("Wait for translation to finish")!.click()
    await vi.waitFor(() => expect(ui.button("Scroll and export")).toBeDefined())
    ui.button("Scroll and export")!.click()
    await vi.waitFor(() => expect(ui.button("Export anyway")).toBeDefined())

    ui.button("Cancel")!.click()

    await vi.waitFor(() => expect(ui.status()).toBe("Export cancelled."))
    expect(deps.exportMarkdown).not.toHaveBeenCalled()
    expect(ui.button("Export anyway")).toBeUndefined()
    expect(ui.button("Download Markdown")!.disabled).toBe(false)
  })

  it("offers translating the whole page, then exporting, even when nothing is Pending", async () => {
    const { deps, ui, init } = popupOver({ incomplete: false })
    await init()

    const action = ui.button("Translate the whole page, then export")
    expect(action).toBeDefined()
    expect(action!.disabled).toBe(false)
    action!.click()
    await vi.waitFor(() => expect(ui.shows(QUOTA_WARNING)).toBe(true))
    expect(deps.completionScroll).not.toHaveBeenCalled()
    ui.button("Scroll and export")!.click()

    await vi.waitFor(() => expect(ui.status()).toBe("Markdown downloaded. 6 of 6 units translated."))
    expect(deps.completionScroll).toHaveBeenCalledTimes(1)
    expect(deps.exportMarkdown).toHaveBeenCalledTimes(1)
    expect(ui.shows("Read Frog is still translating part of this page.")).toBe(false)
  })

  it("asks for confirmation before every Completion Scroll", async () => {
    const { deps, ui, init } = popupOver({ incomplete: false })
    await init()
    for (const run of [1, 2]) {
      ui.button("Translate the whole page, then export")!.click()
      await vi.waitFor(() => expect(ui.shows(QUOTA_WARNING)).toBe(true))
      expect(deps.completionScroll).toHaveBeenCalledTimes(run - 1)
      ui.button("Scroll and export")!.click()
      await vi.waitFor(() => expect(deps.exportMarkdown).toHaveBeenCalledTimes(run))
      await vi.waitFor(() => expect(ui.button("Translate the whole page, then export")!.disabled).toBe(false))
    }
  })

  it("skips the Incomplete Page prompt when translating the whole page", async () => {
    const { deps, ui, init } = popupOver({ incomplete: true })
    await init()

    ui.button("Translate the whole page, then export")!.click()
    await vi.waitFor(() => expect(ui.button("Scroll and export")).toBeDefined())
    expect(ui.shows("Read Frog is still translating part of this page.")).toBe(false)
    ui.button("Scroll and export")!.click()

    await vi.waitFor(() => expect(ui.status()).toBe("Markdown downloaded. 6 of 6 units translated."))
    expect(deps.completionScroll).toHaveBeenCalledTimes(1)
  })

  it("disables every export action while a Completion Scroll runs", async () => {
    let finish!: (result: CompletionScrollResult) => void
    const { deps, ui, init } = popupOver({ incomplete: false })
    deps.completionScroll.mockImplementation(() => new Promise((resolve) => (finish = resolve)))
    await init()
    ui.button("Translate the whole page, then export")!.click()
    await vi.waitFor(() => expect(ui.button("Scroll and export")).toBeDefined())
    ui.button("Scroll and export")!.click()

    await vi.waitFor(() => expect(ui.status()).toBe("Scrolling the page while Read Frog translates it…"))
    for (const name of ["Download Markdown", "Export PDF", "Translate the whole page, then export"]) {
      expect(ui.button(name)!.disabled).toBe(true)
    }
    finish(FINISHED)
    await vi.waitFor(() => expect(ui.status()).toBe("Markdown downloaded. 6 of 6 units translated."))
    expect(ui.button("Translate the whole page, then export")!.disabled).toBe(false)
  })

  it("runs before a PDF export too", async () => {
    const { deps, ui, init } = popupOver({ incomplete: true })
    await init()
    ui.button("Export PDF")!.click()
    await vi.waitFor(() => expect(ui.button("Wait for translation to finish")).toBeDefined())
    ui.button("Wait for translation to finish")!.click()
    await vi.waitFor(() => expect(ui.button("Scroll and export")).toBeDefined())
    ui.button("Scroll and export")!.click()

    await vi.waitFor(() => expect(ui.status()).toBe("Print page opened. 6 of 6 units translated."))
    expect(deps.completionScroll).toHaveBeenCalledTimes(1)
    expect(deps.exportPdf).toHaveBeenCalledTimes(1)
    expect(deps.exportMarkdown).not.toHaveBeenCalled()
  })

  it.each([MARKDOWN_EXPORT_COMMAND, PDF_EXPORT_COMMAND])(
    "runs from the prompt of a shortcut-triggered %s",
    async (command) => {
      const store = createMemoryStore()
      const { deps, ui, init } = popupOver({ incomplete: true }, store)
      await handleCommand(command, {
        store,
        openPopup: async () => {
          void init()
        },
      })
      await vi.waitFor(() => expect(ui.button("Wait for translation to finish")).toBeDefined())
      ui.button("Wait for translation to finish")!.click()
      await vi.waitFor(() => expect(ui.shows(QUOTA_WARNING)).toBe(true))
      ui.button("Scroll and export")!.click()

      await vi.waitFor(() =>
        expect(command === PDF_EXPORT_COMMAND ? deps.exportPdf : deps.exportMarkdown).toHaveBeenCalledTimes(1),
      )
      expect(deps.completionScroll).toHaveBeenCalledTimes(1)
    },
  )

  it("leaves opening Obsidian to a click, since the click that started the scroll has expired", async () => {
    const openInObsidian = vi.fn(async () => {})
    const { deps, ui, doc } = popupOver({ incomplete: false })
    deps.exportMarkdown.mockImplementation(async () => ({ ...COMPLETE, openInObsidian }))
    await initPopup(doc, { ...deps, loadDestination: async () => "obsidian" })
    ui.button("Translate the whole page, then export")!.click()
    await vi.waitFor(() => expect(ui.button("Scroll and export")).toBeDefined())
    ui.button("Scroll and export")!.click()

    await vi.waitFor(() => expect(ui.button("Open in Obsidian")).toBeDefined())
    expect(openInObsidian).not.toHaveBeenCalled()
    ui.button("Open in Obsidian")!.click()

    await vi.waitFor(() => expect(openInObsidian).toHaveBeenCalledTimes(1))
  })

  it("reports a failed export when the Completion Scroll fails", async () => {
    const { deps, ui, init } = popupOver({ incomplete: false })
    deps.completionScroll.mockRejectedValue(new Error("tab closed"))
    vi.spyOn(console, "error").mockImplementation(() => {})
    await init()
    ui.button("Translate the whole page, then export")!.click()
    await vi.waitFor(() => expect(ui.button("Scroll and export")).toBeDefined())
    ui.button("Scroll and export")!.click()

    await vi.waitFor(() => expect(ui.status()).toBe("The export failed. Reload the page and try again."))
    expect(deps.exportMarkdown).not.toHaveBeenCalled()
    expect(ui.button("Translate the whole page, then export")!.disabled).toBe(false)
  })
})
