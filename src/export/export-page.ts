import { buildDocument, type ExportDocument } from "./document"
import { findTranslationUnits } from "./extraction"
import { markdownFileName, renderMarkdown } from "./markdown"
import { selectScope } from "./scope"
import { DEFAULT_SETTINGS, type ExportSettings } from "./settings"

export interface ExportResult {
  markdown: string
  fileName: string
  counts: { translated: number; total: number }
  document: ExportDocument
  // Read Frog's Translation-only Mode replaced the Original on the page.
  originalUnavailable: boolean
  // An Incomplete Page: at least one unit in the Export Scope is Pending.
  incomplete: boolean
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
      translated: units.filter((unit) => unit.state === "translated").length,
      total: units.length,
    },
    document: exportDocument,
    originalUnavailable: units.some((unit) => unit.state === "translated" && unit.original === null),
    incomplete: units.some((unit) => unit.state === "pending"),
  }
}
