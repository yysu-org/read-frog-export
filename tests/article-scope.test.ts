import { readFileSync } from "node:fs"
import { join } from "node:path"
import { JSDOM } from "jsdom"
import { describe, expect, it } from "vitest"
import { exportPage } from "../src/export/export-page"

const SAVED = new Date(2026, 11, 7, 9, 30)

function loadFixture(name: string, url = "https://example.com/foxes-in-winter"): Document {
  const html = readFileSync(join(import.meta.dirname, "fixtures", name), "utf8")
  return new JSDOM(html, { url }).window.document
}

describe("Export Scope", () => {
  it("leaves out navigation, sidebars and comments under Article Scope by default", () => {
    const result = exportPage(
      loadFixture("article-with-chrome.html"),
      { layout: "original-quoted" },
      SAVED,
    )

    expect(result.fileName).toBe("2026-12-07 狐狸如何度過冬天")
    expect(result.markdown).toContain('title: "狐狸如何度過冬天"')
    expect(result.markdown).toContain('original_title: "How Foxes Survive Winter"')
    expect(result.markdown).toContain("赤狐會長出濃密的冬毛")
    expect(result.markdown).toContain("當厚雪覆蓋大地時")
    expect(result.markdown).toContain("牠們在秋天也會把多餘的食物藏在留有氣味的淺洞裡")
    expect(result.markdown).not.toContain("首頁")
    expect(result.markdown).not.toContain("文章彙整")
    expect(result.markdown).not.toContain("相關文章")
    expect(result.markdown).not.toContain("訂閱我們的每週野生動物電子報")
    expect(result.markdown).not.toContain("留言")
    expect(result.markdown).not.toContain("很棒的文章")
    expect(result.counts).toEqual({ translated: 4, total: 4 })
  })

  it("exports the whole page under Whole-page Scope", () => {
    const result = exportPage(
      loadFixture("article-with-chrome.html"),
      { layout: "original-quoted", exportScope: "whole-page" },
      SAVED,
    )

    expect(result.markdown).toContain("首頁")
    expect(result.markdown).toContain("文章彙整")
    expect(result.markdown).toContain("赤狐會長出濃密的冬毛")
    expect(result.markdown).toContain("相關文章")
    expect(result.markdown).toContain("訂閱我們的每週野生動物電子報")
    expect(result.markdown).toContain("留言")
    expect(result.markdown).toContain("很棒的文章")
    expect(result.counts).toEqual({ translated: 10, total: 10 })
  })

  it("keeps a translated passage in a single-cell table, which Readability unwraps", () => {
    const html = `<!doctype html>
<html lang="en">
  <head><title>Foxes in Winter</title></head>
  <body>
    <div>
        <p>Red foxes grow a dense winter coat and hunt small rodents beneath the snow, listening carefully for the faint rustle of movement before pouncing with remarkable precision. Red foxes grow a dense winter coat and hunt small rodents beneath the snow, listening carefully for the faint rustle of movement before pouncing with remarkable precision. Part 1.<span class="notranslate read-frog-translated-content-wrapper" data-read-frog-translation-mode="bilingual"><br><span class="notranslate read-frog-translated-block-content">翻譯段落1。</span></span></p>
        <p>Red foxes grow a dense winter coat and hunt small rodents beneath the snow, listening carefully for the faint rustle of movement before pouncing with remarkable precision. Red foxes grow a dense winter coat and hunt small rodents beneath the snow, listening carefully for the faint rustle of movement before pouncing with remarkable precision. Part 2.<span class="notranslate read-frog-translated-content-wrapper" data-read-frog-translation-mode="bilingual"><br><span class="notranslate read-frog-translated-block-content">翻譯段落2。</span></span></p>
        <p>Red foxes grow a dense winter coat and hunt small rodents beneath the snow, listening carefully for the faint rustle of movement before pouncing with remarkable precision. Red foxes grow a dense winter coat and hunt small rodents beneath the snow, listening carefully for the faint rustle of movement before pouncing with remarkable precision. Part 3.<span class="notranslate read-frog-translated-content-wrapper" data-read-frog-translation-mode="bilingual"><br><span class="notranslate read-frog-translated-block-content">翻譯段落3。</span></span></p>
        <table><tr><td>
        <p>Red foxes grow a dense winter coat and hunt small rodents beneath the snow, listening carefully for the faint rustle of movement before pouncing with remarkable precision. Red foxes grow a dense winter coat and hunt small rodents beneath the snow, listening carefully for the faint rustle of movement before pouncing with remarkable precision. Part 4.<span class="notranslate read-frog-translated-content-wrapper" data-read-frog-translation-mode="bilingual"><br><span class="notranslate read-frog-translated-block-content">翻譯段落4。</span></span></p>
        </td></tr></table>
    </div>
  </body>
</html>`
    const page = new JSDOM(html, { url: "https://example.com/foxes-in-winter" }).window.document

    const result = exportPage(page, { layout: "original-quoted", exportScope: "article" }, SAVED)

    for (let i = 1; i <= 4; i++) expect(result.markdown).toContain(`翻譯段落${i}。`)
  })

  it("falls back to Whole-page Scope when Readability finds no article", () => {
    const html = `<!doctype html>
<html lang="en">
  <head><title>Short Links</title></head>
  <body>
    <nav>
      <a href="/a">Alpha<span class="notranslate read-frog-translated-content-wrapper" data-read-frog-translation-mode="bilingual"><span class="notranslate read-frog-translated-inline-content">阿爾法</span></span></a>
    </nav>
    <div class="cards">
      <div class="card">
        <p>Short note.<span class="notranslate read-frog-translated-content-wrapper" data-read-frog-translation-mode="bilingual"><br><span class="notranslate read-frog-translated-block-content">簡短筆記。</span></span></p>
      </div>
    </div>
  </body>
</html>`
    const page = new JSDOM(html, { url: "https://example.com/cards" }).window.document

    const result = exportPage(page, { layout: "original-quoted", exportScope: "article" }, SAVED)

    expect(result.markdown).toContain("阿爾法")
    expect(result.markdown).toContain("簡短筆記。")
    expect(result.counts).toEqual({ translated: 2, total: 2 })
  })

  it("never mutates or marks the live page when resolving Article Scope", () => {
    const html = readFileSync(join(import.meta.dirname, "fixtures", "article-with-chrome.html"), "utf8")
    const dom = new JSDOM(html, { url: "https://example.com/foxes-in-winter" })
    const page = dom.window.document
    const before = page.documentElement.outerHTML
    const observer = new dom.window.MutationObserver(() => {})
    observer.observe(page.documentElement, {
      attributes: true,
      childList: true,
      characterData: true,
      subtree: true,
    })

    exportPage(page, { layout: "original-quoted", exportScope: "article" }, SAVED)

    expect(observer.takeRecords()).toEqual([])
    expect(page.documentElement.outerHTML).toBe(before)
    observer.disconnect()
  })
})
