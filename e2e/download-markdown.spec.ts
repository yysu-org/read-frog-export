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
  downloads = mkdtempSync(join(tmpdir(), "read-frog-export-downloads-"))
  context = await chromium.launchPersistentContext(profileSavingDownloadsTo(downloads), {
    channel: "chromium",
    args: [`--disable-extensions-except=${extensionPath}`, `--load-extension=${extensionPath}`],
  })
})

test.afterAll(async () => {
  await context?.close()
  server?.close()
})

test("Download Markdown exports the active Bilingual Mode tab", async () => {
  const { port } = server.address() as AddressInfo
  const page = await context.newPage()
  await page.goto(`http://localhost:${port}/fox-and-dog`)

  // The popup cannot be opened from the toolbar here, so it runs as a background
  // tab of the same window; the fixture page stays the active tab it exports.
  const popup = await context.newPage()
  await popup.goto(`chrome-extension://${await extensionId()}/popup.html`)
  await page.bringToFront()
  await keepRequestedFileNames(popup)

  await popup.getByRole("button", { name: "Download Markdown" }).click()

  await expect
    .poll(() => readdirSync(downloads))
    .toEqual([expect.stringMatching(/^\d{4}-\d{2}-\d{2} 狐狸與狗\.md$/)])
  const [fileName] = readdirSync(downloads)
  const markdown = readFileSync(join(downloads, fileName!), "utf8")
  expect(markdown).toContain('title: "狐狸與狗"')
  expect(markdown).toContain("> The quick brown fox jumps over the lazy dog.\n\n敏捷的棕色狐狸跳過了懶狗。")
  await expect(popup.getByRole("status")).toHaveText("Downloaded. 2 translated passages.")
})

// Any download behavior Playwright or DevTools sets replaces the file name the
// extension asked for with a random one, so Chrome's own download handling is
// restored and pointed at a fresh folder through the profile's preferences.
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
