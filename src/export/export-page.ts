import { buildDocument, type ExportDocument } from "./document"
import { findTranslationUnits } from "./extraction"
import { markdownFileName, renderMarkdown } from "./markdown"
import type { ExportSettings } from "./settings"

export interface ExportResult {
  markdown: string
  fileName: string
  counts: { translated: number; total: number }
  document: ExportDocument
  // Read Frog's Translation-only Mode replaced the Original on the page.
  originalUnavailable: boolean
}

export function exportPage(page: Document, settings: Pick<ExportSettings, "layout">, saved: Date): ExportResult {
  const units = findTranslationUnits(page)
  const exportDocument = buildDocument(page.body, { title: page.title, source: page.URL, saved })
  return {
    markdown: renderMarkdown(exportDocument, settings.layout),
    fileName: markdownFileName(exportDocument),
    counts: {
      translated: units.filter((unit) => unit.state === "translated").length,
      total: units.length,
    },
    document: exportDocument,
    originalUnavailable: units.some((unit) => unit.state === "translated" && unit.original === null),
  }
}
