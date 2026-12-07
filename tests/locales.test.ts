import { readdirSync, readFileSync } from "node:fs"
import { join } from "node:path"
import { describe, expect, it } from "vitest"

type Messages = Record<string, { message: string; placeholders?: Record<string, { content: string }> }>

const localesDir = join(import.meta.dirname, "..", "public", "_locales")

function messagesOf(locale: string): Messages {
  return JSON.parse(readFileSync(join(localesDir, locale, "messages.json"), "utf8")) as Messages
}

// The placeholders a message declares and the ones its text uses, which must agree
// with English so every substitution reaches the reader in every language.
function placeholderShape(entry: Messages[string]) {
  return {
    declared: Object.fromEntries(
      Object.entries(entry.placeholders ?? {}).map(([name, { content }]) => [name.toLowerCase(), content]),
    ),
    used: [...new Set([...entry.message.matchAll(/\$([A-Za-z0-9_@]+)\$/g)].map((match) => match[1]!.toLowerCase()))].sort(),
  }
}

const english = messagesOf("en")
const translations = readdirSync(localesDir).filter((locale) => locale !== "en")

describe("interface languages", () => {
  it("are the same ten as Read Frog's", () => {
    expect(readdirSync(localesDir).sort()).toEqual(
      ["az", "en", "es", "ja", "ko", "ru", "tr", "vi", "zh_CN", "zh_TW"].sort(),
    )
  })

  it.each(translations)("%s has exactly the English keys", (locale) => {
    expect(Object.keys(messagesOf(locale)).sort()).toEqual(Object.keys(english).sort())
  })

  it.each(translations)("%s keeps every English placeholder", (locale) => {
    const messages = messagesOf(locale)
    for (const [key, entry] of Object.entries(english)) {
      if (!messages[key]) continue
      expect(placeholderShape(messages[key]), key).toEqual(placeholderShape(entry))
    }
  })

  it.each(translations)("%s translates every message", (locale) => {
    for (const [key, { message }] of Object.entries(messagesOf(locale))) {
      expect(message.trim(), key).not.toBe("")
    }
  })
})
