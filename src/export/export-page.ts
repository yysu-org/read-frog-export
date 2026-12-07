import { buildDocument } from "./document"
import { findTranslationUnits } from "./extraction"
import { markdownFileName, renderMarkdown } from "./markdown"
import type { ExportSettings } from "./settings"

export interface ExportResult {
  markdown: string
  fileName: string
  counts: { translated: number; total: number }
  // Read Frog's Translation-only Mode replaced the Original on the page.
  originalUnavailable: boolean
}

export function exportPage(page: Document, _settings: ExportSettings, saved: Date): ExportResult {
  const units = findTranslationUnits(page)
  const exportDocument = buildDocument(page.body, { title: page.title, source: page.URL, saved })
  return {
    markdown: renderMarkdown(exportDocument),
    fileName: markdownFileName(exportDocument),
    counts: {
      translated: units.filter((unit) => unit.state === "translated").length,
      total: units.length,
    },
    originalUnavailable: units.some((unit) => unit.state === "translated" && unit.original === null),
  }
}
