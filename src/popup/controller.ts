import {
  MARKDOWN_EXPORT_COMMAND,
  PDF_EXPORT_COMMAND,
  type PendingAction,
  type PendingActionStore,
} from "../commands/pending-action"
import { ObsidianOpenError } from "../destinations/obsidian"
import type { ExportResult } from "../export/export-page"

export type ExportSummary = Pick<ExportResult, "counts" | "originalUnavailable">
export type MarkdownDestination = "download" | "obsidian"

export interface PopupDeps {
  message: (key: string, substitutions?: string[]) => string
  exportMarkdown: () => Promise<ExportSummary>
  exportPdf: () => Promise<void>
  pendingActions: PendingActionStore
  loadDestination?: () => Promise<MarkdownDestination>
}

export async function initPopup(doc: Document, deps: PopupDeps): Promise<void> {
  const status = doc.querySelector<HTMLElement>("#status")!
  const markdownButton = doc.querySelector<HTMLButtonElement>("#export-markdown")!

  for (const element of doc.querySelectorAll<HTMLElement>("[data-i18n]")) {
    element.textContent = deps.message(element.dataset.i18n!)
  }

  const destination: MarkdownDestination = deps.loadDestination
    ? await deps.loadDestination()
    : "download"
  markdownButton.textContent = deps.message(
    destination === "obsidian" ? "saveToObsidian" : "downloadMarkdown",
  )

  const exports: Record<PendingAction, { button: HTMLButtonElement; run: () => Promise<string> }> = {
    [MARKDOWN_EXPORT_COMMAND]: {
      button: markdownButton,
      run: async () => markdownStatus(await deps.exportMarkdown()),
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

  function markdownStatus({ counts, originalUnavailable }: ExportSummary): string {
    const key = destination === "obsidian" ? "exportSavedToObsidian" : "exportDownloaded"
    const translated = deps.message(key, [String(counts.translated), String(counts.total)])
    return originalUnavailable ? `${translated} ${deps.message("originalUnavailable")}` : translated
  }

  async function runExport(action: PendingAction): Promise<void> {
    for (const button of buttons) button.disabled = true
    status.textContent = ""
    try {
      status.textContent = await exports[action].run()
    } catch (error) {
      console.error(error)
      status.textContent = deps.message(
        error instanceof ObsidianOpenError ? "exportObsidianOpenFailed" : "exportFailed",
      )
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
