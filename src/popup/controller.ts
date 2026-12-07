import {
  MARKDOWN_EXPORT_COMMAND,
  PDF_EXPORT_COMMAND,
  type PendingAction,
  type PendingActionStore,
} from "../commands/pending-action"

export interface PopupDeps {
  message: (key: string) => string
  exportMarkdown: () => Promise<void>
  exportPdf: () => Promise<void>
  pendingActions: PendingActionStore
}

export async function initPopup(doc: Document, deps: PopupDeps): Promise<void> {
  const status = doc.querySelector<HTMLElement>("#status")!
  const exports: Record<PendingAction, { button: HTMLButtonElement; run: () => Promise<void>; done: string }> = {
    [MARKDOWN_EXPORT_COMMAND]: {
      button: doc.querySelector<HTMLButtonElement>("#export-markdown")!,
      run: deps.exportMarkdown,
      done: "exportDownloaded",
    },
    [PDF_EXPORT_COMMAND]: {
      button: doc.querySelector<HTMLButtonElement>("#export-pdf")!,
      run: deps.exportPdf,
      done: "printPageOpened",
    },
  }
  const buttons = Object.values(exports).map((entry) => entry.button)

  for (const element of doc.querySelectorAll<HTMLElement>("[data-i18n]")) {
    element.textContent = deps.message(element.dataset.i18n!)
  }

  async function runExport(action: PendingAction): Promise<void> {
    const { run, done } = exports[action]
    for (const button of buttons) button.disabled = true
    status.textContent = ""
    try {
      await run()
      status.textContent = deps.message(done)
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
