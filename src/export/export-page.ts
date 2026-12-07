import { buildDocument } from "./document"
import { findTranslationUnits } from "./extraction"
import { markdownFileName, renderMarkdown } from "./markdown"
import { selectScope } from "./scope"
import { DEFAULT_SETTINGS, type ExportSettings } from "./settings"

export interface ExportResult {
  markdown: string
  fileName: string
  counts: { translated: number; total: number }
}

export function exportPage(
  page: Document,
  settings: Pick<ExportSettings, "layout"> & Partial<Pick<ExportSettings, "exportScope">>,
  saved: Date,
): ExportResult {
  const inScope = selectScope(page, settings.exportScope ?? DEFAULT_SETTINGS.exportScope)
  const units = findTranslationUnits(page, inScope)
  const exportDocument = buildDocument(page.body, { title: page.title, source: page.URL, saved }, inScope)
  return {
    markdown: renderMarkdown(exportDocument, settings.layout),
    fileName: markdownFileName(exportDocument),
    counts: {
      translated: units.filter((unit) => unit.translation !== null).length,
      total: units.length,
    },
  }
}
