import { Readability, isProbablyReaderable } from "@mozilla/readability"
import type { ExportScope } from "./settings"

const SCOPE_MARK = "data-read-frog-export-scope-id"
// Prevents Readability's _headerDuplicatesTitle from removing the article's
// translated <h1> from the surviving content on the detached copy.
const TITLE_SENTINEL = "read-frog-export-scope-title-sentinel"

export type ScopePredicate = (element: Element) => boolean

export function selectScope(page: Document, exportScope: ExportScope): ScopePredicate {
  if (exportScope === "whole-page" || !page.documentElement) return () => true

  const copy = page.cloneNode(true) as Document
  if (!copy.documentElement) return () => true

  const liveById = markDetachedCopy(page.documentElement, copy.documentElement)
  if (!isProbablyReaderable(copy)) return () => true

  neutralizeCopyTitle(copy)
  const article = new Readability<Element>(copy, {
    disableJSONLD: true,
    serializer: (node) => node as Element,
  }).parse()
  if (!article?.content) return () => true

  const surviving = new Set<Element>()
  for (const marked of markedElements(article.content)) {
    const live = liveById.get(marked.getAttribute(SCOPE_MARK)!)
    if (live) surviving.add(live)
  }
  if (surviving.size === 0) return () => true

  return (element: Element) => surviving.has(lightDomHost(element))
}

function markDetachedCopy(liveRoot: Element, copyRoot: Element): Map<string, Element> {
  const liveById = new Map<string, Element>()
  let nextId = 0

  function visit(live: Element, copy: Element): void {
    const id = String(nextId++)
    copy.setAttribute(SCOPE_MARK, id)
    liveById.set(id, live)
    const count = Math.min(live.children.length, copy.children.length)
    for (let i = 0; i < count; i++) {
      visit(live.children[i]!, copy.children[i]!)
    }
  }

  visit(liveRoot, copyRoot)
  return liveById
}

function neutralizeCopyTitle(copy: Document): void {
  copy.title = TITLE_SENTINEL
  for (const meta of copy.head?.querySelectorAll("meta") ?? []) {
    const key = `${meta.getAttribute("name") ?? ""} ${meta.getAttribute("property") ?? ""}`
    if (/title/i.test(key)) meta.remove()
  }
}

function markedElements(root: Element): Element[] {
  const results = [...root.querySelectorAll(`[${SCOPE_MARK}]`)]
  if (root.hasAttribute(SCOPE_MARK)) results.unshift(root)
  return results
}

function lightDomHost(element: Element): Element {
  let current = element
  let root = current.getRootNode()
  while ("host" in root && root.host instanceof Element) {
    current = root.host
    root = current.getRootNode()
  }
  return current
}
