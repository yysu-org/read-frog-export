import { MARKDOWN_EXPORT_COMMAND, type PendingActionStore } from "../commands/pending-action"
import { ObsidianOpenError } from "../destinations/obsidian"

export type MarkdownDestination = "download" | "obsidian"

export interface PopupDeps {
  message: (key: string) => string
  exportMarkdown: () => Promise<void>
  pendingActions: PendingActionStore
  loadDestination?: () => Promise<MarkdownDestination>
}

export async function initPopup(doc: Document, deps: PopupDeps): Promise<void> {
  const button = doc.querySelector<HTMLButtonElement>("#export-markdown")!
  const status = doc.querySelector<HTMLElement>("#status")!

  for (const element of doc.querySelectorAll<HTMLElement>("[data-i18n]")) {
    element.textContent = deps.message(element.dataset.i18n!)
  }

  const destination: MarkdownDestination = deps.loadDestination
    ? await deps.loadDestination()
    : "download"
  button.textContent = deps.message(
    destination === "obsidian" ? "saveToObsidian" : "downloadMarkdown",
  )

  async function runMarkdownExport(): Promise<void> {
    button.disabled = true
    status.textContent = ""
    try {
      await deps.exportMarkdown()
      status.textContent = deps.message(
        destination === "obsidian" ? "exportSavedToObsidian" : "exportDownloaded",
      )
    } catch (error) {
      console.error(error)
      status.textContent = deps.message(
        error instanceof ObsidianOpenError ? "exportObsidianOpenFailed" : "exportFailed",
      )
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
