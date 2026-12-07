import { mkdtempSync } from "node:fs"
import { tmpdir } from "node:os"
import { join } from "node:path"
import { chromium, expect, test, type BrowserContext } from "@playwright/test"

const extensionPath = join(import.meta.dirname, "..", ".output", "chrome-mv3-e2e")

async function openPopupInBrowserLanguage(language: string) {
  const context = await chromium.launchPersistentContext(
    mkdtempSync(join(tmpdir(), "read-frog-export-profile-")),
    {
      channel: "chromium",
      args: [
        `--disable-extensions-except=${extensionPath}`,
        `--load-extension=${extensionPath}`,
        `--lang=${language}`,
      ],
      // Chromium on Linux takes its interface language from the environment.
      env: { ...process.env, LANGUAGE: language, LANG: "", LC_ALL: "" },
    },
  )
  const popup = await context.newPage()
  await popup.goto(`chrome-extension://${await extensionId(context)}/popup.html`)
  return { context, popup }
}

test("the popup follows the browser's language", async () => {
  const { context, popup } = await openPopupInBrowserLanguage("ja")
  try {
    await expect(popup.getByRole("button", { name: "Markdown をダウンロード" })).toBeVisible()
    await expect(popup.getByRole("button", { name: "PDF をエクスポート" })).toBeVisible()
  } finally {
    await context.close()
  }
})

test("the popup tells Traditional from Simplified Chinese", async () => {
  const { context, popup } = await openPopupInBrowserLanguage("zh-TW")
  try {
    await expect(popup.getByRole("button", { name: "下載 Markdown" })).toBeVisible()
  } finally {
    await context.close()
  }
})

test("the popup falls back to English for a language it does not have", async () => {
  const { context, popup } = await openPopupInBrowserLanguage("de")
  try {
    await expect(popup.getByRole("button", { name: "Download Markdown" })).toBeVisible()
  } finally {
    await context.close()
  }
})

async function extensionId(context: BrowserContext): Promise<string> {
  const page = await context.newPage()
  await page.goto("chrome://extensions")
  const id = await page.evaluate(async () => {
    const { chrome } = globalThis as unknown as {
      chrome: { management: { getAll(): Promise<{ id: string }[]> } }
    }
    const [extension] = await chrome.management.getAll()
    return extension!.id
  })
  await page.close()
  return id
}
