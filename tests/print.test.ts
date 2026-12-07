import { readFileSync } from "node:fs"
import { join } from "node:path"
import { JSDOM } from "jsdom"
import { describe, expect, it } from "vitest"
import { exportPage } from "../src/export/export-page"
import { renderPrintPage, type PrintableDocument } from "../src/export/print"

const SAVED = new Date(2026, 11, 7, 9, 30)

function loadFixture(name: string, url = "https://example.com/fox-and-dog"): Document {
  const html = readFileSync(join(import.meta.dirname, "fixtures", name), "utf8")
  return new JSDOM(html, { url }).window.document
}

// The Document reaches the print page through extension storage, so only what
// survives JSON is available there.
function printPageFor(name: string, url?: string): Document {
  const { document } = exportPage(loadFixture(name, url), { layout: "original-quoted" }, SAVED)
  const printPage = new JSDOM("<!doctype html><html><head></head><body></body></html>").window.document
  renderPrintPage(printPage, JSON.parse(JSON.stringify(document)))
  return printPage
}

function texts(elements: Iterable<Element>): string[] {
  return [...elements].map((element) => element.textContent!.replace(/\s+/g, " ").trim())
}

describe("print page from a Bilingual Mode page", () => {
  it("shows each Original above its Translation", () => {
    const page = printPageFor("bilingual.html")

    const paragraphs = [...page.querySelectorAll("main p")]
    expect(paragraphs.map((paragraph) => texts(paragraph.children))).toEqual([
      ["The quick brown fox jumps over the lazy dog.", "敏捷的棕色狐狸跳過了懶狗。"],
      ["The dog did not move at all.", "那隻狗一動也不動。"],
    ])
  })
})

describe("print page header", () => {
  it("shows the original title above the translated title, then the source address", () => {
    const page = printPageFor("structured.html", "https://example.com/how-foxes-hunt")

    const header = page.querySelector("header")!
    expect(texts(header.querySelector("h1")!.children)).toEqual(["How Foxes Hunt", "狐狸如何狩獵"])
    expect(header.querySelector("a")!.getAttribute("href")).toBe("https://example.com/how-foxes-hunt")
    expect(page.title).toBe("狐狸如何狩獵")
  })
})

describe("print page from a structured page", () => {
  const page = () => printPageFor("structured.html", "https://example.com/how-foxes-hunt")

  it("keeps the Original's links and inline emphasis", () => {
    const original = page().querySelector("main p")!.firstElementChild!

    expect(original.innerHTML).toBe(
      'Foxes hunt with <a href="https://example.com/ears">their ears</a> and <em>great</em> <strong>patience</strong>.',
    )
  })

  it("renders headings one level below the title, each Original above its Translation", () => {
    const headings = [...page().querySelectorAll("main h2, main h3")]

    expect(headings.map((heading) => [heading.tagName, ...texts(heading.children)])).toEqual([
      ["H2", "Hearing", "聽覺"],
      ["H3", "Steps", "步驟"],
      ["H2", "Comparison", "比較"],
    ])
  })

  it("renders ordered, unordered and nested lists", () => {
    const list = page().querySelector("main > ol")!

    expect(texts(list.querySelectorAll(":scope > li > .translation"))).toEqual(["聆聽動靜。", "高高躍起。"])
    expect(texts(list.querySelectorAll(":scope > li > ul > li > .translation"))).toEqual([
      "鼻子先著地。",
      "按住獵物。",
    ])
    expect(texts(list.querySelectorAll(":scope > li > .original"))).toEqual(["Listen for movement.", "Jump high."])
  })

  it("renders a block quote", () => {
    const quote = page().querySelector("main > blockquote")!

    expect(texts(quote.querySelector("p")!.children)).toEqual(["The fox knows many things.", "狐狸知道很多事。"])
  })

  it("renders a code block exactly as it appears on the page", () => {
    const code = page().querySelector("main > pre > code")!

    expect(code.textContent).toBe('const fox = { ears: 2 }\n\nif (fox.ears > 1) {\n  listen("<snow>") // ```\n}\n')
  })

  it("renders an image by its original address", () => {
    const image = page().querySelector<HTMLImageElement>("main img")!

    expect(image.getAttribute("src")).toBe("https://example.com/images/fox.jpg")
    expect(image.alt).toBe("A fox in snow")
  })

  it("renders a table with a header row, each cell's Original above its Translation", () => {
    const table = page().querySelector("main > table")!

    expect([...table.querySelectorAll("tr")].map((row) => [...row.cells].map((cell) => texts(cell.children)))).toEqual([
      [["Animal", "動物"], ["Hearing", "聽覺"]],
      [["Red fox", "赤狐"], ["Very sharp", "非常敏銳"]],
      [["Dog", "狗"], []],
    ])
    expect(texts(table.querySelectorAll("thead th"))).toEqual(["Animal動物", "Hearing聽覺"])
    expect(table.querySelector("tbody tr:last-child td:last-child")!.textContent).toBe("12")
  })
})

function printPageOf(blocks: PrintableDocument["blocks"]): Document {
  const printPage = new JSDOM("<!doctype html><html><head></head><body></body></html>").window.document
  renderPrintPage(printPage, { title: "標題", originalTitle: null, source: "https://example.com/", blocks })
  return printPage
}

describe("export summary on the print page", () => {
  it("shows the summary above the header, on screen only", () => {
    const { document } = exportPage(loadFixture("bilingual.html"), { layout: "original-quoted" }, SAVED)
    const page = new JSDOM("<!doctype html><html><head></head><body></body></html>").window.document
    renderPrintPage(page, JSON.parse(JSON.stringify(document)), "2 of 2 units translated.")

    const summary = page.body.firstElementChild!
    expect(summary.className).toBe("export-summary")
    expect(summary.getAttribute("role")).toBe("status")
    expect(summary.textContent).toBe("2 of 2 units translated.")
    expect(summary.nextElementSibling!.tagName).toBe("HEADER")
  })

  it("shows no summary when none is given", () => {
    expect(printPageFor("bilingual.html").querySelector(".export-summary")).toBeNull()
  })
})

describe("print page from a Translation-only Mode page", () => {
  it("shows each Translation alone, with nothing in place of the missing Original", () => {
    const page = printPageOf([
      { type: "heading", level: 1, unit: { state: "translated", original: null, originalHtml: null, translation: "聽覺" } },
      { type: "paragraph", unit: { state: "translated", original: null, originalHtml: null, translation: "狐狸能聽見雪下的老鼠。" } },
    ])

    expect([...page.querySelectorAll("main > *")].map((element) => element.innerHTML)).toEqual([
      '<span class="translation">聽覺</span>',
      '<span class="translation">狐狸能聽見雪下的老鼠。</span>',
    ])
  })
})

describe("page markup in an Original", () => {
  it("keeps no scripts, event handlers or script addresses", () => {
    const page = printPageOf([
      {
        type: "paragraph",
        unit: {
          state: "translated",
          original: "Click here now",
          originalHtml:
            '<a href="javascript:alert(1)" onclick="alert(2)">Click</a> <img src="x" onerror="alert(3)"><script>alert(4)</script><b style="color:red">here</b> <span><u>now</u></span>',
          translation: "現在點這裡",
        },
      },
    ])

    expect(page.querySelector("main .original")!.innerHTML).toBe("<a>Click</a> <b>here</b> <u>now</u>")
  })
})
