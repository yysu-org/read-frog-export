import { mkdirSync, mkdtempSync, readdirSync, readFileSync, writeFileSync } from "node:fs"
import { createServer, type Server } from "node:http"
import type { AddressInfo } from "node:net"
import { tmpdir } from "node:os"
import { join } from "node:path"
import { chromium, expect, test, type BrowserContext, type Page } from "@playwright/test"

const extensionPath = join(import.meta.dirname, "..", ".output", "chrome-mv3-e2e")
const fixture = readFileSync(join(import.meta.dirname, "..", "tests", "fixtures", "bilingual.html"))

let server: Server
let context: BrowserContext
let downloads: string

test.beforeAll(async () => {
  server = createServer((_request, response) => {
    response.writeHead(200, { "content-type": "text/html; charset=utf-8" })
    response.end(fixture)
  })
  await new Promise<void>((resolve) => server.listen(0, "localhost", resolve))
  downloads = mkdtempSync(join(tmpdir(), "read-frog-export-settings-downloads-"))
  context = await chromium.launchPersistentContext(profileSavingDownloadsTo(downloads), {
    channel: "chromium",
    args: [`--disable-extensions-except=${extensionPath}`, `--load-extension=${extensionPath}`],
  })
})

test.afterAll(async () => {
  await context?.close()
  server?.close()
})

test("the Layout chosen on the settings page shapes the downloaded Markdown", async () => {
  const id = await extensionId()
  const settings = await context.newPage()
  await settings.goto(`chrome-extension://${id}/options.html`)
  await expect(settings.getByLabel("Original Quoted")).toBeChecked()
  await settings.getByLabel("Original Omitted").check()
  await expect(settings.getByRole("status")).toHaveText("Settings saved.")
  await settings.close()

  const { port } = server.address() as AddressInfo
  const page = await context.newPage()
  await page.goto(`http://localhost:${port}/fox-and-dog`)
  const popup = await context.newPage()
  await popup.goto(`chrome-extension://${id}/popup.html`)
  await page.bringToFront()
  await keepRequestedFileNames(popup)

  await popup.getByRole("button", { name: "Download Markdown" }).click()

  await expect.poll(() => readdirSync(downloads)).toHaveLength(1)
  const [fileName] = readdirSync(downloads)
  const markdown = readFileSync(join(downloads, fileName!), "utf8")
  expect(markdown).toContain("敏捷的棕色狐狸跳過了懶狗。\n\n那隻狗一動也不動。\n")
  expect(markdown).not.toContain("The quick brown fox")
})

async function keepRequestedFileNames(page: Page): Promise<void> {
  const session = await context.newCDPSession(page)
  await session.send("Browser.setDownloadBehavior", { behavior: "default" })
}

function profileSavingDownloadsTo(folder: string): string {
  const profile = mkdtempSync(join(tmpdir(), "read-frog-export-profile-"))
  mkdirSync(join(profile, "Default"))
  writeFileSync(
    join(profile, "Default", "Preferences"),
    JSON.stringify({ download: { default_directory: folder, prompt_for_download: false } }),
  )
  return profile
}

async function extensionId(): Promise<string> {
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
