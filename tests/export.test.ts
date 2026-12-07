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
        "> Intro text _with emphasis_.",
        "",
        "帶有強調的開頭文字。",
        "",
        "> A paragraph in between.",
        "",
        "中間的一段。",
        "",
        "> Tail **text** after it.",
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
        "A paragraph Read Frog left _alone_.",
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

describe("structured page", () => {
  function exportStructured() {
    return exportPage(
      loadFixture("structured.html", "https://example.com/how-foxes-hunt"),
      { layout: "original-quoted" },
      SAVED,
    )
  }

  it("uses the top heading as the title and records its Original as original_title", () => {
    const { markdown, fileName } = exportStructured()

    expect(markdown.startsWith(
      [
        "---",
        'title: "狐狸如何狩獵"',
        'original_title: "How Foxes Hunt"',
        'source: "https://example.com/how-foxes-hunt"',
        "saved: 2026-12-07",
        "tags: [readfrog, translation]",
        "---",
        "",
      ].join("\n"),
    )).toBe(true)
    expect(fileName).toBe("2026-12-07 狐狸如何狩獵")
    expect(markdown).not.toContain("How Foxes Hunt\n")
    expect(markdown).not.toContain("狐狸如何狩獵\n\n")
  })

  it("moves the remaining headings up one level and renders only their Translation", () => {
    const headings = exportStructured().markdown.split("\n").filter((line) => line.startsWith("#"))

    expect(headings).toEqual(["# 聽覺", "## 步驟", "# 比較"])
  })

  it("keeps links and inline emphasis in the Original and keeps the Translation plain text", () => {
    expect(exportStructured().markdown).toContain(
      [
        "> Foxes hunt with [their ears](https://example.com/ears) and _great_ **patience**.",
        "",
        "狐狸用\\*耳朵\\*和極大的耐心狩獵。",
      ].join("\n"),
    )
  })

  it("keeps ordered, unordered and nested lists with each item's Translation only", () => {
    expect(exportStructured().markdown).toContain(
      ["## 步驟", "", "1. 聆聽動靜。", "2. 高高躍起。", "   - 鼻子先著地。", "   - 按住獵物。", ""].join("\n"),
    )
  })

  it("keeps a block quote as a quote", () => {
    expect(exportStructured().markdown).toContain(
      ["\n> > The fox knows many things.", ">", "> 狐狸知道很多事。\n"].join("\n"),
    )
  })

  it("keeps a code block exactly as it appears on the page", () => {
    const page = loadFixture("structured.html")
    const code = page.querySelector("pre")!.textContent!

    const { markdown } = exportPage(page, { layout: "original-quoted" }, SAVED)

    expect(code).toBe(
      'const fox = { ears: 2 }\n\nif (fox.ears > 1) {\n  listen("<snow>") // ```\n}\n',
    )
    expect(markdown).toContain(`\n\n\`\`\`\`js\n${code}\`\`\`\`\n\n`)
  })

  it("includes an image by its original address", () => {
    expect(exportStructured().markdown).toContain(
      "\n\n![A fox in snow](https://example.com/images/fox.jpg)\n\n> A red fox listening.\n",
    )
  })

  it("renders each table cell as its Translation, a line break, then its Original", () => {
    expect(exportStructured().markdown).toContain(
      [
        "| 動物<br>Animal | 聽覺<br>Hearing |",
        "| --- | --- |",
        "| 赤狐<br>[Red fox](https://en.wikipedia.org/wiki/Red_fox) | 非常敏銳<br>Very sharp |",
        "| 狗<br>Dog | 12 |",
        "",
      ].join("\n"),
    )
  })

  it("removes duplicate blocks", () => {
    const { markdown } = exportStructured()

    expect(markdown.split("> A fox can hear a mouse under snow.")).toHaveLength(2)
  })

  it("keeps a passage repeated later in the page and drops only an immediate repeat", () => {
    const result = exportPage(loadFixture("repeated-passages.html"), { layout: "original-omitted" }, SAVED)

    expect(body(result.markdown)).toBe(
      ["狐狸聽見老鼠了嗎？", "", "是的。", "", "牠抓到老鼠了嗎？", "", "是的。", "", "牠抓到老鼠了嗎？", ""].join("\n"),
    )
  })

  it("removes empty blocks", () => {
    const lines = body(exportStructured().markdown).split("\n")

    expect(lines.filter((line) => /^(#+|-|>)\s*$/.test(line.trim()) && line !== ">")).toEqual([])
    expect(body(exportStructured().markdown)).not.toMatch(/\n\n\n/)
  })
})

describe("Layouts", () => {
  it("Original Omitted renders each paragraph as its Translation only", () => {
    const result = exportPage(loadFixture("bilingual.html"), { layout: "original-omitted" }, SAVED)

    expect(body(result.markdown)).toBe(
      ["敏捷的棕色狐狸跳過了懶狗。", "", "那隻狗一動也不動。", ""].join("\n"),
    )
  })

  it("Original Folded renders each Translation followed by its Original in a collapsed quote callout", () => {
    const result = exportPage(loadFixture("bilingual.html"), { layout: "original-folded" }, SAVED)

    expect(body(result.markdown)).toBe(
      [
        "敏捷的棕色狐狸跳過了懶狗。",
        "",
        "> [!quote]-",
        "> The quick brown fox jumps over the lazy dog.",
        "",
        "那隻狗一動也不動。",
        "",
        "> [!quote]-",
        "> The dog did not move at all.",
        "",
      ].join("\n"),
    )
  })

  it("Original Omitted renders each table cell as its Translation only", () => {
    const { markdown } = exportPage(
      loadFixture("structured.html"),
      { layout: "original-omitted" },
      SAVED,
    )

    expect(markdown).toContain(
      ["| 動物 | 聽覺 |", "| --- | --- |", "| 赤狐 | 非常敏銳 |", "| 狗 | 12 |", ""].join("\n"),
    )
  })

  it("Original Folded renders each table cell as its Translation, a line break, then its Original", () => {
    const { markdown } = exportPage(
      loadFixture("structured.html"),
      { layout: "original-folded" },
      SAVED,
    )

    expect(markdown).toContain("| 赤狐<br>[Red fox](https://en.wikipedia.org/wiki/Red_fox) | 非常敏銳<br>Very sharp |\n")
  })

  it.each(["original-quoted", "original-omitted", "original-folded"] as const)(
    "%s renders headings and list items as their Translation only",
    (layout) => {
      const { markdown } = exportPage(loadFixture("structured.html"), { layout }, SAVED)

      expect(markdown).toContain(
        ["## 步驟", "", "1. 聆聽動靜。", "2. 高高躍起。", "   - 鼻子先著地。", "   - 按住獵物。", ""].join("\n"),
      )
      expect(markdown.split("\n").filter((line) => line.startsWith("#"))).toEqual(["# 聽覺", "## 步驟", "# 比較"])
      expect(markdown).not.toMatch(/Listen for movement|Steps|Hearing\n|Comparison/)
    },
  )

  it("Original Folded folds the Original of a paragraph inside a block quote", () => {
    const { markdown } = exportPage(
      loadFixture("structured.html"),
      { layout: "original-folded" },
      SAVED,
    )

    expect(markdown).toContain(
      ["\n> 狐狸知道很多事。", ">", "> > [!quote]-", "> > The fox knows many things.\n"].join("\n"),
    )
  })
})

describe("structured page edge cases", () => {
  const inline = (translation: string) =>
    `<span class="notranslate read-frog-translated-content-wrapper"><span>&nbsp;&nbsp;</span><span class="notranslate read-frog-translated-inline-content">${translation}</span></span>`
  const block = (translation: string) =>
    `<span class="notranslate read-frog-translated-content-wrapper"><br><span class="notranslate read-frog-translated-block-content">${translation}</span></span>`

  function exportBody(html: string, url = "https://example.com/notes/fox") {
    const page = new JSDOM(`<!doctype html><title>Fox</title><body>${html}</body>`, { url }).window.document
    return body(exportPage(page, { layout: "original-quoted" }, SAVED).markdown)
  }

  it("keeps table columns aligned when cells span several columns or rows", () => {
    const markdown = exportBody(`
      <table>
        <tr><th>A</th><th>B</th><th>C</th></tr>
        <tr><td colspan="2">x</td><td>y</td></tr>
        <tr><td rowspan="2">p</td><td>q</td><td>r</td></tr>
        <tr><td>s</td><td>t</td></tr>
      </table>`)

    expect(markdown).toBe(
      ["| A | B | C |", "| --- | --- | --- |", "| x |  | y |", "| p | q | r |", "|  | s | t |", ""].join("\n"),
    )
  })

  function tableOf(html: string) {
    const page = new JSDOM(`<!doctype html><title>Fox</title><body>${html}</body>`, {
      url: "https://example.com/notes/fox",
    }).window.document
    const table = exportPage(page, { layout: "original-quoted" }, SAVED).document.blocks.find(
      (block) => block.type === "table",
    )
    if (table?.type !== "table") throw new Error("no table")
    return table.rows.map((row) => row.map((unit) => unit.original))
  }

  it("leaves out a table row without cells instead of leaving a hole", () => {
    expect(tableOf(`<table><tr><th>A</th></tr><tr></tr><tr><td>b</td></tr></table>`)).toEqual([["A"], ["b"]])
  })

  it("ends a rowspan of 0 at the end of its row group", () => {
    const markdown = exportBody(`
      <table>
        <thead><tr><th rowspan="0">A</th><th>B</th></tr></thead>
        <tbody><tr><td>c</td><td>d</td></tr></tbody>
      </table>`)

    expect(markdown).toBe(["| A | B |", "| --- | --- |", "| c | d |", ""].join("\n"))
  })

  it("bounds a table's size by its real rows and a column limit, whatever its spans claim", () => {
    const rows = tableOf(`
      <table>
        <tr><td rowspan="65534">a</td><td colspan="1000">b</td><td colspan="1000">c</td></tr>
      </table>`)

    expect(rows).toHaveLength(1)
    expect(rows[0]!.length).toBeLessThanOrEqual(1000)
    expect(rows[0]![0]).toBe("a")
  })

  it("keeps a quote's translation when an inline image sits between the text and its translation", () => {
    const markdown = exportBody(
      `<blockquote>A fox <img src="https://example.com/fox.png" alt="fox"> knows.${inline("狐狸知道。")}</blockquote>`,
    )

    expect(markdown).toContain("狐狸知道。")
    expect(markdown.match(/fox\.png/g)).toHaveLength(1)
  })

  it("keeps every row of a table whose rows were appended directly after its header section", () => {
    const page = new JSDOM(`<!doctype html><title>Fox</title><body><table><thead><tr><th>A</th></tr></thead></table></body>`, {
      url: "https://example.com/notes/fox",
    }).window.document
    const table = page.querySelector("table")!
    for (const text of ["b", "c"]) {
      const row = page.createElement("tr")
      row.innerHTML = `<td>${text}</td>`
      table.append(row)
    }

    const markdown = body(exportPage(page, { layout: "original-quoted" }, SAVED).markdown)

    expect(markdown).toBe(["| A |", "| --- |", "| b |", "| c |", ""].join("\n"))
  })

  it("keeps a quote's image after the text that introduces it", () => {
    const markdown = exportBody(
      `<blockquote>See the fox below.${inline("看下面的狐狸。")}<img src="https://example.com/fox.png" alt="fox"></blockquote>`,
    )

    expect(markdown.indexOf("看下面的狐狸。")).toBeGreaterThan(-1)
    expect(markdown.indexOf("看下面的狐狸。")).toBeLessThan(markdown.indexOf("fox.png"))
  })

  it("keeps the link of a linked image", () => {
    const markdown = exportBody(`
      <p><a href="/big.png"><img src="/fox.png" alt="fox"></a></p>
      <blockquote>A fox ${inline("一隻狐狸")}<a href="/big2.png"><img src="/fox2.png" alt="fox2"></a></blockquote>`)

    expect(markdown).toContain("[![fox](https://example.com/fox.png)](https://example.com/big.png)")
    expect(markdown).toContain("[![fox2](https://example.com/fox2.png)](https://example.com/big2.png)")
  })

  it("keeps the untranslated text of a partially translated list item, heading or table cell", () => {
    const markdown = exportBody(`
      <h1>Fox</h1>
      <h2><span>Hearing${inline("聽覺")}</span> <span>and smell</span></h2>
      <ul><li><p>Listen first.${block("先聆聽。")}</p><p>Then wait.</p></li></ul>
      <table>
        <tr><th>Animal</th></tr>
        <tr><td><p>Red fox${inline("赤狐")}</p><p>Vulpes vulpes</p></td></tr>
      </table>`)

    expect(markdown).toContain("# 聽覺 and smell\n")
    expect(markdown).toContain("\n- 先聆聽。 Then wait.\n")
    expect(markdown).toContain("\n| 赤狐 Vulpes vulpes<br>Red fox Vulpes vulpes |\n")
  })

  it("resolves relative links against the page address", () => {
    const markdown = exportBody(`
      <p>See <a href="ears">the ears</a>.${block("看耳朵。")}</p>
      <ul><li><a href="/tail#tip">The tail</a> is long.</li></ul>`)

    expect(markdown).toContain("> See [the ears](https://example.com/notes/ears).\n")
    expect(markdown).toContain("\n- [The tail](https://example.com/tail#tip) is long.\n")
  })

  it("keeps every paragraph of an untranslated list item inside the item", () => {
    const markdown = exportBody(`
      <ol><li><p>Listen.</p><p>Wait for the sound.</p></li><li><p>Jump.</p></li></ol>`)

    expect(markdown).toBe(["1. Listen.", "", "   Wait for the sound.", "2. Jump.", ""].join("\n"))
  })

  it("keeps text after a nested list after that list", () => {
    const markdown = exportBody(`
      <ol><li>Jump.<ul><li>Nose first.</li></ul>Then pin.</li></ol>
      <ul><li>Jump.${inline("跳。")}<ul><li>Nose first.${inline("鼻子先著地。")}</li></ul>Then pin.${inline("然後按住。")}</li></ul>`)

    expect(markdown).toBe(
      [
        "1. Jump.",
        "   - Nose first.",
        "",
        "   Then pin.",
        "",
        "- 跳。",
        "  - 鼻子先著地。",
        "",
        "  然後按住。",
        "",
      ].join("\n"),
    )
  })

  it("includes an image inside a translated paragraph once", () => {
    const markdown = exportBody(`<p><img src="/fox.jpg" alt="Fox"> A fox listens.${block("一隻狐狸在聆聽。")}</p>`)

    expect(markdown).toBe(["![Fox](https://example.com/fox.jpg)", "", "> A fox listens.", "", "一隻狐狸在聆聽。", ""].join("\n"))
  })

  it("includes an image inside an untranslated paragraph once", () => {
    const markdown = exportBody(`<p data-read-frog-paragraph=""><img src="/den.jpg" alt="Den"> The den.</p>`)

    expect(markdown.split("![Den](https://example.com/den.jpg)")).toHaveLength(2)
    expect(markdown).toContain("The den.")
  })

  it("keeps a block quote whose text sits directly inside it", () => {
    const markdown = exportBody(`
      <blockquote>A fox <em>knows</em> many things.</blockquote>
      <blockquote data-read-frog-translation-only="">刺蝟只知道一件大事。</blockquote>`)

    expect(markdown).toBe(["> A fox _knows_ many things.", "", "> 刺蝟只知道一件大事。", ""].join("\n"))
  })

  it("includes a responsive image by the source the browser displays", () => {
    const page = new JSDOM(
      `<!doctype html><title>Fox</title><body>
        <img src="/fox-small.jpg" srcset="/fox-large.jpg 2x" alt="Fox">
        <picture><source srcset="/den.webp"><img alt="Den"></picture>
        <img src="/tail.jpg" alt="Tail">
      </body>`,
      { url: "https://example.com/notes/fox" },
    ).window.document
    const [fox, den] = page.querySelectorAll("img")
    Object.defineProperty(fox, "currentSrc", { value: "https://example.com/fox-large.jpg" })
    Object.defineProperty(den, "currentSrc", { value: "https://example.com/den.webp" })

    const markdown = body(exportPage(page, { layout: "original-quoted" }, SAVED).markdown)

    expect(markdown).toBe(
      [
        "![Fox](https://example.com/fox-large.jpg)",
        "",
        "![Den](https://example.com/den.webp)",
        "",
        "![Tail](https://example.com/tail.jpg)",
        "",
      ].join("\n"),
    )
  })
})
