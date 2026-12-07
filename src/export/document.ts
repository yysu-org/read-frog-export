import { TRANSLATION_ONLY_MARKER, TRANSLATION_WRAPPER } from "../read-frog/selectors"
import {
  isBlock,
  isReadFrogUi,
  isTranslationOnlyElement,
  isUntranslatedUnit,
  isWrapper,
  normalizeText,
  originalNodes,
  unitOfTranslationOnlyElement,
  unitOfUntranslatedElement,
  unitOfWrapper,
  detachedCopy,
  type TranslationUnit,
} from "./extraction"
import type { ScopePredicate } from "./scope"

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

// An item's text and nested lists, in page order.
export interface ListItem {
  blocks: (ParagraphBlock | ListBlock)[]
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
  // The destination of the link the image sits in, if any.
  link?: string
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
  inScope: ScopePredicate = () => true,
): ExportDocument {
  const blocks = dropEmptyAndRepeatedBlocks(blocksIn(root, inScope))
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
function blocksIn(container: ParentNode, inScope: ScopePredicate): Block[] {
  return [...container.children].flatMap((child) => blocksOf(child, inScope))
}

function blocksOf(element: Element, inScope: ScopePredicate): Block[] {
  if (isReadFrogUi(element)) return []
  if (isWrapper(element)) return inScope(element) ? [paragraphOf(unitOfWrapper(element), element)] : []
  if (HEADING_TAGS.has(element.tagName)) {
    return inScope(element)
      ? [{ type: "heading", level: Number(element.tagName[1]), unit: unitOfElement(element) }]
      : []
  }
  // Readability unwraps some containers (a single-cell table, for one), so an
  // out-of-scope container can still hold in-scope content.
  if (element.tagName === "UL" || element.tagName === "OL") {
    return inScope(element) ? [listOf(element)] : blocksIn(element, inScope)
  }
  if (element.tagName === "BLOCKQUOTE") return [{ type: "quote", blocks: quoteBlocks(element, inScope) }]
  if (element.tagName === "PRE") return inScope(element) ? [codeOf(element)] : []
  if (element.tagName === "TABLE") {
    return inScope(element)
      ? [{ type: "table", rows: tableRows(element as HTMLTableElement) }]
      : blocksIn(element, inScope)
  }
  if (element.tagName === "IMG") {
    if (!inScope(element)) return []
    const image = element as HTMLImageElement
    // The source the browser picked from srcset or <picture>, when it has picked one.
    const link = image.closest("a[href]") as HTMLAnchorElement | null
    return [{ type: "image", src: image.currentSrc || image.src, alt: image.alt, ...(link ? { link: link.href } : {}) }]
  }
  if (isTranslationOnlyElement(element)) {
    return [
      ...(inScope(element)
        ? [{ type: "paragraph" as const, unit: unitOfTranslationOnlyElement(element) }]
        : []),
      ...blocksIn(element, inScope),
    ]
  }
  if (isUntranslatedUnit(element)) {
    return [
      ...(inScope(element) ? [paragraphOf(unitOfUntranslatedElement(element), element)] : []),
      ...blocksIn(element, inScope),
    ]
  }
  return [...(element.shadowRoot ? blocksIn(element.shadowRoot, inScope) : []), ...blocksIn(element, inScope)]
}

// Text sitting directly in the quote, between its blocks, is a paragraph too.
function firstNonBlankText(nodes: Node[]): Node | null {
  for (const node of nodes) {
    if (node.nodeType === Node.TEXT_NODE) {
      if (node.textContent?.trim()) return node
      continue
    }
    const walker = node.ownerDocument!.createTreeWalker(node, NodeFilter.SHOW_TEXT)
    for (let text = walker.nextNode(); text; text = walker.nextNode()) {
      if (text.textContent?.trim()) return text
    }
  }
  return null
}

function quoteBlocks(quote: Element, inScope: ScopePredicate): Block[] {
  if (isTranslationOnlyElement(quote)) {
    return [
      ...(inScope(quote) ? [{ type: "paragraph" as const, unit: unitOfTranslationOnlyElement(quote) }] : []),
      ...blocksIn(quote, inScope),
    ]
  }
  const blocks: Block[] = []
  let run: Node[] = []
  // Images stay in the run so a wrapper's Original can reach back past them;
  // they become image blocks of their own, as in any paragraph.
  const flush = () => {
    if (run.length > 0 && inScope(quote)) {
      const images = run.flatMap((node) =>
        node.nodeType !== Node.ELEMENT_NODE
          ? []
          : (node as Element).tagName === "IMG"
            ? [node as Element]
            : [...(node as Element).querySelectorAll("img")],
      )
      const firstText = firstNonBlankText(run)
      const leads = (image: Element) =>
        !firstText || Boolean(image.compareDocumentPosition(firstText) & Node.DOCUMENT_POSITION_FOLLOWING)
      const imageBlocks = (placed: Element[]) => placed.flatMap((image) => blocksOf(image, inScope))
      blocks.push(...imageBlocks(images.filter(leads)))
      const unit = unitOfNodes(quote, run)
      if (!isEmptyUnit(unit)) blocks.push(paragraphOf(unit, quote))
      blocks.push(...imageBlocks(images.filter((image) => !leads(image))))
    }
    run = []
  }
  for (const node of quote.childNodes) {
    const isText = node.nodeType === Node.TEXT_NODE
    const isInline = node.nodeType === Node.ELEMENT_NODE && !isBlock(node)
    if (isText || isInline) {
      run.push(node)
      continue
    }
    flush()
    if (node.nodeType === Node.ELEMENT_NODE) blocks.push(...blocksOf(node as Element, inScope))
  }
  flush()
  return blocks
}

// The images of a paragraph are image blocks of their own, so its Original
// leaves them out.
function paragraphOf(unit: TranslationUnit, element: Element): ParagraphBlock {
  if (unit.originalHtml === null) return { type: "paragraph", unit }
  const template = element.ownerDocument.createElement("template")
  template.innerHTML = unit.originalHtml
  template.content.querySelectorAll("img").forEach((image) => image.remove())
  return { type: "paragraph", unit: { ...unit, originalHtml: template.innerHTML } }
}

// Spans come from the page, so the grid is bounded: a span never reaches past
// its row group (as in HTML's table model) or past this many columns.
const MAX_TABLE_COLUMNS = 1000

// Markdown cannot merge cells, so a cell spanning several positions keeps the
// first one and leaves the others empty, keeping every column aligned.
function tableRows(table: HTMLTableElement): TranslationUnit[][] {
  const grid: TranslationUnit[][] = []
  const rows = [...table.rows]
  const rowsLeft = new Map<HTMLTableRowElement, number>()
  for (const group of new Set(rows.map((row) => row.parentElement))) {
    const groupRows = rows.filter((row) => row.parentElement === group)
    groupRows.forEach((row, index) => rowsLeft.set(row, groupRows.length - index))
  }
  rows.forEach((row, rowIndex) => {
    const rowsLeftInGroup = rowsLeft.get(row)!
    let column = 0
    for (const cell of row.cells) {
      while (grid[rowIndex]?.[column]) column++
      if (column >= MAX_TABLE_COLUMNS) break
      const unit = unitOfElement(cell)
      const rowSpan = cell.rowSpan === 0 ? rowsLeftInGroup : Math.min(Math.max(1, cell.rowSpan), rowsLeftInGroup)
      const colSpan = Math.min(Math.max(1, cell.colSpan), MAX_TABLE_COLUMNS - column)
      for (let rowOffset = 0; rowOffset < rowSpan; rowOffset++) {
        for (let columnOffset = 0; columnOffset < colSpan; columnOffset++) {
          const spanned = rowOffset > 0 || columnOffset > 0
          ;(grid[rowIndex + rowOffset] ??= [])[column + columnOffset] = spanned ? emptyUnit() : unit
        }
      }
      column += colSpan
    }
  })
  return Array.from({ length: table.rows.length }, (_, rowIndex) =>
    Array.from(grid[rowIndex] ?? [], (cell) => cell ?? emptyUnit()),
  ).filter((row) => row.length > 0)
}

function emptyUnit(): TranslationUnit {
  return { state: "untranslated", original: "", originalHtml: "", translation: null }
}

function codeOf(pre: Element): CodeBlock {
  const languageClass = [pre, ...pre.querySelectorAll("code")]
    .map((element) => /(?:^|\s)(?:language|lang)-(\S+)/.exec(element.className)?.[1])
    .find(Boolean)
  return { type: "code", text: detachedCopy(pre).textContent ?? "", language: languageClass ?? null }
}

const LISTS = "ul, ol"

function listOf(list: Element): ListBlock {
  const items = [...list.children]
    .filter((child) => child.tagName === "LI")
    .map(listItemOf)
    .filter((item) => item.blocks.length > 0)
  return { type: "list", ordered: list.tagName === "OL", items }
}

function listItemOf(item: Element): ListItem {
  if (isTranslationOnlyElement(item)) {
    const nested = [...item.querySelectorAll(LISTS)].filter(
      (list) => list.parentElement?.closest(LISTS) === item.parentElement,
    )
    const unit = unitOfTranslationOnlyElement(item, LISTS)
    const text: ParagraphBlock[] = isEmptyUnit(unit) ? [] : [{ type: "paragraph", unit }]
    return { blocks: [...text, ...nested.map(listOf)] }
  }
  const blocks: ListItem["blocks"] = []
  let run: Node[] = []
  const flush = () => {
    const unit = unitOfNodes(item, run)
    if (!isEmptyUnit(unit)) blocks.push({ type: "paragraph", unit })
    run = []
  }
  const visit = (node: Node) => {
    if (node.nodeType === Node.ELEMENT_NODE) {
      const element = node as Element
      if (element.matches(LISTS)) {
        flush()
        blocks.push(listOf(element))
        return
      }
      if (!element.matches(UNITS) && element.querySelector(LISTS)) {
        element.childNodes.forEach(visit)
        return
      }
    }
    run.push(node)
  }
  item.childNodes.forEach(visit)
  flush()
  return { blocks }
}

const UNITS = `${TRANSLATION_WRAPPER}, ${TRANSLATION_ONLY_MARKER}`

// Every unit inside the element in page order, with the element's untranslated
// text kept as Untranslated units in between.
function unitOfElement(element: Element): TranslationUnit {
  if (isTranslationOnlyElement(element)) return unitOfTranslationOnlyElement(element)
  return unitOfNodes(element, [...element.childNodes])
}

// The same for some of the element's descendant nodes.
function unitOfNodes(element: Element, nodes: Node[]): TranslationUnit {
  const isOwn = (node: Element) =>
    nodes.some((owner) => owner.contains(node)) && !node.parentElement?.closest(UNITS)
  const unitAt = new Map<Node, TranslationUnit>()
  const covered = new Set<Node>()
  for (const node of [...element.querySelectorAll<HTMLElement>(UNITS)].filter(isOwn)) {
    const unitNodes = isWrapper(node) ? [...originalNodes(node), node] : [node]
    unitAt.set(unitNodes[0]!, isWrapper(node) ? unitOfWrapper(node) : unitOfTranslationOnlyElement(node))
    unitNodes.forEach((coveredNode) => covered.add(coveredNode))
  }

  // Units, and runs of adjacent sibling nodes holding untranslated text.
  const parts: (TranslationUnit | Node[])[] = []
  const visit = (node: Node) => {
    const unit = unitAt.get(node)
    if (unit) parts.push(unit)
    if (covered.has(node)) return
    if (node.nodeType === Node.ELEMENT_NODE && isReadFrogUi(node as Element)) return
    if ([...covered].some((coveredNode) => node.contains(coveredNode))) {
      node.childNodes.forEach(visit)
      return
    }
    const last = parts.at(-1)
    if (Array.isArray(last) && last.at(-1) === node.previousSibling) last.push(node)
    else parts.push([node])
  }
  nodes.forEach(visit)
  const units = parts
    .map((part) => (Array.isArray(part) ? untranslatedUnit(part) : part))
    .filter((unit) => !isEmptyUnit(unit))
  if (units.length === 0) return { state: "untranslated", original: "", originalHtml: "", translation: null }
  return combinedUnit(units)
}

function untranslatedUnit(nodes: Node[]): TranslationUnit {
  const container = nodes[0]!.ownerDocument!.createElement("div")
  container.append(...nodes.map((node) => detachedCopy(node)))
  return {
    state: "untranslated",
    original: normalizeText(container.textContent ?? ""),
    originalHtml: container.innerHTML,
    translation: null,
  }
}

// Within a combined Translation, a unit without a Translation reads as its Original.
function combinedUnit(units: TranslationUnit[]): TranslationUnit {
  const joined = (values: (string | null)[]) => {
    const present = values.filter((value): value is string => value !== null && value !== "")
    return present.length > 0 ? present.join(" ") : null
  }
  const translated = units.some((unit) => unit.translation !== null)
  return {
    state: translated ? "translated" : units[0]!.state,
    original: joined(units.map((unit) => unit.original)),
    originalHtml: joined(units.map((unit) => unit.originalHtml)),
    translation: translated ? joined(units.map((unit) => unit.translation ?? unit.original)) : null,
  }
}

// Drops empty blocks and repeats of the block just before, so a passage the
// page repeats further on is kept.
function dropEmptyAndRepeatedBlocks(blocks: Block[]): Block[] {
  let previous: string | null = null
  return blocks
    .map((block) => (block.type === "quote" ? { ...block, blocks: dropEmptyAndRepeatedBlocks(block.blocks) } : block))
    .filter((block) => {
      if (isEmpty(block)) return false
      const key = JSON.stringify(block)
      if (key === previous) return false
      previous = key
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
