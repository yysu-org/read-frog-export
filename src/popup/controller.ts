import { MARKDOWN_EXPORT_COMMAND, type PendingActionStore } from "../commands/pending-action"
import type { ExportResult } from "../export/export-page"

export type ExportSummary = Pick<ExportResult, "counts" | "originalUnavailable">

export interface PopupDeps {
  message: (key: string, substitutions?: string[]) => string
  exportMarkdown: () => Promise<ExportSummary>
  pendingActions: PendingActionStore
}

export async function initPopup(doc: Document, deps: PopupDeps): Promise<void> {
  const button = doc.querySelector<HTMLButtonElement>("#export-markdown")!
  const status = doc.querySelector<HTMLElement>("#status")!

  for (const element of doc.querySelectorAll<HTMLElement>("[data-i18n]")) {
    element.textContent = deps.message(element.dataset.i18n!)
  }

  async function runMarkdownExport(): Promise<void> {
    button.disabled = true
    status.textContent = ""
    try {
      status.textContent = downloadedStatus(await deps.exportMarkdown())
    } catch (error) {
      console.error(error)
      status.textContent = deps.message("exportFailed")
    } finally {
      button.disabled = false
    }
  }

  function downloadedStatus({ counts, originalUnavailable }: ExportSummary): string {
    const translated = deps.message("exportDownloaded", [String(counts.translated), String(counts.total)])
    return originalUnavailable ? `${translated} ${deps.message("originalUnavailable")}` : translated
  }

  button.addEventListener("click", () => {
    void runMarkdownExport()
  })

  const pendingAction = await deps.pendingActions.consume()
  if (pendingAction === MARKDOWN_EXPORT_COMMAND) {
    await runMarkdownExport()
  }
}
