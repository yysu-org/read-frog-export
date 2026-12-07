import {
  ERROR_CONTAINER,
  PARAGRAPH,
  READ_FROG_UI,
  SPINNER,
  TRANSLATION_CONTENT,
  TRANSLATION_ONLY_MARKER,
  TRANSLATION_ONLY_WRAPPER,
  TRANSLATION_WRAPPER,
} from "../read-frog/selectors"

export type UnitState = "translated" | "pending" | "failed" | "untranslated"

export interface TranslationUnit {
  state: UnitState
  original: string | null
  translation: string | null
}

const BLOCK_TAGS = new Set([
  "ADDRESS", "ARTICLE", "ASIDE", "BLOCKQUOTE", "DD", "DETAILS", "DIV", "DL", "DT",
  "FIELDSET", "FIGCAPTION", "FIGURE", "FOOTER", "FORM", "H1", "H2", "H3", "H4", "H5",
  "H6", "HEADER", "HR", "LI", "MAIN", "NAV", "OL", "P", "PRE", "SECTION", "SUMMARY",
  "TABLE", "TBODY", "TD", "TFOOT", "TH", "THEAD", "TR", "UL",
])

const UNIT_ROOT = `${TRANSLATION_WRAPPER}, ${TRANSLATION_ONLY_MARKER}, ${PARAGRAPH}`

export function findTranslationUnits(root: ParentNode): TranslationUnit[] {
  const units: TranslationUnit[] = []
  for (const element of elementsInPageOrder(root)) {
    if (!element.matches(UNIT_ROOT)) continue
    if (element.matches(TRANSLATION_WRAPPER)) units.push(wrapperUnit(element))
    else if (element.matches(TRANSLATION_ONLY_MARKER)) units.push(markedUnit(element))
    else if (isUntranslatedParagraph(element)) units.push(untranslatedUnit(element))
  }
  return units
}

// Open shadow roots are walked; iframes are not, since only their element is
// part of this document. Read Frog's own interface is skipped whole.
function* elementsInPageOrder(root: ParentNode): Generator<HTMLElement> {
  for (const element of root.children) {
    if (element.matches(READ_FROG_UI)) continue
    yield element as HTMLElement
    if (element.shadowRoot) yield* elementsInPageOrder(element.shadowRoot)
    yield* elementsInPageOrder(element)
  }
}

function wrapperUnit(wrapper: HTMLElement): TranslationUnit {
  const content = wrapper.querySelector(TRANSLATION_CONTENT)
  if (content) {
    return { state: "translated", original: wrapperOriginal(wrapper), translation: text(content) }
  }
  const state: UnitState = wrapper.querySelector(SPINNER)
    ? "pending"
    : wrapper.querySelector(ERROR_CONTAINER)
      ? "failed"
      : wrapper.matches(TRANSLATION_ONLY_WRAPPER)
        ? "translated"
        : "untranslated"
  if (state === "translated") return { state, original: null, translation: text(wrapper) }
  return { state, original: wrapperOriginal(wrapper), translation: null }
}

function markedUnit(element: HTMLElement): TranslationUnit {
  return { state: "translated", original: null, translation: ownText(element) }
}

function untranslatedUnit(paragraph: HTMLElement): TranslationUnit {
  return { state: "untranslated", original: ownText(paragraph), translation: null }
}

function isUntranslatedParagraph(paragraph: HTMLElement): boolean {
  if (paragraph.closest(TRANSLATION_WRAPPER)) return false
  return ![...paragraph.querySelectorAll(TRANSLATION_WRAPPER)].some(
    (wrapper) => wrapper.parentElement?.closest(PARAGRAPH) === paragraph,
  )
}

function wrapperOriginal(wrapper: HTMLElement): string {
  return normalizeText(originalNodes(wrapper).map(textWithoutWrappers).join(""))
}

// Read Frog appends the wrapper inside the element it translated, unless the
// translated text is a run of inline nodes inside a container that also holds
// blocks; then the wrapper follows the run as a sibling.
function originalNodes(wrapper: HTMLElement): Node[] {
  const parent = wrapper.parentElement
  if (!parent) return []
  const siblings = [...parent.childNodes].filter((node) => node !== wrapper)
  if (!siblings.some((node) => isBlock(node) || isWrapper(node))) return siblings

  const run: Node[] = []
  for (let node = wrapper.previousSibling; node; node = node.previousSibling) {
    if (isBlock(node) || isWrapper(node)) break
    run.unshift(node)
  }
  return run
}

// The element's text without the text of nested elements that are units of their own.
function ownText(element: HTMLElement): string {
  const copy = element.cloneNode(true) as HTMLElement
  copy.querySelectorAll(`${UNIT_ROOT}, ${READ_FROG_UI}`).forEach((nested) => nested.remove())
  return text(copy)
}

function textWithoutWrappers(node: Node): string {
  const copy = node.cloneNode(true)
  if (copy.nodeType === Node.ELEMENT_NODE) {
    ;(copy as Element)
      .querySelectorAll(`${TRANSLATION_WRAPPER}, ${READ_FROG_UI}`)
      .forEach((element) => element.remove())
  }
  return copy.textContent ?? ""
}

function isWrapper(node: Node): boolean {
  return node.nodeType === Node.ELEMENT_NODE && (node as Element).matches(TRANSLATION_WRAPPER)
}

function isBlock(node: Node): boolean {
  return node.nodeType === Node.ELEMENT_NODE && BLOCK_TAGS.has((node as Element).tagName)
}

function text(node: Node): string {
  return normalizeText(node.textContent ?? "")
}

function normalizeText(text: string): string {
  return text.replace(/\s+/g, " ").trim()
}
