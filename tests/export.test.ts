import { readFileSync } from "node:fs"
import { join } from "node:path"
import { JSDOM } from "jsdom"
import { describe, expect, it } from "vitest"
import { exportPage } from "../src/export/export-page"

const SAVED = new Date(2026, 11, 7, 9, 30)

function loadFixture(name: string, url = "https://example.com/fox-and-dog"): Document {
  const html = readFileSync(join(import.meta.dirname, "fixtures", name), "utf8")
  return new JSDOM(html, { url }).window.document
}

function body(markdown: string): string {
  return markdown.replace(/^---\n[\s\S]*?\n---\n\n/, "")
}

describe("Bilingual Mode export", () => {
  it("renders each Original as a quote followed by its Translation", () => {
    const result = exportPage(loadFixture("bilingual.html"), { layout: "original-quoted" }, SAVED)

    expect(body(result.markdown)).toBe(
      [
        "> The quick brown fox jumps over the lazy dog.",
        "",
        "敏捷的棕色狐狸跳過了懶狗。",
        "",
        "> The dog did not move at all.",
        "",
        "那隻狗一動也不動。",
        "",
      ].join("\n"),
    )
  })

  it("starts with frontmatter holding the translated title, source, saved date and tags", () => {
    const result = exportPage(loadFixture("bilingual.html"), { layout: "original-quoted" }, SAVED)

    expect(result.markdown.startsWith(
      [
        "---",
        'title: "狐狸與狗"',
        'source: "https://example.com/fox-and-dog"',
        "saved: 2026-12-07",
        "tags: [readfrog, translation]",
        "---",
        "",
        "> The quick",
      ].join("\n"),
    )).toBe(true)
  })

  it("names the file after the saved date and translated title", () => {
    const result = exportPage(loadFixture("bilingual.html"), { layout: "original-quoted" }, SAVED)

    expect(result.fileName).toBe("2026-12-07 狐狸與狗")
  })
})

describe("read-only extraction", () => {
  it("leaves the page unchanged", () => {
    const page = loadFixture("bilingual-inline-runs.html")
    const before = page.documentElement.outerHTML

    exportPage(page, { layout: "original-quoted" }, SAVED)

    expect(page.documentElement.outerHTML).toBe(before)
  })
})

describe("unit counts", () => {
  it("reports how many Translation Units are Translated", () => {
    const result = exportPage(loadFixture("bilingual.html"), { layout: "original-quoted" }, SAVED)

    expect(result.counts).toEqual({ translated: 2, total: 2 })
  })
})

describe("Bilingual Mode inline runs", () => {
  it("pairs a wrapper placed after a run of inline nodes with that run", () => {
    const result = exportPage(
      loadFixture("bilingual-inline-runs.html"),
      { layout: "original-quoted" },
      SAVED,
    )

    expect(body(result.markdown)).toBe(
      [
        "> Intro text with emphasis.",
        "",
        "帶有強調的開頭文字。",
        "",
        "> A paragraph in between.",
        "",
        "中間的一段。",
        "",
        "> Tail text after it.",
        "",
        "之後的結尾文字。",
        "",
      ].join("\n"),
    )
  })
})

describe("file name", () => {
  function fileNameFor(title: string): string {
    const page = loadFixture("bilingual.html")
    page.title = title
    return exportPage(page, { layout: "original-quoted" }, SAVED).fileName
  }

  it("removes characters Obsidian does not allow", () => {
    expect(fileNameFor('C++: 一份 "指南" / 第 #1 部分 [草稿]? a\\b <c> d|e ^f')).toBe(
      "2026-12-07 C++ 一份 指南 第 1 部分 草稿 ab c de f",
    )
  })

  it("removes control and format characters, which Chrome rejects in a download name", () => {
    expect(fileNameFor("می\u200Cخواهم\u200Eبروم")).toBe("2026-12-07 میخواهمبروم")
  })

  it("is capped at 120 characters", () => {
    const name = fileNameFor("狐".repeat(200))

    expect(Array.from(name)).toHaveLength(120)
    expect(name.startsWith("2026-12-07 狐狐")).toBe(true)
  })
})
