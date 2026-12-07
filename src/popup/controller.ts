import { MARKDOWN_EXPORT_COMMAND, type PendingActionStore } from "../commands/pending-action"

export interface PopupDeps {
  message: (key: string) => string
  exportMarkdown: () => Promise<void>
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
      await deps.exportMarkdown()
      status.textContent = deps.message("exportDownloaded")
    } catch (error) {
      console.error(error)
      status.textContent = deps.message("exportFailed")
    } finally {
      button.disabled = false
    }
  }

  button.addEventListener("click", () => {
    void runMarkdownExport()
  })

  const pendingAction = await deps.pendingActions.consume()
  if (pendingAction === MARKDOWN_EXPORT_COMMAND) {
    await runMarkdownExport()
  }
}
