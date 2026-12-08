import { readFileSync } from "node:fs"
import { join } from "node:path"
import { JSDOM } from "jsdom"
import { describe, expect, it } from "vitest"
import { exportPage, nothingToExportFor } from "../src/export/export-page"
import { NothingToExportError, requireSomethingToExport } from "../src/popup/controller"

const SAVED = new Date(2026, 11, 7, 9, 30)

function exportFixture(name: string, url = "https://example.com/fox-and-dog") {
  const html = readFileSync(join(import.meta.dirname, "fixtures", name), "utf8")
  const page = new JSDOM(html, { url }).window.document
  return exportPage(page, { layout: "translation-omitted" }, SAVED)
}

function body(markdown: string): string {
  return markdown.replace(/^---\n[\s\S]*?\n---\n\n/, "")
}

describe("Translation Omitted export", () => {
  it("renders only each Original", () => {
    expect(body(exportFixture("bilingual.html").markdown)).toBe(
      ["The quick brown fox jumps over the lazy dog.", "", "The dog did not move at all.", ""].join("\n"),
    )
  })

  it("titles the note and its file with the Original title and tags it only as from Read Frog", () => {
    const { markdown, fileName } = exportFixture("structured.html", "https://example.com/how-foxes-hunt")

    expect(markdown.startsWith(
      [
        "---",
        'title: "How Foxes Hunt"',
        'source: "https://example.com/how-foxes-hunt"',
        "saved: 2026-12-07",
        "tags: [readfrog]",
        "---",
        "",
      ].join("\n"),
    )).toBe(true)
    expect(fileName).toBe("2026-12-07 How Foxes Hunt")
  })

  it("renders headings, list items and table cells as their Original", () => {
    const { markdown } = exportFixture("structured.html")

    expect(markdown.split("\n").filter((line) => line.startsWith("#"))).toEqual([
      "# Hearing",
      "## Steps",
      "# Comparison",
    ])
    expect(markdown).toContain(
      ["1. Listen for movement.", "2. Jump _high_.", "   - Land nose first.", "   - Pin the prey."].join("\n"),
    )
    expect(markdown).toContain(
      [
        "| Animal | Hearing |",
        "| --- | --- |",
        "| [Red fox](https://en.wikipedia.org/wiki/Red_fox) | Very sharp |",
        "| Dog | 12 |",
      ].join("\n"),
    )
    expect(markdown).not.toMatch(/[狐狸聽覺步驟]/)
  })
})

describe("an Export under Translation Omitted that finds nothing to export", () => {
  const reason = (fixture: string) => nothingToExportFor(exportFixture(fixture), "translation-omitted")

  it("goes ahead on a page whose units have no Translation yet", () => {
    expect(reason("all-pending.html")).toBeNull()
  })

  it("is still stopped when no Translation Unit is found", () => {
    expect(reason("no-translation.html")).toBe("no-translation")
    expect(reason("traces-only.html")).toBe("no-unit-found")
  })

  it("is stopped when Translation-only Mode replaced any Original", () => {
    expect(reason("translation-only.html")).toBe("original-unavailable")
    expect(reason("mixed-modes.html")).toBe("original-unavailable")
  })

  it("does not change what stops an Export under the other Layouts", () => {
    expect(nothingToExportFor(exportFixture("all-pending.html"), "original-quoted")).toBe("no-translation")
    expect(nothingToExportFor(exportFixture("translation-only.html"), "original-omitted")).toBeNull()
  })
})

describe("a PDF while Translation Omitted is the saved Layout", () => {
  it("is still stopped by a page with nothing translated, since a PDF always shows Translations", () => {
    expect(() => requireSomethingToExport(exportFixture("all-pending.html"))).toThrow(
      new NothingToExportError("no-translation"),
    )
  })
})
