import { existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, writeFileSync } from "node:fs"
import { createServer, type Server } from "node:http"
import type { AddressInfo } from "node:net"
import { tmpdir } from "node:os"
import { join } from "node:path"
import { chromium, expect, test, type BrowserContext, type Page } from "@playwright/test"

const extensionPath = join(import.meta.dirname, "..", ".output", "chrome-mv3-e2e")
const fixtures = join(import.meta.dirname, "..", "tests", "fixtures")

const NOTHING_TRANSLATED = "Nothing translated to export. Translate the page with Read Frog first."
const NO_UNIT_FOUND =
  "Read Frog has worked on this page, but no translation could be found. " +
  "Read Frog may have changed how it shows translations. Report it"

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

test.afterAll(async () => {
  await context?.close()
  server?.close()
})

const cases = [
  { fixture: "no-translation", message: NOTHING_TRANSLATED },
  { fixture: "traces-only", message: NO_UNIT_FOUND },
]

for (const { fixture, message } of cases) {
  test(`Download Markdown on the ${fixture} page shows a message and downloads nothing`, async () => {
    const popup = await openPopupOver(fixture)

    await popup.getByRole("button", { name: "Download Markdown" }).click()

    await expect(popup.getByRole("status")).toHaveText(message)
    await popup.waitForTimeout(1000)
    expect(readdirSync(downloads)).toEqual([])
  })

  test(`Export PDF on the ${fixture} page shows a message and opens no print page`, async () => {
    const popup = await openPopupOver(fixture)

    await popup.getByRole("button", { name: "Export PDF" }).click()

    await expect(popup.getByRole("status")).toHaveText(message)
    await popup.waitForTimeout(1000)
    expect(context.pages().filter((page) => page.url().endsWith("/print.html"))).toEqual([])
  })
}

test("the Read Frog compatibility message links to the issue tracker", async () => {
  const popup = await openPopupOver("traces-only")

  await popup.getByRole("button", { name: "Download Markdown" }).click()

  await expect(popup.getByRole("status").getByRole("link", { name: "Report it" })).toHaveAttribute(
    "href",
    "https://github.com/yysu-org/read-frog-export/issues",
  )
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
  const session = await context.newCDPSession(popup)
  await session.send("Browser.setDownloadBehavior", { behavior: "default" })
  return popup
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
