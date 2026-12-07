import {
  MARKDOWN_EXPORT_COMMAND,
  PDF_EXPORT_COMMAND,
  type PendingAction,
  type PendingActionStore,
} from "../commands/pending-action"
import type { ExportResult } from "../export/export-page"

export type ExportSummary = Pick<ExportResult, "counts" | "originalUnavailable">

export interface PopupDeps {
  message: (key: string, substitutions?: string[]) => string
  exportMarkdown: () => Promise<ExportSummary>
  exportPdf: () => Promise<void>
  pendingActions: PendingActionStore
}

export async function initPopup(doc: Document, deps: PopupDeps): Promise<void> {
  const status = doc.querySelector<HTMLElement>("#status")!
  const exports: Record<PendingAction, { button: HTMLButtonElement; run: () => Promise<string> }> = {
    [MARKDOWN_EXPORT_COMMAND]: {
      button: doc.querySelector<HTMLButtonElement>("#export-markdown")!,
      run: async () => downloadedStatus(await deps.exportMarkdown()),
    },
    [PDF_EXPORT_COMMAND]: {
      button: doc.querySelector<HTMLButtonElement>("#export-pdf")!,
      run: async () => {
        await deps.exportPdf()
        return deps.message("printPageOpened")
      },
    },
  }
  const buttons = Object.values(exports).map((entry) => entry.button)

  for (const element of doc.querySelectorAll<HTMLElement>("[data-i18n]")) {
    element.textContent = deps.message(element.dataset.i18n!)
  }

  function downloadedStatus({ counts, originalUnavailable }: ExportSummary): string {
    const translated = deps.message("exportDownloaded", [String(counts.translated), String(counts.total)])
    return originalUnavailable ? `${translated} ${deps.message("originalUnavailable")}` : translated
  }

  async function runExport(action: PendingAction): Promise<void> {
    for (const button of buttons) button.disabled = true
    status.textContent = ""
    try {
      status.textContent = await exports[action].run()
    } catch (error) {
      console.error(error)
      status.textContent = deps.message("exportFailed")
    } finally {
      for (const button of buttons) button.disabled = false
    }
  }

  for (const [action, { button }] of Object.entries(exports) as [PendingAction, { button: HTMLButtonElement }][]) {
    button.addEventListener("click", () => {
      void runExport(action)
    })
  }

  const pendingAction = await deps.pendingActions.consume()
  if (pendingAction !== null) {
    await runExport(pendingAction)
  }
}
