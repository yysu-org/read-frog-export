import {
  MARKDOWN_EXPORT_COMMAND,
  PDF_EXPORT_COMMAND,
  type PendingAction,
  type PendingActionStore,
} from "../commands/pending-action"
import type { CompletionScrollResult } from "../completion-scroll/completion-scroll"
import { ObsidianOpenError } from "../destinations/obsidian"
import { nothingToExportFor, type ExportResult, type NothingToExport } from "../export/export-page"
import { DEFAULT_SETTINGS, LAYOUTS, type Layout } from "../export/settings"

export type ExportCounts = Pick<ExportResult, "counts" | "originalUnavailable">
export type ExportSummary = ExportCounts & {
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

// A PDF always shows Translations, so it is checked as Original Quoted.
export function requireSomethingToExport(result: ExportResult, layout: Layout = "original-quoted"): ExportResult {
  const reason = nothingToExportFor(result, layout)
  if (reason !== null) throw new NothingToExportError(reason)
  return result
}

export interface LayoutSetting {
  load: () => Promise<Layout>
  save: (layout: Layout) => Promise<void>
}

export interface PopupDeps {
  message: (key: string, substitutions?: string[]) => string
  exportMarkdown: (layout: Layout) => Promise<ExportSummary>
  exportPdf: () => Promise<ExportCounts>
  // Whether the active tab is an Incomplete Page. When absent, every page is
  // treated as complete.
  isIncompletePage?: () => Promise<boolean>
  // Runs a Completion Scroll on the active tab. When absent, waiting for
  // translation is unavailable.
  completionScroll?: () => Promise<CompletionScrollResult>
  pendingActions: PendingActionStore
  loadDestination?: () => Promise<MarkdownDestination>
  // When absent, the default Layout is used and not saved.
  layoutSetting?: LayoutSetting
}

export type IncompletePageChoice = "export-translated" | "wait" | "cancel"
type ConfirmationChoice = "start" | "cancel"
type TimeoutChoice = "export-anyway" | "cancel"

export async function initPopup(doc: Document, deps: PopupDeps): Promise<void> {
  const status = doc.querySelector<HTMLElement>("#status")!
  const markdownButton = doc.querySelector<HTMLButtonElement>("#export-markdown")!
  const openInObsidianButton = doc.querySelector<HTMLButtonElement>("#open-in-obsidian")!

  for (const element of doc.querySelectorAll<HTMLElement>("[data-i18n]")) {
    element.textContent = deps.message(element.dataset.i18n!)
  }

  // Loaded together: the buttons have no listeners until both arrive.
  const [destination, savedLayout] = await Promise.all([
    deps.loadDestination ? deps.loadDestination() : ("download" as const),
    deps.layoutSetting ? deps.layoutSetting.load() : DEFAULT_SETTINGS.layout,
  ])
  markdownButton.textContent = deps.message(
    destination === "obsidian" ? "saveToObsidian" : "downloadMarkdown",
  )

  const layoutSelect = doc.querySelector<HTMLSelectElement>("#layout")!
  let layout: Layout = savedLayout
  layoutSelect.value = layout
  // The export reads the saved Layout, so it waits for the last save.
  let savingLayout = Promise.resolve()
  layoutSelect.addEventListener("change", () => {
    const chosen = layoutSelect.value as Layout
    if (!LAYOUTS.includes(chosen)) return
    const previous = layout
    layout = chosen
    // An unsaved choice would not reach the export, so the popup goes back to the saved one.
    savingLayout = savingLayout.then(() => deps.layoutSetting?.save(chosen)).catch((error: unknown) => {
      console.error(error)
      layout = previous
      layoutSelect.value = previous
    })
  })

  const exports: Record<
    PendingAction,
    { button: HTMLButtonElement; run: (clicked: boolean) => Promise<string> }
  > = {
    [MARKDOWN_EXPORT_COMMAND]: {
      button: markdownButton,
      run: async (clicked) => {
        await savingLayout
        const summary = await deps.exportMarkdown(layout)
        if (summary.openInObsidian && !clicked) {
          offerOpenInObsidian(summary)
          return markdownCountedStatus("exportCopiedForObsidian", summary)
        }
        await summary.openInObsidian?.()
        return markdownStatus(summary)
      },
    },
    [PDF_EXPORT_COMMAND]: {
      button: doc.querySelector<HTMLButtonElement>("#export-pdf")!,
      run: async () => {
        const counts = await deps.exportPdf()
        return `${deps.message("printPageOpened")} ${countedStatus("unitsTranslated", counts)}`
      },
    },
  }
  const translateWholePageButton = doc.querySelector<HTMLButtonElement>("#translate-whole-page")!
  translateWholePageButton.hidden = !deps.completionScroll
  const buttons = [...Object.values(exports).map((entry) => entry.button), translateWholePageButton]
  const prompt = doc.querySelector<HTMLElement>("#incomplete-page")!
  const choices: Record<IncompletePageChoice, HTMLButtonElement> = {
    "export-translated": doc.querySelector<HTMLButtonElement>("#export-translated")!,
    wait: doc.querySelector<HTMLButtonElement>("#wait-for-translation")!,
    cancel: doc.querySelector<HTMLButtonElement>("#cancel-export")!,
  }
  choices.wait.disabled = !deps.completionScroll
  const confirmation = doc.querySelector<HTMLElement>("#completion-scroll-confirm")!
  const confirmationChoices: Record<ConfirmationChoice, HTMLButtonElement> = {
    start: doc.querySelector<HTMLButtonElement>("#start-completion-scroll")!,
    cancel: doc.querySelector<HTMLButtonElement>("#cancel-completion-scroll")!,
  }
  const timeout = doc.querySelector<HTMLElement>("#completion-scroll-timeout")!
  const timeoutChoices: Record<TimeoutChoice, HTMLButtonElement> = {
    "export-anyway": doc.querySelector<HTMLButtonElement>("#export-anyway")!,
    cancel: doc.querySelector<HTMLButtonElement>("#cancel-after-timeout")!,
  }

  function markdownStatus(summary: ExportSummary): string {
    return markdownCountedStatus(destination === "obsidian" ? "exportSavedToObsidian" : "exportDownloaded", summary)
  }

  // Translation counts say nothing about a note holding only Originals.
  function markdownCountedStatus(key: string, summary: ExportSummary): string {
    return layout === "translation-omitted" ? deps.message(`${key}OriginalOnly`) : countedStatus(key, summary)
  }

  function countedStatus(key: string, { counts, originalUnavailable }: ExportCounts): string {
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

  function ask<Choice extends string>(group: HTMLElement, buttons: Record<Choice, HTMLButtonElement>): Promise<Choice> {
    group.hidden = false
    return new Promise((resolve) => {
      for (const [choice, button] of Object.entries(buttons) as [Choice, HTMLButtonElement][]) {
        button.onclick = () => {
          for (const choiceButton of Object.values<HTMLButtonElement>(buttons)) choiceButton.onclick = null
          group.hidden = true
          resolve(choice)
        }
      }
    })
  }

  // Whether to go on with the export.
  async function runCompletionScroll(): Promise<boolean> {
    if ((await ask(confirmation, confirmationChoices)) === "cancel") return false
    status.textContent = deps.message("completionScrollRunning")
    const { timedOut, pending } = await deps.completionScroll!()
    status.textContent = ""
    if (!timedOut) return true
    doc.querySelector("#completion-scroll-timeout-message")!.textContent = deps.message(
      "completionScrollTimedOut",
      [String(pending)],
    )
    return (await ask(timeout, timeoutChoices)) === "export-anyway"
  }

  function showNothingToExport(reason: NothingToExport): void {
    if (reason === "no-translation") {
      status.textContent = deps.message("nothingTranslated")
      return
    }
    if (reason === "original-unavailable") {
      status.textContent = deps.message("nothingOriginalToExport")
      return
    }
    const report = doc.createElement("a")
    report.href = ISSUE_TRACKER_URL
    report.target = "_blank"
    report.rel = "noopener"
    report.textContent = deps.message("reportReadFrogChange")
    status.replaceChildren(`${deps.message("noUnitFound")} `, report)
  }

  // Pending Translations do not hold up a note holding only Originals.
  async function asksAboutIncompletePage(action: PendingAction): Promise<boolean> {
    if (action !== MARKDOWN_EXPORT_COMMAND) return true
    await savingLayout
    return layout !== "translation-omitted"
  }

  // scrollFirst: the "translate the whole page, then export" action, which
  // runs a Completion Scroll whether or not the page is an Incomplete Page.
  async function runExport(action: PendingAction, clicked: boolean, scrollFirst = false): Promise<void> {
    for (const button of buttons) button.disabled = true
    openInObsidianButton.hidden = true
    openInObsidianButton.onclick = null
    status.textContent = ""
    try {
      const choice = scrollFirst
        ? "wait"
        : (await asksAboutIncompletePage(action)) && (await deps.isIncompletePage?.())
          ? await ask(prompt, choices)
          : null
      if (choice === "cancel" || (choice === "wait" && !(await runCompletionScroll()))) {
        status.textContent = deps.message("exportCancelled")
        return
      }
      // Chromium's user activation from the click lapses within seconds, long
      // before a Completion Scroll ends.
      status.textContent = await exports[action].run(clicked && choice !== "wait")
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

  translateWholePageButton.addEventListener("click", () => {
    void runExport(MARKDOWN_EXPORT_COMMAND, true, true)
  })

  const pendingAction = await deps.pendingActions.consume()
  if (pendingAction !== null) {
    await runExport(pendingAction, false)
  }
}
