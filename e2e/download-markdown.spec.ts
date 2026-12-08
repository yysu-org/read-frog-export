import {
  existsSync,
  mkdirSync,
  mkdtempSync,
  readdirSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from "node:fs"
import { createServer, type Server } from "node:http"
import type { AddressInfo } from "node:net"
import { tmpdir } from "node:os"
import { join } from "node:path"
import { chromium, expect, test, type BrowserContext, type Page } from "@playwright/test"

const extensionPath = join(import.meta.dirname, "..", ".output", "chrome-mv3-e2e")
const fixtures = join(import.meta.dirname, "..", "tests", "fixtures")

let server: Server
let context: BrowserContext
let downloads: string

test.beforeAll(async () => {
  // Serves tests/fixtures/<name>.html at /<name>.
  server = createServer((request, response) => {
    const file = join(fixtures, `${new URL(request.url!, "http://localhost").pathname.slice(1)}.html`)
    if (!existsSync(file)) return response.writeHead(404).end()
    response.writeHead(200, { "content-type": "text/html; charset=utf-8" })
    response.end(readFileSync(file))
  })
  await new Promise<void>((resolve) => server.listen(0, "localhost", resolve))
  downloads = mkdtempSync(join(tmpdir(), "read-frog-export-downloads-"))
  context = await chromium.launchPersistentContext(profileSavingDownloadsTo(downloads), {
    channel: "chromium",
    args: [`--disable-extensions-except=${extensionPath}`, `--load-extension=${extensionPath}`],
  })
})

test.beforeEach(() => {
  for (const file of readdirSync(downloads)) rmSync(join(downloads, file))
})

test.afterAll(async () => {
  await context?.close()
  server?.close()
})

test("Download Markdown exports the active Bilingual Mode tab", async () => {
  const popup = await openPopupOver("bilingual")

  await popup.getByRole("button", { name: "Download Markdown" }).click()

  const markdown = await downloadedMarkdown(/^\d{4}-\d{2}-\d{2} 狐狸與狗\.md$/)
  expect(markdown).toContain('title: "狐狸與狗"')
  expect(markdown).toContain("> The quick brown fox jumps over the lazy dog.\n\n敏捷的棕色狐狸跳過了懶狗。")
  await expect(popup.getByRole("status")).toHaveText(
    "Markdown downloaded. 2 of 2 units translated.",
  )
})

test("the popup reports how many units are Translated", async () => {
  const popup = await openPopupOver("unit-states")

  await popup.getByRole("button", { name: "Download Markdown" }).click()
  await popup.getByRole("button", { name: "Export what is translated" }).click()

  await downloadedMarkdown(/^\d{4}-\d{2}-\d{2} 狐狸與狗\.md$/)
  await expect(popup.getByRole("status")).toHaveText(
    "Markdown downloaded. 1 of 6 units translated.",
  )
})

test("the popup says the Original is unavailable on a Translation-only page", async () => {
  const popup = await openPopupOver("translation-only")

  await popup.getByRole("button", { name: "Download Markdown" }).click()

  const markdown = await downloadedMarkdown(/^\d{4}-\d{2}-\d{2} 狐狸與狗\.md$/)
  expect(markdown).toContain("敏捷的棕色狐狸跳過了懶狗。")
  await expect(popup.getByRole("status")).toHaveText(
    "Markdown downloaded. 2 of 2 units translated. " +
      "The original text is unavailable: Read Frog's Translation-only Mode replaced it on the page.",
  )
})

test("Translation Omitted chosen in the popup downloads only the Originals", async () => {
  const popup = await openPopupOver("bilingual")

  await popup.getByLabel("Layout").selectOption({ label: "Translation Omitted" })
  await popup.getByRole("button", { name: "Download Markdown" }).click()

  const markdown = await downloadedMarkdown(/^\d{4}-\d{2}-\d{2} 狐狸與狗\.md$/)
  expect(markdown).toContain("tags: [readfrog]\n")
  expect(markdown).toContain("The quick brown fox jumps over the lazy dog.\n\nThe dog did not move at all.\n")
  expect(markdown).not.toContain("敏捷的棕色狐狸")
  await expect(popup.getByRole("status")).toHaveText("Markdown downloaded (original text only).")

  await popup.getByLabel("Layout").selectOption({ label: "Original Quoted" })
})

async function openPopupOver(fixture: string): Promise<Page> {
  const { port } = server.address() as AddressInfo
  const page = await context.newPage()
  await page.goto(`http://localhost:${port}/${fixture}`)

  // The popup cannot be opened from the toolbar here, so it runs as a background
  // tab of the same window; the fixture page stays the active tab it exports.
  const popup = await context.newPage()
  await popup.goto(`chrome-extension://${await extensionId()}/popup.html`)
  await page.bringToFront()
  await keepRequestedFileNames(popup)
  return popup
}

async function downloadedMarkdown(fileName: RegExp): Promise<string> {
  await expect.poll(() => readdirSync(downloads)).toEqual([expect.stringMatching(fileName)])
  const [downloaded] = readdirSync(downloads)
  return readFileSync(join(downloads, downloaded!), "utf8")
}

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
