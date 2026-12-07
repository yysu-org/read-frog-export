import { readFileSync } from "node:fs"
import { join } from "node:path"
import { JSDOM } from "jsdom"
import { describe, expect, it, vi } from "vitest"
import type { PendingActionStore } from "../src/commands/pending-action"
import { initPopup, type ExportSummary } from "../src/popup/controller"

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

const noPendingAction: PendingActionStore = {
  async set() {},
  async consume() {
    return null
  },
  async clear() {},
}

async function statusAfterExport(summary: ExportSummary): Promise<string> {
  const doc = new JSDOM(popupHtml).window.document
  await initPopup(doc, {
    message: getMessage,
    exportMarkdown: async () => summary,
    exportPdf: async () => ({ counts: { translated: 0, total: 0 }, originalUnavailable: false }),
    pendingActions: noPendingAction,
  })
  doc.querySelector<HTMLButtonElement>("#export-markdown")!.click()
  const status = doc.querySelector("#status")!
  await vi.waitFor(() => expect(status.textContent).not.toBe(""))
  return status.textContent!
}

describe("popup status after an export", () => {
  it("reports how many units were translated", async () => {
    expect(
      await statusAfterExport({ counts: { translated: 4, total: 6 }, originalUnavailable: false }),
    ).toBe("Markdown downloaded. 4 of 6 units translated.")
  })

  it("says the Original is unavailable on a Translation-only page", async () => {
    expect(
      await statusAfterExport({ counts: { translated: 2, total: 2 }, originalUnavailable: true }),
    ).toBe(
      "Markdown downloaded. 2 of 2 units translated. The original text is unavailable: Read Frog's Translation-only Mode replaced it on the page.",
    )
  })
})
