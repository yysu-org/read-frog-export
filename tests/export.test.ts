import { readFileSync } from "node:fs"
import { join } from "node:path"
import { JSDOM } from "jsdom"
import { describe, expect, it } from "vitest"
import { exportPage } from "../src/export/export-page"

const SAVED = new Date(2026, 11, 7, 9, 30)

function loadFixture(name: string, url = "https://example.com/fox-and-dog"): Document {
  const html = readFileSync(join(import.meta.dirname, "fixtures", name), "utf8")
  const page = new JSDOM(html, { url }).window.document
  attachDeclarativeShadowRoots(page)
  return page
}

// jsdom does not parse declarative shadow DOM, which the fixtures use so that
// Chrome renders them as real shadow roots in the end-to-end test.
function attachDeclarativeShadowRoots(root: ParentNode): void {
  for (const template of root.querySelectorAll<HTMLTemplateElement>("template[shadowrootmode]")) {
    const shadowRoot = template.parentElement!.attachShadow({
      mode: template.getAttribute("shadowrootmode") as ShadowRootMode,
    })
    shadowRoot.append(template.content)
    template.remove()
    attachDeclarativeShadowRoots(shadowRoot)
  }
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

  it("is capped at 120 characters", () => {
    const name = fileNameFor("狐".repeat(200))

    expect(Array.from(name)).toHaveLength(120)
    expect(name.startsWith("2026-12-07 狐狐")).toBe(true)
  })
})

describe("Translation-only Mode export", () => {
  it("exports the Translations of the in-place form on their own", () => {
    const result = exportPage(loadFixture("translation-only.html"), { layout: "original-quoted" }, SAVED)

    expect(body(result.markdown)).toBe(
      ["敏捷的棕色狐狸跳過了懶狗。", "", "那隻狗 一動也不動。", ""].join("\n"),
    )
  })

  it("exports the fallback form, a wrapper holding translated markup, as Translated with no Original", () => {
    const result = exportPage(
      loadFixture("translation-only-fallback.html"),
      { layout: "original-quoted" },
      SAVED,
    )

    expect(body(result.markdown)).toBe("敏捷的棕色狐狸跳過了懶狗。\n")
    expect(result.counts).toEqual({ translated: 1, total: 1 })
  })
})

describe("a page that switched Translation Mode partway through", () => {
  it("exports Bilingual Mode and Translation-only Mode units in page order", () => {
    const result = exportPage(loadFixture("mixed-modes.html"), { layout: "original-quoted" }, SAVED)

    expect(body(result.markdown)).toBe(
      [
        "> The quick brown fox jumps over the lazy dog.",
        "",
        "敏捷的棕色狐狸跳過了懶狗。",
        "",
        "那隻狗一動也不動。",
        "",
        "狐狸跑走了。",
        "",
      ].join("\n"),
    )
    expect(result.counts).toEqual({ translated: 3, total: 3 })
  })
})

describe("unit states", () => {
  it("exports Pending, Failed and Untranslated units as their Original", () => {
    const result = exportPage(loadFixture("unit-states.html"), { layout: "original-quoted" }, SAVED)

    expect(body(result.markdown)).toBe(
      [
        "> The quick brown fox jumps over the lazy dog.",
        "",
        "敏捷的棕色狐狸跳過了懶狗。",
        "",
        "A paragraph still being translated.",
        "",
        "A paragraph whose translation failed.",
        "",
        "A paragraph Read Frog left alone.",
        "",
        "A Translation-only paragraph still being translated.",
        "",
        "A Translation-only paragraph whose translation failed.",
        "",
      ].join("\n"),
    )
  })

  it("counts only the Translated units as translated", () => {
    const result = exportPage(loadFixture("unit-states.html"), { layout: "original-quoted" }, SAVED)

    expect(result.counts).toEqual({ translated: 1, total: 6 })
  })
})

describe("shadow roots and iframes", () => {
  it("includes units inside open shadow roots and leaves iframes out", () => {
    const result = exportPage(loadFixture("shadow-root.html"), { layout: "original-quoted" }, SAVED)

    expect(body(result.markdown)).toBe(
      [
        "> Text in the page.",
        "",
        "頁面裡的文字。",
        "",
        "> Text inside a shadow root.",
        "",
        "影子根裡的文字。",
        "",
        "> Closing text.",
        "",
        "結尾的文字。",
        "",
      ].join("\n"),
    )
  })
})

describe("Read Frog's own interface", () => {
  it("never appears in the export: UI hosts, spinners and error widgets are left out", () => {
    const result = exportPage(loadFixture("read-frog-ui.html"), { layout: "original-quoted" }, SAVED)

    expect(body(result.markdown)).toBe(
      [
        "> The quick brown fox jumps over the lazy dog.",
        "",
        "敏捷的棕色狐狸跳過了懶狗。",
        "",
        "The dog did not move.",
        "",
        "狐狸跑走了。",
        "",
      ].join("\n"),
    )
    expect(result.counts).toEqual({ translated: 2, total: 3 })
  })
})

describe("Original availability", () => {
  function originalUnavailable(fixture: string): boolean {
    return exportPage(loadFixture(fixture), { layout: "original-quoted" }, SAVED).originalUnavailable
  }

  it("is reported unavailable on a Translation-only page", () => {
    expect(originalUnavailable("translation-only.html")).toBe(true)
    expect(originalUnavailable("translation-only-fallback.html")).toBe(true)
    expect(originalUnavailable("mixed-modes.html")).toBe(true)
  })

  it("is reported available on a Bilingual Mode page", () => {
    expect(originalUnavailable("bilingual.html")).toBe(false)
    expect(originalUnavailable("unit-states.html")).toBe(false)
  })
})
