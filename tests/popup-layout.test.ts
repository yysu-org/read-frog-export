import { readFileSync } from "node:fs"
import { join } from "node:path"
import { JSDOM } from "jsdom"
import { describe, expect, it, vi } from "vitest"
import type { PendingActionStore } from "../src/commands/pending-action"
import type { Layout } from "../src/export/settings"
import { initPopup, NothingToExportError, type ExportSummary, type PopupDeps } from "../src/popup/controller"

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

const noPendingAction: PendingActionStore = {
  async set() {},
  async consume() {
    return null
  },
  async clear() {},
}

const SUMMARY: ExportSummary = { counts: { translated: 1, total: 2 }, originalUnavailable: false }

function popupWith(saved: Layout, overrides: Partial<PopupDeps> = {}) {
  const doc = new JSDOM(popupHtml).window.document
  const stored = { layout: saved }
  const deps = {
    message: getMessage,
    exportMarkdown: vi.fn(async (_layout: Layout): Promise<ExportSummary> => SUMMARY),
    exportPdf: vi.fn(async () => SUMMARY),
    isIncompletePage: vi.fn(async () => true),
    pendingActions: noPendingAction,
    layoutSetting: {
      load: async () => stored.layout,
      save: vi.fn(async (layout: Layout) => {
        await new Promise((resolve) => setTimeout(resolve, 20))
        stored.layout = layout
      }),
    },
    ...overrides,
  }
  const select = () => doc.querySelector<HTMLSelectElement>("#layout")!
  const ui = {
    select,
    label: () => doc.querySelector(`label[for="layout"]`)?.textContent,
    status: () => doc.querySelector("#status")!.textContent,
    prompt: () => doc.querySelector<HTMLElement>("#incomplete-page")!,
    choose(layout: Layout) {
      select().value = layout
      select().dispatchEvent(new doc.defaultView!.Event("change"))
    },
    click: (selector: string) => doc.querySelector<HTMLButtonElement>(selector)!.click(),
  }
  return { deps, stored, ui, init: () => initPopup(doc, deps) }
}

describe("popup Layout choice", () => {
  it("offers every Layout and shows the saved one", async () => {
    const { ui, init } = popupWith("original-folded")
    await init()

    expect(ui.label()).toBe("Layout")
    expect([...ui.select().options].map((option) => option.textContent)).toEqual([
      "Original Quoted",
      "Original Omitted",
      "Original Folded",
      "Translation Omitted",
    ])
    expect(ui.select().value).toBe("original-folded")
  })

  it("saves the chosen Layout before the Markdown export reads it", async () => {
    const { deps, stored, ui, init } = popupWith("original-quoted", { isIncompletePage: async () => false })
    await init()

    ui.choose("original-omitted")
    ui.click("#export-markdown")

    await vi.waitFor(() => expect(deps.exportMarkdown).toHaveBeenCalled())
    expect(deps.layoutSetting.save).toHaveBeenCalledWith("original-omitted")
    expect(stored.layout).toBe("original-omitted")
    expect(deps.exportMarkdown).toHaveBeenCalledWith("original-omitted")
  })
})

describe("popup Markdown export under Translation Omitted", () => {
  it("exports without asking about an Incomplete Page and reports no translation counts", async () => {
    const { deps, ui, init } = popupWith("translation-omitted")
    await init()

    ui.click("#export-markdown")

    await vi.waitFor(() => expect(ui.status()).toBe("Markdown downloaded (original text only)."))
    expect(ui.prompt().hidden).toBe(true)
    expect(deps.exportMarkdown).toHaveBeenCalledWith("translation-omitted")
  })

  it("still asks about an Incomplete Page before a PDF, which always shows Translations", async () => {
    const { deps, ui, init } = popupWith("translation-omitted")
    await init()

    ui.click("#export-pdf")

    await vi.waitFor(() => expect(ui.prompt().hidden).toBe(false))
    expect(deps.exportPdf).not.toHaveBeenCalled()
  })

  it("reports a note saved to Obsidian without translation counts", async () => {
    const { ui, init } = popupWith("translation-omitted", {
      loadDestination: async () => "obsidian",
      exportMarkdown: async () => ({ ...SUMMARY, openInObsidian: () => {} }),
    })
    await init()

    ui.click("#export-markdown")

    await vi.waitFor(() =>
      expect(ui.status()).toBe("Opening Obsidian. Your clipboard now holds the note (original text only)."),
    )
  })

  it("explains that Translation-only Mode left no Original to export", async () => {
    const { ui, init } = popupWith("translation-omitted", {
      exportMarkdown: async () => {
        throw new NothingToExportError("original-unavailable")
      },
    })
    await init()

    ui.click("#export-markdown")

    await vi.waitFor(() =>
      expect(ui.status()).toBe(
        "Nothing exported: Read Frog's Translation-only Mode replaced the original text on this page. Switch Read Frog to Bilingual Mode and export again.",
      ),
    )
  })
})
