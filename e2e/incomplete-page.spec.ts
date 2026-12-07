import { existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from "node:fs"
import { createServer, type Server } from "node:http"
import type { AddressInfo } from "node:net"
import { tmpdir } from "node:os"
import { join } from "node:path"
import { chromium, expect, test, type BrowserContext, type Page, type Worker } from "@playwright/test"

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
  downloads = mkdtempSync(join(tmpdir(), "read-frog-export-incomplete-downloads-"))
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

test("on an Incomplete Page, exporting what is translated renders Pending units as their Original", async () => {
  const popup = await openPopupOver("unit-states")

  await popup.getByRole("button", { name: "Download Markdown" }).click()

  await expect(popup.getByText("Read Frog is still translating part of this page.")).toBeVisible()
  await expect(popup.getByRole("button", { name: "Wait for translation to finish" })).toBeDisabled()
  expect(readdirSync(downloads)).toEqual([])

  await popup.getByRole("button", { name: "Export what is translated" }).click()

  await expect.poll(() => readdirSync(downloads)).toEqual([expect.stringMatching(/^\d{4}-\d{2}-\d{2} 狐狸與狗\.md$/)])
  const markdown = readFileSync(join(downloads, readdirSync(downloads)[0]!), "utf8")
  expect(markdown).toContain("\n\nA paragraph still being translated.\n\n")
  await expect(popup.getByRole("status")).toHaveText("Markdown downloaded. 1 of 6 units translated.")
  await expect(popup.getByText("Read Frog is still translating part of this page.")).toBeHidden()
})

test("cancelling the Incomplete Page prompt produces no file", async () => {
  const popup = await openPopupOver("unit-states")

  await popup.getByRole("button", { name: "Download Markdown" }).click()
  await popup.getByRole("button", { name: "Cancel" }).click()

  await expect(popup.getByRole("status")).toHaveText("Export cancelled.")
  await expect(popup.getByRole("button", { name: "Download Markdown" })).toBeEnabled()
  // Give a stray download time to appear before asserting there is none.
  await popup.waitForTimeout(1000)
  expect(readdirSync(downloads)).toEqual([])
})

test("a page whose units are all Pending shows the prompt, and exporting what is translated finds nothing", async () => {
  const popup = await openPopupOver("all-pending")

  await popup.getByRole("button", { name: "Download Markdown" }).click()
  await expect(popup.getByText("Read Frog is still translating part of this page.")).toBeVisible()
  await popup.getByRole("button", { name: "Export what is translated" }).click()

  await expect(popup.getByRole("status")).toHaveText(
    "Nothing translated to export. Translate the page with Read Frog first.",
  )
  await popup.waitForTimeout(1000)
  expect(readdirSync(downloads)).toEqual([])
})

test("a page with nothing Pending exports without the prompt", async () => {
  const popup = await openPopupOver("bilingual")

  await popup.getByRole("button", { name: "Download Markdown" }).click()

  await expect(popup.getByRole("status")).toHaveText("Markdown downloaded. 2 of 2 units translated.")
  await expect(popup.getByText("Read Frog is still translating part of this page.")).toBeHidden()
})

test("a shortcut-triggered export on an Incomplete Page shows the same prompt", async () => {
  const worker = await serviceWorker()
  await worker.evaluate(async () => {
    const { chrome } = globalThis as unknown as {
      chrome: { storage: { session: { set(items: Record<string, unknown>): Promise<void> } } }
    }
    await chrome.storage.session.set({ pendingAction: "export-markdown" })
  })

  const popup = await openPopupOver("unit-states")

  await expect(popup.getByText("Read Frog is still translating part of this page.")).toBeVisible()
  await popup.waitForTimeout(1000)
  expect(readdirSync(downloads)).toEqual([])

  await popup.getByRole("button", { name: "Cancel" }).click()
  await expect(popup.getByRole("status")).toHaveText("Export cancelled.")
  expect(readdirSync(downloads)).toEqual([])
})

async function openPopupOver(fixture: string): Promise<Page> {
  const { port } = server.address() as AddressInfo
  const page = await context.newPage()
  await page.goto(`http://localhost:${port}/${fixture}`)

  // The popup cannot be opened from the toolbar here, so it runs as a background
  // tab of the same window; the fixture page stays the active tab it exports.
  const popup = await context.newPage()
  await keepRequestedFileNames(popup)
  await page.bringToFront()
  await popup.goto(`chrome-extension://${new URL((await serviceWorker()).url()).host}/popup.html`)
  return popup
}

async function serviceWorker(): Promise<Worker> {
  const existing = context.serviceWorkers()[0]
  if (existing) return existing
  return context.waitForEvent("serviceworker")
}

// Any download behavior Playwright or DevTools sets replaces the file name the
// extension asked for with a random one, so Chrome's own download handling is
// restored and pointed at a fresh folder through the profile's preferences.
async function keepRequestedFileNames(page: Page): Promise<void> {
  const session = await context.newCDPSession(page)
  await session.send("Browser.setDownloadBehavior", { behavior: "default" })
}

function profileSavingDownloadsTo(folder: string): string {
  const profile = mkdtempSync(join(tmpdir(), "read-frog-export-incomplete-profile-"))
  mkdirSync(join(profile, "Default"))
  writeFileSync(
    join(profile, "Default", "Preferences"),
    JSON.stringify({ download: { default_directory: folder, prompt_for_download: false } }),
  )
  return profile
}
