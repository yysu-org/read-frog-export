import { readFileSync } from "node:fs"
import { join } from "node:path"
import { JSDOM } from "jsdom"
import { describe, expect, it, vi } from "vitest"
import type { PendingActionStore } from "../src/commands/pending-action"
import { exportPage, type NothingToExport } from "../src/export/export-page"
import { initPopup, NothingToExportError } from "../src/popup/controller"

const SAVED = new Date(2026, 11, 7, 9, 30)

function exportFixture(name: string) {
  const html = readFileSync(join(import.meta.dirname, "fixtures", name), "utf8")
  const page = new JSDOM(html, { url: "https://example.com/fox-and-dog" }).window.document
  return exportPage(page, { layout: "original-quoted" }, SAVED)
}

describe("an Export that finds nothing to export", () => {
  it("reports a page with no Translation as having nothing translated", () => {
    expect(exportFixture("no-translation.html").nothingToExport).toBe("no-translation")
  })

  it("reports a page with Read Frog's traces but no Translation Unit as a possible Read Frog change", () => {
    expect(exportFixture("traces-only.html").nothingToExport).toBe("no-unit-found")
  })

  it("is not reported for a page with a Translation", () => {
    expect(exportFixture("bilingual.html").nothingToExport).toBeNull()
  })
})

const popupHtml = readFileSync(join(import.meta.dirname, "..", "src", "entrypoints", "popup", "index.html"), "utf8")
const enMessages = JSON.parse(
  readFileSync(join(import.meta.dirname, "..", "public", "_locales", "en", "messages.json"), "utf8"),
) as Record<string, { message: string }>

const noPendingAction: PendingActionStore = {
  async set() {},
  async consume() {
    return null
  },
  async clear() {},
}

const destinations = [
  { name: "Markdown download", button: "#export-markdown" },
  { name: "PDF", button: "#export-pdf" },
]

async function popupAfterEmptyExport(button: string, reason: NothingToExport): Promise<HTMLElement> {
  const doc = new JSDOM(popupHtml).window.document
  const nothing = async (): Promise<never> => {
    throw new NothingToExportError(reason)
  }
  await initPopup(doc, {
    message: (key) => enMessages[key]?.message ?? "",
    exportMarkdown: nothing,
    exportPdf: nothing,
    pendingActions: noPendingAction,
  })
  doc.querySelector<HTMLButtonElement>(button)!.click()
  const status = doc.querySelector<HTMLElement>("#status")!
  await vi.waitFor(() => expect(status.textContent).not.toBe(""))
  return status
}

describe.each(destinations)("the popup after an empty $name Export", ({ button }) => {
  it("says there is nothing translated to export", async () => {
    const status = await popupAfterEmptyExport(button, "no-translation")

    expect(status.textContent).toBe("Nothing translated to export. Translate the page with Read Frog first.")
  })

  it("says Read Frog may have changed and links to the issue tracker to report it", async () => {
    const status = await popupAfterEmptyExport(button, "no-unit-found")

    expect(status.textContent).toBe(
      "Read Frog has worked on this page, but no translation could be found. " +
        "Read Frog may have changed how it shows translations. Report it",
    )
    const link = status.querySelector("a")!
    expect(link.textContent).toBe("Report it")
    expect(link.href).toBe("https://github.com/yysu-org/read-frog-export/issues")
  })
})
