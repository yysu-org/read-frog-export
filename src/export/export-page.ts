import { buildDocument, type ExportDocument } from "./document"
import { findTranslationUnits, hasReadFrogTraces } from "./extraction"
import { markdownFileName, renderMarkdown } from "./markdown"
import { selectScope } from "./scope"
import { DEFAULT_SETTINGS, type ExportSettings, type Layout } from "./settings"

export interface ExportResult {
  markdown: string
  fileName: string
  counts: { translated: number; total: number }
  document: ExportDocument
  // Read Frog's Translation-only Mode replaced the Original on the page.
  originalUnavailable: boolean
  // An Incomplete Page: at least one unit in the Export Scope is Pending.
  incomplete: boolean
  // What stops a Destination that shows Translations; see nothingToExportFor.
  nothingToExport: NothingToExport | null
}

// "no-unit-found": Read Frog left traces on the page but no Translation Unit
// could be found, most likely because a Read Frog update renamed its markup (ADR 0001).
// "original-unavailable": Translation Omitted was chosen but Translation-only
// Mode replaced at least one Original.
export type NothingToExport = "no-translation" | "no-unit-found" | "original-unavailable"

export function exportPage(
  page: Document,
  settings: Pick<ExportSettings, "layout"> & Partial<Pick<ExportSettings, "exportScope">>,
  saved: Date,
): ExportResult {
  const inScope = selectScope(page, settings.exportScope ?? DEFAULT_SETTINGS.exportScope)
  const units = findTranslationUnits(page, inScope)
  const translated = units.filter((unit) => unit.state === "translated").length
  const exportDocument = buildDocument(page.body, { title: page.title, source: page.URL, saved }, inScope)
  return {
    markdown: renderMarkdown(exportDocument, settings.layout),
    fileName: markdownFileName(exportDocument, settings.layout),
    counts: {
      translated,
      total: units.length,
    },
    document: exportDocument,
    originalUnavailable: units.some((unit) => unit.state === "translated" && unit.original === null),
    incomplete: units.some((unit) => unit.state === "pending"),
    nothingToExport: nothingToExport(page, units.length, translated),
  }
}

function nothingToExport(page: Document, units: number, translated: number): NothingToExport | null {
  if (translated > 0) return null
  return units === 0 && hasReadFrogTraces(page) ? "no-unit-found" : "no-translation"
}

// What stops an Export rendered with this Layout. Translation Omitted needs the
// Originals, not any Translation, and exports nothing rather than a note with gaps.
export function nothingToExportFor(result: ExportResult, layout: Layout): NothingToExport | null {
  if (layout !== "translation-omitted") return result.nothingToExport
  if (result.originalUnavailable) return "original-unavailable"
  return result.counts.total === 0 ? result.nothingToExport : null
}
