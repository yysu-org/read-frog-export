import { TRANSLATION_CONTENT, TRANSLATION_WRAPPER } from "../read-frog/selectors"

export interface TranslationUnit {
  original: string
  // The Original with its links and inline formatting, as page markup.
  originalHtml: string
  translation: string | null
}

const BLOCK_TAGS = new Set([
  "ADDRESS", "ARTICLE", "ASIDE", "BLOCKQUOTE", "DD", "DETAILS", "DIV", "DL", "DT",
  "FIELDSET", "FIGCAPTION", "FIGURE", "FOOTER", "FORM", "H1", "H2", "H3", "H4", "H5",
  "H6", "HEADER", "HR", "LI", "MAIN", "NAV", "OL", "P", "PRE", "SECTION", "SUMMARY",
  "TABLE", "TBODY", "TD", "TFOOT", "TH", "THEAD", "TR", "UL",
])

export function findTranslationUnits(root: ParentNode): TranslationUnit[] {
  return [...root.querySelectorAll<HTMLElement>(TRANSLATION_WRAPPER)].map(unitOfWrapper)
}

export function unitOfWrapper(wrapper: HTMLElement): TranslationUnit {
  const nodes = originalNodes(wrapper).map(detachedCopy)
  return {
    original: normalizeText(nodes.map((node) => node.textContent ?? "").join("")),
    originalHtml: nodes.map(markup).join(""),
    translation: translationText(wrapper),
  }
}

function translationText(wrapper: HTMLElement): string | null {
  const content = wrapper.querySelector(TRANSLATION_CONTENT)
  return content ? normalizeText(content.textContent ?? "") : null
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

// A copy without translation wrappers whose links and image addresses are
// absolute. The page itself is never written to (ADR 0001).
export function detachedCopy(node: Node): Node {
  const copy = node.cloneNode(true)
  if (copy.nodeType !== Node.ELEMENT_NODE) return copy
  const element = copy as Element
  element.querySelectorAll(TRANSLATION_WRAPPER).forEach((wrapper) => wrapper.remove())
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

export function isWrapper(node: Node): boolean {
  return node.nodeType === Node.ELEMENT_NODE && (node as Element).matches(TRANSLATION_WRAPPER)
}

function isBlock(node: Node): boolean {
  return node.nodeType === Node.ELEMENT_NODE && BLOCK_TAGS.has((node as Element).tagName)
}

export function normalizeText(text: string): string {
  return text.replace(/\s+/g, " ").trim()
}
