import { TRANSLATION_ONLY_MARKER, TRANSLATION_WRAPPER } from "../read-frog/selectors"
import {
  isReadFrogUi,
  isTranslationOnlyElement,
  isUntranslatedParagraph,
  isWrapper,
  normalizeText,
  unitOfTranslationOnlyElement,
  unitOfUntranslatedParagraph,
  unitOfWrapper,
  withoutWrappers,
  type TranslationUnit,
} from "./extraction"

export interface HeadingBlock {
  type: "heading"
  level: number
  unit: TranslationUnit
}

export interface ParagraphBlock {
  type: "paragraph"
  unit: TranslationUnit
}

export interface ListBlock {
  type: "list"
  ordered: boolean
  items: ListItem[]
}

export interface ListItem {
  unit: TranslationUnit
  lists: ListBlock[]
}

export interface QuoteBlock {
  type: "quote"
  blocks: Block[]
}

export interface CodeBlock {
  type: "code"
  text: string
  language: string | null
}

export interface ImageBlock {
  type: "image"
  src: string
  alt: string
}

// The first row is the header row.
export interface TableBlock {
  type: "table"
  rows: TranslationUnit[][]
}

export type Block =
  | HeadingBlock
  | ParagraphBlock
  | ListBlock
  | QuoteBlock
  | CodeBlock
  | ImageBlock
  | TableBlock

export interface ExportDocument {
  title: string
  originalTitle: string | null
  source: string
  saved: Date
  blocks: Block[]
}

const HEADING_TAGS = new Set(["H1", "H2", "H3", "H4", "H5", "H6"])

export function buildDocument(
  root: Element,
  page: { title: string; source: string; saved: Date },
  inScope: (element: Element) => boolean = () => true,
): ExportDocument {
  const blocks = tidy(blocksIn(root, inScope))
  const top = topHeading(blocks)
  if (!top) return { ...page, originalTitle: null, blocks }

  return {
    ...page,
    title: top.unit.translation ?? top.unit.original ?? page.title,
    originalTitle: top.unit.translation !== null && top.unit.original ? top.unit.original : null,
    blocks: blocks
      .filter((block) => block !== top)
      .map((block) =>
        block.type === "heading" ? { ...block, level: Math.max(1, block.level - top.level) } : block,
      ),
  }
}

// Open shadow roots are walked; iframes are not, since only their element is
// part of this document.
function blocksIn(container: ParentNode, inScope: (element: Element) => boolean): Block[] {
  return [...container.children].flatMap((child) => blocksOf(child, inScope))
}

function blocksOf(element: Element, inScope: (element: Element) => boolean): Block[] {
  if (isReadFrogUi(element)) return []
  if (isWrapper(element)) {
    return inScope(element) ? [{ type: "paragraph", unit: unitOfWrapper(element) }] : []
  }
  if (HEADING_TAGS.has(element.tagName)) {
    return inScope(element)
      ? [{ type: "heading", level: Number(element.tagName[1]), unit: unitOfElement(element) }]
      : []
  }
  if (element.tagName === "UL" || element.tagName === "OL") return inScope(element) ? [listOf(element)] : []
  if (element.tagName === "BLOCKQUOTE") return [{ type: "quote", blocks: blocksIn(element, inScope) }]
  if (element.tagName === "PRE") return inScope(element) ? [codeOf(element)] : []
  if (element.tagName === "TABLE") {
    if (!inScope(element)) return []
    const rows = [...(element as HTMLTableElement).rows].map((row) =>
      [...row.cells].map((cell) => unitOfElement(cell)),
    )
    return [{ type: "table", rows }]
  }
  if (element.tagName === "IMG") {
    if (!inScope(element)) return []
    const image = element as HTMLImageElement
    return [{ type: "image", src: image.src, alt: image.alt }]
  }
  if (isTranslationOnlyElement(element)) {
    return [
      ...(inScope(element)
        ? [{ type: "paragraph" as const, unit: unitOfTranslationOnlyElement(element) }]
        : []),
      ...blocksIn(element, inScope),
    ]
  }
  if (isUntranslatedParagraph(element)) {
    return [
      ...(inScope(element)
        ? [{ type: "paragraph" as const, unit: unitOfUntranslatedParagraph(element) }]
        : []),
      ...blocksIn(element, inScope),
    ]
  }
  return [...(element.shadowRoot ? blocksIn(element.shadowRoot, inScope) : []), ...blocksIn(element, inScope)]
}

function codeOf(pre: Element): CodeBlock {
  const languageClass = [pre, ...pre.querySelectorAll("code")]
    .map((element) => /(?:^|\s)(?:language|lang)-(\S+)/.exec(element.className)?.[1])
    .find(Boolean)
  return { type: "code", text: withoutWrappers(pre).textContent ?? "", language: languageClass ?? null }
}

const LISTS = "ul, ol"

function listOf(list: Element): ListBlock {
  const items = [...list.children]
    .filter((child) => child.tagName === "LI")
    .map((item) => ({
      unit: unitOfElement(item, LISTS),
      lists: [...item.querySelectorAll(LISTS)]
        .filter((nested) => nested.parentElement?.closest(LISTS) === list)
        .map(listOf),
    }))
    .filter((item) => !isEmptyUnit(item.unit) || item.lists.length > 0)
  return { type: "list", ordered: list.tagName === "OL", items }
}

const UNITS = `${TRANSLATION_WRAPPER}, ${TRANSLATION_ONLY_MARKER}`

// The Translation of every unit inside the element, or the element's own text
// as an Untranslated unit when Read Frog left it alone. Descendants matching
// `excluded` belong to other blocks and are left out.
function unitOfElement(element: Element, excluded?: string): TranslationUnit {
  if (isTranslationOnlyElement(element)) return unitOfTranslationOnlyElement(element, excluded)
  const isOwn = (node: Element) => {
    const other = excluded ? node.parentElement?.closest(excluded) : null
    return (!other || !element.contains(other)) && !node.parentElement?.closest(UNITS)
  }
  const units = [...element.querySelectorAll<HTMLElement>(UNITS)]
    .filter(isOwn)
    .map((node) => (isWrapper(node) ? unitOfWrapper(node) : unitOfTranslationOnlyElement(node, excluded)))
  if (units.length === 0) {
    const copy = withoutWrappers(element) as Element
    if (excluded) copy.querySelectorAll(excluded).forEach((node) => node.remove())
    return {
      state: "untranslated",
      original: normalizeText(copy.textContent ?? ""),
      originalHtml: copy.innerHTML,
      translation: null,
    }
  }
  const joined = (values: (string | null)[]) => {
    const present = values.filter((value): value is string => value !== null)
    return present.length > 0 ? present.join(" ") : null
  }
  const translation = joined(units.map((unit) => unit.translation))
  return {
    state: translation === null ? units[0]!.state : "translated",
    original: joined(units.map((unit) => unit.original)),
    originalHtml: joined(units.map((unit) => unit.originalHtml)),
    translation,
  }
}

// Drops empty blocks and repeats of a block already seen.
function tidy(blocks: Block[]): Block[] {
  const seen = new Set<string>()
  return blocks
    .map((block) => (block.type === "quote" ? { ...block, blocks: tidy(block.blocks) } : block))
    .filter((block) => {
      const key = JSON.stringify(block)
      if (isEmpty(block) || seen.has(key)) return false
      seen.add(key)
      return true
    })
}

function isEmpty(block: Block): boolean {
  if (block.type === "list") return block.items.length === 0
  if (block.type === "quote") return block.blocks.length === 0
  if (block.type === "code") return block.text.trim() === ""
  if (block.type === "image") return block.src === ""
  if (block.type === "table") return block.rows.flat().every(isEmptyUnit)
  return isEmptyUnit(block.unit)
}

function isEmptyUnit(unit: TranslationUnit): boolean {
  return !unit.original && !unit.translation
}

function topHeading(blocks: Block[]): HeadingBlock | undefined {
  const headings = blocks.filter((block): block is HeadingBlock => block.type === "heading")
  const topLevel = Math.min(...headings.map((heading) => heading.level))
  return headings.find((heading) => heading.level === topLevel)
}
