import TurndownService from "turndown"
import type {
  Block,
  CodeBlock,
  ExportDocument,
  ImageBlock,
  ListBlock,
  ListItem,
  TableBlock,
} from "./document"
import type { TranslationUnit } from "./extraction"
import type { Layout } from "./settings"

const turndown = new TurndownService({ emDelimiter: "_", strongDelimiter: "**" })

export function renderMarkdown(document: ExportDocument, layout: Layout): string {
  return `${frontmatter(document, layout)}\n${renderBlocks(document.blocks, layout)}\n`
}

// Translation Omitted leaves no Translation in the note, so the note is titled by the Original.
function noteTitle(document: ExportDocument, layout: Layout): string {
  return layout === "translation-omitted" ? (document.originalTitle ?? document.title) : document.title
}

function renderBlocks(blocks: Block[], layout: Layout): string {
  return blocks.map((block) => renderBlock(block, layout)).join("\n\n")
}

function renderBlock(block: Block, layout: Layout): string {
  if (block.type === "heading") return `${"#".repeat(block.level)} ${singleText(block.unit, layout)}`
  if (block.type === "list") return renderList(block, layout)
  if (block.type === "quote") return quote(renderBlocks(block.blocks, layout))
  if (block.type === "code") return renderCode(block)
  if (block.type === "image") return renderImage(block)
  if (block.type === "table") return renderTable(block, layout)
  const original = originalMarkdown(block.unit)
  if (block.unit.translation === null || layout === "translation-omitted") return original
  const translation = translationMarkdown(block.unit.translation)
  if (layout === "original-omitted" || block.unit.originalHtml === null) return translation
  if (layout === "original-folded") return `${translation}\n\n${quote(`[!quote]-\n${original}`)}`
  return `${quote(original)}\n\n${translation}`
}

// The fence is longer than any backtick run in the code, so the code is never altered.
function renderCode(code: CodeBlock): string {
  const longestRun = Math.max(0, ...(code.text.match(/`+/g) ?? []).map((run) => run.length))
  const fence = "`".repeat(Math.max(3, longestRun + 1))
  const body = code.text.endsWith("\n") ? code.text : `${code.text}\n`
  return `${fence}${code.language ?? ""}\n${body}${fence}`
}

function renderImage(image: ImageBlock): string {
  const alt = image.alt.replace(/\s+/g, " ").replace(/([\\[\]])/g, "\\$1")
  const markdown = `![${alt}](${markdownUrl(image.src)})`
  return image.link ? `[${markdown}](${markdownUrl(image.link)})` : markdown
}

function markdownUrl(url: string): string {
  return url.replace(/[\s()<>]/g, (character) =>
    character === "(" ? "%28" : character === ")" ? "%29" : encodeURIComponent(character),
  )
}

function renderTable(table: TableBlock, layout: Layout): string {
  const columns = Math.max(...table.rows.map((row) => row.length))
  const line = (cells: string[]) =>
    `| ${Array.from({ length: columns }, (_, index) => cells[index] ?? "").join(" | ")} |`
  const [header = [], ...body] = table.rows.map((row) => row.map((unit) => renderCell(unit, layout)))
  return [line(header), line(Array(columns).fill("---")), ...body.map(line)].join("\n")
}

function renderCell(unit: TranslationUnit, layout: Layout): string {
  const original = originalMarkdown(unit)
  const cell =
    unit.translation === null || layout === "translation-omitted"
      ? original
      : layout === "original-omitted"
        ? translationMarkdown(unit.translation)
        : [translationMarkdown(unit.translation), original].filter(Boolean).join("<br>")
  return cell.replace(/\s*\n\s*/g, " ").replace(/\|/g, "\\|")
}

function renderList(list: ListBlock, layout: Layout): string {
  return list.items
    .map((item, index) => renderListItem(item, list.ordered ? `${index + 1}.` : "-", layout))
    .join("\n")
}

// Text after a nested list is set off by a blank line so it does not join the
// nested list's last item.
function renderListItem(item: ListItem, marker: string, layout: Layout): string {
  const body = item.blocks
    .map((block, index) => {
      if (block.type === "list") return `${index === 0 ? "" : "\n"}${renderList(block, layout)}`
      return `${index === 0 ? "" : "\n\n"}${singleText(block.unit, layout)}`
    })
    .join("")
  const indent = " ".repeat(marker.length + 1)
  const [first = "", ...rest] = body.split("\n")
  return [first === "" ? marker : `${marker} ${first}`, ...rest.map((line) => indented(line, indent))].join("\n")
}

function indented(text: string, indent: string): string {
  return text
    .split("\n")
    .map((line) => (line === "" ? line : indent + line))
    .join("\n")
}

// Headings and list items show one text: the Original under Translation Omitted, otherwise the Translation.
function singleText(unit: TranslationUnit, layout: Layout): string {
  return unit.translation === null || layout === "translation-omitted"
    ? originalMarkdown(unit)
    : translationMarkdown(unit.translation)
}

function originalMarkdown(unit: TranslationUnit): string {
  return unit.originalHtml === null ? "" : turndown.turndown(unit.originalHtml)
}

// A Translation is rendered as plain text, so nothing in it may read as Markdown.
function translationMarkdown(translation: string): string {
  return turndown.escape(translation)
}

function quote(text: string): string {
  return text
    .split("\n")
    .map((line) => (line === "" ? ">" : `> ${line}`))
    .join("\n")
}

function frontmatter(document: ExportDocument, layout: Layout): string {
  const translated = layout !== "translation-omitted"
  return [
    "---",
    `title: ${yamlString(noteTitle(document, layout))}`,
    ...(document.originalTitle === null || !translated
      ? []
      : [`original_title: ${yamlString(document.originalTitle)}`]),
    `source: ${yamlString(document.source)}`,
    `saved: ${localDate(document.saved)}`,
    translated ? "tags: [readfrog, translation]" : "tags: [readfrog]",
    "---",
    "",
  ].join("\n")
}

// A JSON string is a valid YAML double-quoted scalar.
function yamlString(value: string): string {
  return JSON.stringify(value)
}

function localDate(date: Date): string {
  const pad = (value: number) => String(value).padStart(2, "0")
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`
}

const FILE_NAME_LIMIT = 120
const OBSIDIAN_FORBIDDEN = /[*"\\/<>:|?#^[\]]/g
// Chrome rejects a download whose name contains any control or format character.
const CHROME_FORBIDDEN = /[\p{Cc}\p{Cf}]/gu

export function markdownFileName(document: ExportDocument, layout: Layout): string {
  const title = noteTitle(document, layout)
    .replace(OBSIDIAN_FORBIDDEN, "")
    .replace(CHROME_FORBIDDEN, "")
    .replace(/\s+/g, " ")
    .trim()
  const name = `${localDate(document.saved)} ${title}`.trim()
  return Array.from(name).slice(0, FILE_NAME_LIMIT).join("").trim()
}
