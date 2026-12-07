import type { Block, ExportDocument } from "./document"

export function renderMarkdown(document: ExportDocument): string {
  return `${frontmatter(document)}\n${document.blocks.map(renderBlock).join("\n\n")}\n`
}

function renderBlock(block: Block): string {
  const { original, translation } = block.unit
  if (translation === null) return original
  return `${quote(original)}\n\n${translation}`
}

function quote(text: string): string {
  return text
    .split("\n")
    .map((line) => `> ${line}`)
    .join("\n")
}

function frontmatter(document: ExportDocument): string {
  return [
    "---",
    `title: ${yamlString(document.title)}`,
    `source: ${yamlString(document.source)}`,
    `saved: ${localDate(document.saved)}`,
    "tags: [readfrog, translation]",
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

export function markdownFileName(document: ExportDocument): string {
  const title = document.title
    .replace(OBSIDIAN_FORBIDDEN, "")
    .replace(CHROME_FORBIDDEN, "")
    .replace(/\s+/g, " ")
    .trim()
  const name = `${localDate(document.saved)} ${title}`.trim()
  return Array.from(name).slice(0, FILE_NAME_LIMIT).join("").trim()
}
