import { browser } from "wxt/browser"
import { createSessionPendingActionStore } from "../../commands/pending-action"
import type { ExportResult } from "../../export/export-page"
import { PRINT_DOCUMENT_KEY, type PrintableDocument } from "../../export/print"
import { initPopup } from "../../popup/controller"

const message = (key: string, substitutions?: string[]) =>
  browser.i18n.getMessage(key as Parameters<typeof browser.i18n.getMessage>[0], substitutions)

void initPopup(document, {
  message,
  exportMarkdown: async () => {
    const result = await exportActiveTab()
    await download(result)
    return result
  },
  exportPdf: async () => {
    const { document } = await exportActiveTab()
    await openPrintPage(document)
  },
  isIncompletePage: async () => (await exportActiveTab()).incomplete,
  pendingActions: createSessionPendingActionStore(browser.storage.session),
})

async function exportActiveTab(): Promise<ExportResult> {
  const [tab] = await browser.tabs.query({ active: true, currentWindow: true })
  if (tab?.id === undefined) throw new Error("No active tab")
  const [injection] = await browser.scripting.executeScript({
    target: { tabId: tab.id },
    files: ["/export-page.js"],
  })
  return injection!.result as ExportResult
}

async function download(result: ExportResult): Promise<void> {
  const blob = new Blob([result.markdown], { type: "text/markdown;charset=utf-8" })
  await browser.downloads.download({
    url: URL.createObjectURL(blob),
    filename: `${result.fileName}.md`,
  })
}

// The print page reads the Document from session storage, which holds only
// what survives JSON.
async function openPrintPage({ title, originalTitle, source, blocks }: PrintableDocument): Promise<void> {
  const printable: PrintableDocument = { title, originalTitle, source, blocks }
  await browser.storage.session.set({ [PRINT_DOCUMENT_KEY]: printable })
  await browser.tabs.create({ url: browser.runtime.getURL("/print.html") })
}
