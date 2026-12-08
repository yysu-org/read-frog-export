import { browser } from "wxt/browser"
import { createSessionPendingActionStore } from "../../commands/pending-action"
import type { CompletionScrollResult } from "../../completion-scroll/completion-scroll"
import { copyNoteForObsidian, hasObsidianVault, openObsidianUri } from "../../destinations/obsidian"
import type { ExportResult } from "../../export/export-page"
import { PRINT_DOCUMENT_KEY, PRINT_SUMMARY_KEY, type PrintableDocument } from "../../export/print"
import { type Layout, loadSettings, saveSettings } from "../../export/settings"
import { type ExportSummary, initPopup, requireSomethingToExport } from "../../popup/controller"

const message = (key: string, substitutions?: string[]) =>
  browser.i18n.getMessage(key as Parameters<typeof browser.i18n.getMessage>[0], substitutions)

void initPopup(document, {
  message,
  loadDestination: async () =>
    hasObsidianVault(await loadSettings(browser.storage.sync)) ? "obsidian" : "download",
  layoutSetting: {
    load: async () => (await loadSettings(browser.storage.sync)).layout,
    save: async (layout) => {
      await saveSettings(browser.storage.sync, { ...(await loadSettings(browser.storage.sync)), layout })
    },
  },
  exportMarkdown: async (layout): Promise<ExportSummary> => {
    const [settings, result] = await Promise.all([
      loadSettings(browser.storage.sync),
      exportActiveTab(layout),
    ])
    if (hasObsidianVault(settings)) {
      const uri = await copyNoteForObsidian(result, settings, { writeClipboard })
      return { ...result, openInObsidian: () => openObsidianUri(uri, { openUri }) }
    }
    await download(result)
    return result
  },
  exportPdf: async () => {
    const result = await exportActiveTab()
    await openPrintPage(result.document, unitsTranslatedSummary(result))
    return result
  },
  // Checked before requireSomethingToExport: a page whose units are all Pending
  // is an Incomplete Page, not one with nothing to export.
  isIncompletePage: async () => (await captureActiveTab()).incomplete,
  completionScroll: () => injectIntoActiveTab<CompletionScrollResult>("/completion-scroll.js"),
  pendingActions: createSessionPendingActionStore(browser.storage.session),
})

async function exportActiveTab(layout?: Layout): Promise<ExportResult> {
  return requireSomethingToExport(await captureActiveTab(), layout)
}

async function captureActiveTab(): Promise<ExportResult> {
  return injectIntoActiveTab<ExportResult>("/export-page.js")
}

async function injectIntoActiveTab<Result>(file: "/export-page.js" | "/completion-scroll.js"): Promise<Result> {
  const [tab] = await browser.tabs.query({ active: true, currentWindow: true })
  if (tab?.id === undefined) throw new Error("No active tab")
  const [injection] = await browser.scripting.executeScript({
    target: { tabId: tab.id },
    files: [file],
  })
  return injection!.result as Result
}

async function download(result: ExportResult): Promise<void> {
  const blob = new Blob([result.markdown], { type: "text/markdown;charset=utf-8" })
  await browser.downloads.download({
    url: URL.createObjectURL(blob),
    filename: `${result.fileName}.md`,
  })
}

async function writeClipboard(text: string): Promise<void> {
  try {
    await navigator.clipboard.writeText(text)
  } catch {
    const textarea = document.createElement("textarea")
    textarea.value = text
    textarea.setAttribute("readonly", "")
    textarea.style.position = "fixed"
    textarea.style.opacity = "0"
    document.body.appendChild(textarea)
    textarea.select()
    const copied = document.execCommand("copy")
    textarea.remove()
    if (!copied) {
      throw new Error("Could not write Markdown to the clipboard")
    }
  }
}

function openUri(uri: string): void {
  const link = document.createElement("a")
  link.href = uri
  document.body.appendChild(link)
  link.click()
  link.remove()
}

// The print page reads the Document from session storage, which holds only
// what survives JSON.
async function openPrintPage({ title, originalTitle, source, blocks }: PrintableDocument, summary: string): Promise<void> {
  const printable: PrintableDocument = { title, originalTitle, source, blocks }
  await browser.storage.session.set({ [PRINT_DOCUMENT_KEY]: printable, [PRINT_SUMMARY_KEY]: summary })
  await browser.tabs.create({ url: browser.runtime.getURL("/print.html") })
}

function unitsTranslatedSummary({ counts, originalUnavailable }: ExportResult): string {
  const translated = message("unitsTranslated", [String(counts.translated), String(counts.total)])
  return originalUnavailable ? `${translated} ${message("originalUnavailable")}` : translated
}
