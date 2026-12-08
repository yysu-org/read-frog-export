import { browser } from "wxt/browser"
import { PRINT_DOCUMENT_KEY, PRINT_SUMMARY_KEY, renderPrintPage, type PrintableDocument } from "../../export/print"

const IMAGE_WAIT_LIMIT_MS = 10_000

void showPrintPage()

async function showPrintPage(): Promise<void> {
  const stored = await browser.storage.session.get([PRINT_DOCUMENT_KEY, PRINT_SUMMARY_KEY])
  const printable = stored[PRINT_DOCUMENT_KEY] as PrintableDocument | undefined
  if (!printable) {
    document.body.textContent = browser.i18n.getMessage("nothingToPrint")
    return
  }
  renderPrintPage(document, printable, stored[PRINT_SUMMARY_KEY] as string | undefined)
  await imagesSettled()
  window.print()
}

// Printing before the images arrive would leave them out of the PDF.
async function imagesSettled(): Promise<void> {
  const loads = [...document.images].map((image) => image.decode().catch(() => {}))
  const limit = new Promise<void>((resolve) => setTimeout(resolve, IMAGE_WAIT_LIMIT_MS))
  await Promise.race([Promise.all(loads), limit])
}
