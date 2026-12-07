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

function pageOf(html: string): Document {
  return new JSDOM(html, { url: "https://example.com/notes" }).window.document
}

describe("Incomplete Page", () => {
  it("is a page with a Pending unit in the Export Scope", () => {
    const result = exportPage(loadFixture("unit-states.html"), { layout: "original-quoted" }, SAVED)

    expect(result.incomplete).toBe(true)
  })

  it("is not a page whose units are all Translated", () => {
    const result = exportPage(loadFixture("bilingual.html"), { layout: "original-quoted" }, SAVED)

    expect(result.incomplete).toBe(false)
  })

  it("is not a page whose only unfinished units Failed or are Untranslated", () => {
    const page = pageOf(`<!doctype html>
<html lang="en">
  <head><title>Notes</title></head>
  <body>
    <p data-read-frog-paragraph="">Failed paragraph.<span class="notranslate read-frog-translated-content-wrapper" data-read-frog-translation-mode="bilingual"><div class="read-frog-translation-error-container"></div></span></p>
    <p data-read-frog-paragraph="">A paragraph Read Frog left alone.</p>
  </body>
</html>`)

    const result = exportPage(page, { layout: "original-quoted", exportScope: "whole-page" }, SAVED)

    expect(result.incomplete).toBe(false)
  })

  it("ignores Pending units outside Article Scope", () => {
    const result = exportPage(
      loadFixture("article-with-pending-outside.html"),
      { layout: "original-quoted", exportScope: "article" },
      SAVED,
    )

    expect(result.incomplete).toBe(false)
    expect(result.counts).toEqual({ translated: 4, total: 4 })
  })

  it("counts Pending units outside the article under Whole-page Scope", () => {
    const result = exportPage(
      loadFixture("article-with-pending-outside.html"),
      { layout: "original-quoted", exportScope: "whole-page" },
      SAVED,
    )

    expect(result.incomplete).toBe(true)
  })

  it("is a page whose units are all Pending, which also has nothing translated yet", () => {
    const result = exportPage(loadFixture("all-pending.html"), { layout: "original-quoted" }, SAVED)

    expect(result.incomplete).toBe(true)
    expect(result.nothingToExport).toBe("no-translation")
  })
})
