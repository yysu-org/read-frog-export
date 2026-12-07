import {
  MARKDOWN_EXPORT_COMMAND,
  PDF_EXPORT_COMMAND,
  type PendingAction,
  type PendingActionStore,
} from "../commands/pending-action"
import { ObsidianOpenError } from "../destinations/obsidian"
import type { ExportResult, NothingToExport } from "../export/export-page"

export type ExportSummary = Pick<ExportResult, "counts" | "originalUnavailable"> & {
  // Set when the note is on the clipboard and Obsidian still has to be opened.
  // Chromium launches obsidian:// only with user activation, so without a click
  // in the popup the reader opens it with the "Open in Obsidian" button.
  openInObsidian?: () => Promise<void> | void
}
export type MarkdownDestination = "download" | "obsidian"

const ISSUE_TRACKER_URL = "https://github.com/yysu-org/read-frog-export/issues"

// Thrown by a Destination before it produces a file or print page.
export class NothingToExportError extends Error {
  constructor(readonly reason: NothingToExport) {
    super(`Nothing to export: ${reason}`)
    this.name = "NothingToExportError"
  }
}

export function requireSomethingToExport(result: ExportResult): ExportResult {
  if (result.nothingToExport !== null) throw new NothingToExportError(result.nothingToExport)
  return result
}

export interface PopupDeps {
  message: (key: string, substitutions?: string[]) => string
  exportMarkdown: () => Promise<ExportSummary>
  exportPdf: () => Promise<void>
  // Whether the active tab is an Incomplete Page. When absent, every page is
  // treated as complete.
  isIncompletePage?: () => Promise<boolean>
  pendingActions: PendingActionStore
  loadDestination?: () => Promise<MarkdownDestination>
}

// "wait" is offered once the Completion Scroll exists (#12); until then its
// button stays disabled.
export type IncompletePageChoice = "export-translated" | "wait" | "cancel"

export async function initPopup(doc: Document, deps: PopupDeps): Promise<void> {
  const status = doc.querySelector<HTMLElement>("#status")!
  const markdownButton = doc.querySelector<HTMLButtonElement>("#export-markdown")!
  const openInObsidianButton = doc.querySelector<HTMLButtonElement>("#open-in-obsidian")!

  for (const element of doc.querySelectorAll<HTMLElement>("[data-i18n]")) {
    element.textContent = deps.message(element.dataset.i18n!)
  }

  const destination: MarkdownDestination = deps.loadDestination
    ? await deps.loadDestination()
    : "download"
  markdownButton.textContent = deps.message(
    destination === "obsidian" ? "saveToObsidian" : "downloadMarkdown",
  )

  const exports: Record<
    PendingAction,
    { button: HTMLButtonElement; run: (clicked: boolean) => Promise<string> }
  > = {
    [MARKDOWN_EXPORT_COMMAND]: {
      button: markdownButton,
      run: async (clicked) => {
        const summary = await deps.exportMarkdown()
        if (summary.openInObsidian && !clicked) {
          offerOpenInObsidian(summary)
          return countedStatus("exportCopiedForObsidian", summary)
        }
        await summary.openInObsidian?.()
        return markdownStatus(summary)
      },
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

  function markdownStatus(summary: ExportSummary): string {
    return countedStatus(destination === "obsidian" ? "exportSavedToObsidian" : "exportDownloaded", summary)
  }

  function countedStatus(key: string, { counts, originalUnavailable }: ExportSummary): string {
    const translated = deps.message(key, [String(counts.translated), String(counts.total)])
    return originalUnavailable ? `${translated} ${deps.message("originalUnavailable")}` : translated
  }

  function offerOpenInObsidian(summary: ExportSummary): void {
    openInObsidianButton.hidden = false
    openInObsidianButton.onclick = async () => {
      try {
        await summary.openInObsidian!()
        openInObsidianButton.hidden = true
        openInObsidianButton.onclick = null
        status.textContent = markdownStatus(summary)
      } catch (error) {
        console.error(error)
        status.textContent = deps.message("exportObsidianOpenFailed")
      }
    }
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

  function showNothingToExport(reason: NothingToExport): void {
    if (reason === "no-translation") {
      status.textContent = deps.message("nothingTranslated")
      return
    }
    const report = doc.createElement("a")
    report.href = ISSUE_TRACKER_URL
    report.target = "_blank"
    report.rel = "noopener"
    report.textContent = deps.message("reportReadFrogChange")
    status.replaceChildren(`${deps.message("noUnitFound")} `, report)
  }

  async function runExport(action: PendingAction, clicked: boolean): Promise<void> {
    for (const button of buttons) button.disabled = true
    openInObsidianButton.hidden = true
    openInObsidianButton.onclick = null
    status.textContent = ""
    try {
      if (await deps.isIncompletePage?.()) {
        const choice = await askAboutIncompletePage()
        if (choice === "cancel") {
          status.textContent = deps.message("exportCancelled")
          return
        }
      }
      status.textContent = await exports[action].run(clicked)
    } catch (error) {
      if (error instanceof NothingToExportError) {
        showNothingToExport(error.reason)
      } else {
        console.error(error)
        status.textContent = deps.message(
          error instanceof ObsidianOpenError ? "exportObsidianOpenFailed" : "exportFailed",
        )
      }
    } finally {
      for (const button of buttons) button.disabled = false
    }
  }

  for (const [action, { button }] of Object.entries(exports) as [PendingAction, { button: HTMLButtonElement }][]) {
    button.addEventListener("click", () => {
      void runExport(action, true)
    })
  }

  const pendingAction = await deps.pendingActions.consume()
  if (pendingAction !== null) {
    await runExport(pendingAction, false)
  }
}
