import type { TranslationUnit } from "./extraction"

export interface ParagraphBlock {
  type: "paragraph"
  unit: TranslationUnit
}

export type Block = ParagraphBlock

export interface ExportDocument {
  title: string
  source: string
  saved: Date
  blocks: Block[]
}

export function buildDocument(
  units: TranslationUnit[],
  page: { title: string; source: string; saved: Date },
): ExportDocument {
  return {
    ...page,
    blocks: units.map((unit) => ({ type: "paragraph", unit })),
  }
}
