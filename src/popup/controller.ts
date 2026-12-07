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
  // Whether the active tab is an Incomplete Page. When absent, every page is
  // treated as complete.
  isIncompletePage?: () => Promise<boolean>
  pendingActions: PendingActionStore
}

// "wait" is offered once the Completion Scroll exists (#12); until then its
// button stays disabled.
export type IncompletePageChoice = "export-translated" | "wait" | "cancel"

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
  const prompt = doc.querySelector<HTMLElement>("#incomplete-page")!
  const choices: Record<IncompletePageChoice, HTMLButtonElement> = {
    "export-translated": doc.querySelector<HTMLButtonElement>("#export-translated")!,
    wait: doc.querySelector<HTMLButtonElement>("#wait-for-translation")!,
    cancel: doc.querySelector<HTMLButtonElement>("#cancel-export")!,
  }

  for (const element of doc.querySelectorAll<HTMLElement>("[data-i18n]")) {
    element.textContent = deps.message(element.dataset.i18n!)
  }

  function downloadedStatus({ counts, originalUnavailable }: ExportSummary): string {
    const translated = deps.message("exportDownloaded", [String(counts.translated), String(counts.total)])
    return originalUnavailable ? `${translated} ${deps.message("originalUnavailable")}` : translated
  }

  function askAboutIncompletePage(): Promise<IncompletePageChoice> {
    prompt.hidden = false
    return new Promise((resolve) => {
      for (const [choice, button] of Object.entries(choices) as [IncompletePageChoice, HTMLButtonElement][]) {
        button.onclick = () => {
          for (const choiceButton of Object.values(choices)) choiceButton.onclick = null
          prompt.hidden = true
          resolve(choice)
        }
      }
    })
  }

  async function runExport(action: PendingAction): Promise<void> {
    for (const button of buttons) button.disabled = true
    status.textContent = ""
    try {
      if (await deps.isIncompletePage?.()) {
        const choice = await askAboutIncompletePage()
        if (choice === "cancel") {
          status.textContent = deps.message("exportCancelled")
          return
        }
      }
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
