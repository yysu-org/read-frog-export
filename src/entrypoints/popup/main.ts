import { browser } from "wxt/browser"
import type { ExportResult } from "../../export/export-page"

const message = (key: string, substitutions?: string[]) =>
  browser.i18n.getMessage(key as Parameters<typeof browser.i18n.getMessage>[0], substitutions)

const button = document.querySelector<HTMLButtonElement>("#export-markdown")!
const status = document.querySelector<HTMLElement>("#status")!

for (const element of document.querySelectorAll<HTMLElement>("[data-i18n]")) {
  element.textContent = message(element.dataset.i18n!)
}

button.addEventListener("click", async () => {
  button.disabled = true
  status.textContent = ""
  try {
    const result = await exportActiveTab()
    await download(result)
    status.textContent = message("exportDownloaded", [String(result.counts.translated)])
  } catch (error) {
    console.error(error)
    status.textContent = message("exportFailed")
  } finally {
    button.disabled = false
  }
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
