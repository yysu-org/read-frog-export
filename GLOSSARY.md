# Read Frog Exporter

A browser extension that captures the translations Read Frog has already placed on a web page and saves them as a document. It never translates anything itself.

## Language

### Read Frog's output

**Read Frog**:
The third-party translation extension whose on-page output this project reads. It is not part of this project and offers no export or integration interface.

**Translation Mode**:
How **Read Frog** presents a translation on the page: **Bilingual Mode** or **Translation-only Mode**.
_Avoid_: Display mode, view

**Bilingual Mode** (雙語模式):
The **Translation Mode** in which the original text stays on the page and the translation is added next to it.

**Translation-only Mode** (純譯文模式):
The **Translation Mode** in which the translation replaces the original text, leaving the **Original** unavailable.
_Avoid_: Replace mode, monolingual

**Translation Unit** (翻譯單元):
One stretch of page text that **Read Frog** translates as a whole, together with its translation if one exists. It is the smallest thing that is paired, counted, and exported.
_Avoid_: Paragraph, segment, node

**Original** (原文):
The source-language text of a **Translation Unit**. It keeps the page's links and inline formatting.

**Translation** (譯文):
The target-language text of a **Translation Unit**. In **Bilingual Mode** it is plain text without links or inline formatting.

### Unit states

**Translated**:
A **Translation Unit** that has a **Translation**.

**Pending** (翻譯中):
A **Translation Unit** that **Read Frog** is translating right now.

**Failed** (翻譯失敗):
A **Translation Unit** whose translation attempt ended in an error.

**Untranslated** (未翻譯):
A **Translation Unit** with no **Translation** that is neither **Pending** nor **Failed**. Whether **Read Frog** has not reached it yet or deliberately leaves it alone cannot be told apart.
_Avoid_: Unreached, skipped (both claim knowledge the page does not give)

**Incomplete Page** (未翻譯完成):
A page with at least one **Pending** **Translation Unit** inside the **Export Scope**.

**Completion Scroll** (等待翻譯完成):
Scrolling the whole page on the user's behalf so that **Read Frog** translates everything it is going to translate before an **Export**.
_Avoid_: Auto-scroll, auto-translate

### Exporting

**Export** (匯出):
One user-triggered capture of a page's **Translation Units** into a **Document** sent to a **Destination**.
_Avoid_: Save, dump, clip

**Export Scope**:
Which part of the page an **Export** covers: **Article Scope** or **Whole-page Scope**.

**Article Scope** (只匯出正文):
The **Export Scope** limited to the page's main article, excluding navigation, sidebars, and comments.

**Whole-page Scope** (整頁):
The **Export Scope** covering everything on the page.

**Document**:
The format-neutral result of an **Export**: a title, source address, and an ordered structure of headings, lists, quotes, code, tables, and images holding **Translation Units**.
_Avoid_: Note, file, output

**Destination**:
Where a **Document** goes: Obsidian, a Markdown download, or PDF.
_Avoid_: Target (ambiguous with target language), format

**Layout** (版面):
How **Original** and **Translation** are arranged in a Markdown **Document**: **Original Quoted**, **Original Omitted**, **Original Folded**, or **Translation Omitted**.

**Original Quoted**:
The **Layout** that shows each **Original** as a quote alongside its **Translation**.

**Original Omitted** (只要譯文):
The **Layout** that shows only each **Translation**.
_Avoid_: Translation-only (reserved for **Translation-only Mode**)

**Original Folded**:
The **Layout** that shows each **Translation** first with its **Original** collapsed beneath it.

**Translation Omitted** (只要原文):
The **Layout** that shows only each **Original**.
_Avoid_: Original-only, source-only
