import { buildDocument, type ExportDocument } from "./document"
import { findTranslationUnits } from "./extraction"
import { markdownFileName, renderMarkdown } from "./markdown"
import type { ExportSettings } from "./settings"

export interface ExportResult {
  markdown: string
  fileName: string
  counts: { translated: number; total: number }
  document: ExportDocument
}

export function exportPage(page: Document, settings: Pick<ExportSettings, "layout">, saved: Date): ExportResult {
  const units = findTranslationUnits(page)
  const exportDocument = buildDocument(page.body, { title: page.title, source: page.URL, saved })
  return {
    markdown: renderMarkdown(exportDocument, settings.layout),
    fileName: markdownFileName(exportDocument),
    counts: {
      translated: units.filter((unit) => unit.translation !== null).length,
      total: units.length,
    },
    document: exportDocument,
  }
}
