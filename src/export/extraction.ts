import {
  ERROR_CONTAINER,
  PARAGRAPH,
  READ_FROG_UI,
  SPINNER,
  TRACES,
  TRANSLATION_CONTENT,
  TRANSLATION_ONLY_MARKER,
  TRANSLATION_ONLY_WRAPPER,
  TRANSLATION_WRAPPER,
} from "../read-frog/selectors"
import type { ScopePredicate } from "./scope"

export type UnitState = "translated" | "pending" | "failed" | "untranslated"

export interface TranslationUnit {
  state: UnitState
  // Null when Read Frog's Translation-only Mode replaced the Original on the page.
  original: string | null
  // The Original with its links and inline formatting, as page markup.
  originalHtml: string | null
  translation: string | null
}

const BLOCK_TAGS = new Set([
  "ADDRESS", "ARTICLE", "ASIDE", "BLOCKQUOTE", "DD", "DETAILS", "DIV", "DL", "DT",
  "FIELDSET", "FIGCAPTION", "FIGURE", "FOOTER", "FORM", "H1", "H2", "H3", "H4", "H5",
  "H6", "HEADER", "HR", "LI", "MAIN", "NAV", "OL", "P", "PRE", "SECTION", "SUMMARY",
  "TABLE", "TBODY", "TD", "TFOOT", "TH", "THEAD", "TR", "UL",
])

// Elements that hold a unit of their own.
export const UNIT_ROOT = `${TRANSLATION_WRAPPER}, ${TRANSLATION_ONLY_MARKER}, ${PARAGRAPH}`

export function findTranslationUnits(
  root: ParentNode,
  inScope: ScopePredicate = () => true,
): TranslationUnit[] {
  const units: TranslationUnit[] = []
  for (const element of elementsInPageOrder(root)) {
    if (!inScope(element)) continue
    if (isWrapper(element)) units.push(unitOfWrapper(element))
    else if (isTranslationOnlyElement(element)) units.push(unitOfTranslationOnlyElement(element))
    else if (isUntranslatedParagraph(element)) units.push(unitOfUntranslatedParagraph(element))
  }
  return units
}

export function hasReadFrogTraces(root: ParentNode): boolean {
  for (const element of elementsInPageOrder(root)) {
    if (element.matches(TRACES)) return true
  }
  return false
}

// Open shadow roots are walked; iframes are not, since only their element is
// part of this document. Read Frog's own interface is skipped whole.
function* elementsInPageOrder(root: ParentNode): Generator<HTMLElement> {
  for (const element of root.children) {
    if (isReadFrogUi(element)) continue
    yield element as HTMLElement
    if (element.shadowRoot) yield* elementsInPageOrder(element.shadowRoot)
    yield* elementsInPageOrder(element)
  }
}

export function unitOfWrapper(wrapper: HTMLElement): TranslationUnit {
  const content = wrapper.querySelector(TRANSLATION_CONTENT)
  const state: UnitState = content
    ? "translated"
    : wrapper.querySelector(SPINNER)
      ? "pending"
      : wrapper.querySelector(ERROR_CONTAINER)
        ? "failed"
        : wrapper.matches(TRANSLATION_ONLY_WRAPPER)
          ? "translated"
          : "untranslated"
  // Translation-only fallback form: the wrapper holds the translated markup and
  // the originals are gone.
  if (state === "translated" && !content) {
    return { state, original: null, originalHtml: null, translation: text(detachedCopy(wrapper, false)) }
  }
  const nodes = originalNodes(wrapper).map((node) => detachedCopy(node))
  return {
    state,
    original: normalizeText(nodes.map((node) => node.textContent ?? "").join("")),
    originalHtml: nodes.map(markup).join(""),
    translation: content ? text(content) : null,
  }
}

// Translation-only in-place form: Read Frog swapped the translation into the
// element's own text nodes.
export function isTranslationOnlyElement(element: Element): boolean {
  return element.matches(TRANSLATION_ONLY_MARKER)
}

export function unitOfTranslationOnlyElement(element: Element, excluded?: string): TranslationUnit {
  return { state: "translated", original: null, originalHtml: null, translation: text(ownContent(element, excluded)) }
}

// A paragraph Read Frog chose to translate that has neither a wrapper nor the
// Translation-only marker.
export function isUntranslatedParagraph(element: Element): boolean {
  if (!element.matches(PARAGRAPH) || element.matches(TRANSLATION_ONLY_MARKER)) return false
  if (element.closest(TRANSLATION_WRAPPER)) return false
  return ![...element.querySelectorAll(TRANSLATION_WRAPPER)].some(
    (wrapper) => wrapper.parentElement?.closest(PARAGRAPH) === element,
  )
}

export function unitOfUntranslatedParagraph(element: Element, excluded?: string): TranslationUnit {
  const content = ownContent(element, excluded)
  return { state: "untranslated", original: text(content), originalHtml: content.innerHTML, translation: null }
}

// A copy of the element without nested units, Read Frog's interface, and
// descendants matching `excluded`.
function ownContent(element: Element, excluded?: string): Element {
  const copy = detachedCopy(element, false) as Element
  const removed = [UNIT_ROOT, excluded].filter(Boolean).join(", ")
  copy.querySelectorAll(removed).forEach((nested) => nested.remove())
  return copy
}

// Read Frog appends the wrapper inside the element it translated, unless the
// translated text is a run of inline nodes inside a container that also holds
// blocks; then the wrapper follows the run as a sibling.
export function originalNodes(wrapper: HTMLElement): Node[] {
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

// A copy without Read Frog's interface, and without nested wrappers unless
// `wrappers` is false, whose links and image addresses are absolute. The page
// itself is never written to (ADR 0001).
export function detachedCopy(node: Node, wrappers = true): Node {
  const copy = node.cloneNode(true)
  if (copy.nodeType !== Node.ELEMENT_NODE) return copy
  const element = copy as Element
  const removed = wrappers ? `${TRANSLATION_WRAPPER}, ${READ_FROG_UI}` : READ_FROG_UI
  element.querySelectorAll(removed).forEach((nested) => nested.remove())
  for (const linked of [element, ...element.querySelectorAll("[href], [src]")]) {
    for (const attribute of ["href", "src"]) {
      const value = linked.getAttribute(attribute)
      if (value !== null) linked.setAttribute(attribute, absoluteUrl(value, node.baseURI))
    }
  }
  return copy
}

function absoluteUrl(value: string, base: string): string {
  try {
    return new URL(value, base).href
  } catch {
    return value
  }
}

function markup(node: Node): string {
  if (node.nodeType === Node.ELEMENT_NODE) return (node as Element).outerHTML
  if (node.nodeType !== Node.TEXT_NODE) return ""
  const container = node.ownerDocument!.createElement("div")
  container.append(node)
  return container.innerHTML
}

export function isWrapper(node: Node): node is HTMLElement {
  return node.nodeType === Node.ELEMENT_NODE && (node as Element).matches(TRANSLATION_WRAPPER)
}

export function isReadFrogUi(element: Element): boolean {
  return element.matches(READ_FROG_UI)
}

export function isBlock(node: Node): boolean {
  return node.nodeType === Node.ELEMENT_NODE && BLOCK_TAGS.has((node as Element).tagName)
}

function text(node: Node): string {
  return normalizeText(node.textContent ?? "")
}

export function normalizeText(text: string): string {
  return text.replace(/\s+/g, " ").trim()
}
