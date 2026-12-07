import { buildDocument, type ExportDocument } from "./document"
import { findTranslationUnits, hasReadFrogTraces } from "./extraction"
import { markdownFileName, renderMarkdown } from "./markdown"
import type { ExportSettings } from "./settings"

export interface ExportResult {
  markdown: string
  fileName: string
  counts: { translated: number; total: number }
  document: ExportDocument
  // Read Frog's Translation-only Mode replaced the Original on the page.
  originalUnavailable: boolean
  nothingToExport: NothingToExport | null
}

// "no-unit-found": Read Frog left traces on the page but no Translation Unit
// could be found, most likely because a Read Frog update renamed its markup (ADR 0001).
export type NothingToExport = "no-translation" | "no-unit-found"

export function exportPage(page: Document, settings: Pick<ExportSettings, "layout">, saved: Date): ExportResult {
  const units = findTranslationUnits(page)
  const translated = units.filter((unit) => unit.state === "translated").length
  const exportDocument = buildDocument(page.body, { title: page.title, source: page.URL, saved })
  return {
    markdown: renderMarkdown(exportDocument, settings.layout),
    fileName: markdownFileName(exportDocument),
    counts: {
      translated,
      total: units.length,
    },
    document: exportDocument,
    originalUnavailable: units.some((unit) => unit.state === "translated" && unit.original === null),
    nothingToExport: nothingToExport(page, units.length, translated),
  }
}

function nothingToExport(page: Document, units: number, translated: number): NothingToExport | null {
  if (translated > 0) return null
  return units === 0 && hasReadFrogTraces(page) ? "no-unit-found" : "no-translation"
}
