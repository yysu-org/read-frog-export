import { existsSync, readdirSync, readFileSync } from "node:fs"
import { dirname, join, relative, resolve } from "node:path"
import { describe, expect, it } from "vitest"

const root = join(import.meta.dirname, "..")
const readmesDir = join(root, "readmes")
const translations = ["zh-CN", "zh-TW", "ja", "ko", "es", "ru", "tr", "vi"].map((language) =>
  join(readmesDir, `README.${language}.md`),
)
const english = join(root, "README.md")
const readmes = [english, ...translations]

function withoutCode(markdown: string): string {
  return markdown.replace(/^```[\s\S]*?^```/gm, "")
}

function headingLevels(path: string): number[] {
  return [...withoutCode(readFileSync(path, "utf8")).matchAll(/^(#+) /gm)].map((match) => match[1]!.length)
}

function relativeLinks(markdown: string): string[] {
  return [...markdown.matchAll(/\]\(([^)\s]+)\)/g)]
    .map((match) => match[1]!)
    .filter((href) => !/^[a-z]+:/i.test(href) && !href.startsWith("#"))
}

function languageBar(path: string): string {
  return readFileSync(path, "utf8").split("\n")[2]!
}

const name = (path: string) => relative(root, path)

describe("README translations", () => {
  it("are the eight languages of Read Frog's README", () => {
    expect(readdirSync(readmesDir).sort()).toEqual(translations.map((path) => relative(readmesDir, path)).sort())
  })

  it.each(translations.map(name))("%s has the English README's headings", (file) => {
    expect(headingLevels(join(root, file))).toEqual(headingLevels(english))
  })

  it.each(readmes.map(name))("%s links to every other README from its language bar", (file) => {
    const path = join(root, file)
    const targets = relativeLinks(languageBar(path)).map((href) => resolve(dirname(path), href))
    expect([...targets, path].sort()).toEqual([...readmes].sort())
  })

  it.each(readmes.map(name))("%s has no broken relative links", (file) => {
    const path = join(root, file)
    const broken = relativeLinks(withoutCode(readFileSync(path, "utf8"))).filter(
      (href) => !existsSync(resolve(dirname(path), href.split("#")[0]!)),
    )
    expect(broken).toEqual([])
  })
})
