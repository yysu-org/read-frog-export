import type { Block, ExportDocument, ListBlock, TableBlock } from "./document"
import type { TranslationUnit } from "./extraction"

export const PRINT_DOCUMENT_KEY = "printDocument"
export const PRINT_SUMMARY_KEY = "printSummary"

// What the print page receives: the Document as it survives extension storage.
export type PrintableDocument = Pick<ExportDocument, "title" | "originalTitle" | "source" | "blocks">

// The summary is the popup's export status; the popup closes when this page opens.
export function renderPrintPage(page: Document, document: PrintableDocument, summary?: string): void {
  page.title = document.title
  const main = page.createElement("main")
  main.append(...document.blocks.map((block) => renderBlock(page, block)))
  page.body.replaceChildren(header(page, document), main)
  if (summary) {
    const status = page.createElement("p")
    status.className = "export-summary"
    status.setAttribute("role", "status")
    status.textContent = summary
    page.body.prepend(status)
  }
}

function header(page: Document, document: PrintableDocument): HTMLElement {
  const title = page.createElement("h1")
  if (document.originalTitle) title.append(span(page, "original", document.originalTitle))
  title.append(span(page, "translation", document.title))
  const source = page.createElement("a")
  source.className = "source"
  source.textContent = document.source
  if (isSafeUrl(document.source)) source.href = document.source
  const element = page.createElement("header")
  element.append(title, source)
  return element
}

function renderBlock(page: Document, block: Block): Node {
  if (block.type === "heading") return unitIn(page, `h${Math.min(6, block.level + 1)}`, block.unit)
  if (block.type === "paragraph") return unitIn(page, "p", block.unit)
  if (block.type === "list") return renderList(page, block)
  if (block.type === "quote") {
    const quote = page.createElement("blockquote")
    quote.append(...block.blocks.map((inner) => renderBlock(page, inner)))
    return quote
  }
  if (block.type === "code") {
    const pre = page.createElement("pre")
    const code = page.createElement("code")
    code.textContent = block.text
    pre.append(code)
    return pre
  }
  if (block.type === "image") {
    const figure = page.createElement("figure")
    const image = page.createElement("img")
    if (isSafeUrl(block.src) || block.src.startsWith("data:image/")) image.src = block.src
    image.alt = block.alt
    if (block.link && isSafeUrl(block.link)) {
      const link = page.createElement("a")
      link.href = block.link
      link.append(image)
      figure.append(link)
    } else {
      figure.append(image)
    }
    return figure
  }
  return renderTable(page, block)
}

function renderList(page: Document, list: ListBlock): HTMLElement {
  const element = page.createElement(list.ordered ? "ol" : "ul")
  for (const item of list.items) {
    const li = page.createElement("li")
    for (const block of item.blocks) {
      if (block.type === "list") li.append(renderList(page, block))
      else li.append(...unitIn(page, "li", block.unit).childNodes)
    }
    element.append(li)
  }
  return element
}

function renderTable(page: Document, table: TableBlock): HTMLElement {
  const element = page.createElement("table")
  const [header, ...body] = table.rows
  const section = (tag: string, rows: TranslationUnit[][], cellTag: string) => {
    const group = page.createElement(tag)
    for (const row of rows) {
      const tr = page.createElement("tr")
      tr.append(...row.map((unit) => unitIn(page, cellTag, unit)))
      group.append(tr)
    }
    return group
  }
  if (header) element.append(section("thead", [header], "th"))
  if (body.length > 0) element.append(section("tbody", body, "td"))
  return element
}

// The Original sits above its Translation. A unit without a Translation shows
// its Original as ordinary text; one without an Original (Translation-only
// Mode) shows its Translation alone.
function unitIn(page: Document, tag: string, unit: TranslationUnit): HTMLElement {
  const element = page.createElement(tag)
  if (unit.translation === null) {
    if (unit.originalHtml !== null) element.append(originalContent(page, unit.originalHtml))
    return element
  }
  if (unit.originalHtml !== null && unit.original !== "") {
    const original = page.createElement("span")
    original.className = "original"
    original.append(originalContent(page, unit.originalHtml))
    element.append(original)
  }
  element.append(span(page, "translation", unit.translation))
  return element
}

function span(page: Document, className: string, text: string): HTMLElement {
  const element = page.createElement("span")
  element.className = className
  element.textContent = text
  return element
}

const INLINE_TAGS = new Set([
  "A", "ABBR", "B", "BDI", "BDO", "BR", "CITE", "CODE", "DEL", "DFN", "EM", "I", "INS", "KBD",
  "MARK", "Q", "RP", "RT", "RUBY", "S", "SAMP", "SMALL", "STRONG", "SUB", "SUP", "U", "VAR", "WBR",
])
const DROPPED_TAGS = new Set([
  "AUDIO", "BUTTON", "CANVAS", "EMBED", "IFRAME", "IMG", "INPUT", "MATH", "NOSCRIPT", "OBJECT",
  "PICTURE", "SCRIPT", "SELECT", "STYLE", "SVG", "TEMPLATE", "TEXTAREA", "VIDEO",
])

// The Original is page markup, so only inline formatting and links are carried
// over; every other element is reduced to its text and no attribute but a
// link's address survives.
function originalContent(page: Document, html: string): DocumentFragment {
  const template = page.createElement("template")
  template.innerHTML = html
  const fragment = page.createDocumentFragment()
  fragment.append(...[...template.content.childNodes].flatMap((node) => sanitized(page, node)))
  return fragment
}

function sanitized(page: Document, node: Node): Node[] {
  if (node.nodeType === Node.TEXT_NODE) return [page.createTextNode(node.textContent ?? "")]
  if (node.nodeType !== Node.ELEMENT_NODE) return []
  const source = node as Element
  const tag = source.tagName.toUpperCase()
  if (DROPPED_TAGS.has(tag)) return []
  const children = [...source.childNodes].flatMap((child) => sanitized(page, child))
  if (!INLINE_TAGS.has(tag)) return children
  const element = page.createElement(tag.toLowerCase())
  const href = source.getAttribute("href")
  if (tag === "A" && href !== null && isSafeUrl(href)) element.setAttribute("href", href)
  element.append(...children)
  return [element]
}

function isSafeUrl(url: string): boolean {
  return /^(https?|mailto):/i.test(url.trim())
}
