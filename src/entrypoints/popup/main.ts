import { browser } from "wxt/browser"
import { createSessionPendingActionStore } from "../../commands/pending-action"
import type { ExportResult } from "../../export/export-page"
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
