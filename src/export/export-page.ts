import { buildDocument } from "./document"
import { findTranslationUnits } from "./extraction"
import { markdownFileName, renderMarkdown } from "./markdown"
import type { ExportSettings } from "./settings"

export interface ExportResult {
  markdown: string
  fileName: string
  counts: { translated: number; total: number }
}

export function exportPage(page: Document, settings: ExportSettings, saved: Date): ExportResult {
  const units = findTranslationUnits(page)
  const document = buildDocument(units, { title: page.title, source: page.URL, saved })
  return {
    markdown: renderMarkdown(document, settings),
    fileName: markdownFileName(document),
    counts: {
      translated: units.filter((unit) => unit.translation !== null).length,
      total: units.length,
    },
  }
}
