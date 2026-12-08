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
  downloads = mkdtempSync(join(tmpdir(), "read-frog-export-scroll-downloads-"))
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

const confirmation = "This scrolls through the whole page so Read Frog translates all of it, which may use your paid translation quota."

test("waiting for translation scrolls the page until Read Frog has translated it, then exports and restores the scroll position", async () => {
  const { page, popup } = await openPopupScrolledTo("translates-on-scroll", 300)

  await popup.getByRole("button", { name: "Download Markdown" }).click()
  await popup.getByRole("button", { name: "Wait for translation to finish" }).click()
  await expect(popup.getByText(confirmation)).toBeVisible()
  expect(await page.evaluate(() => window.scrollY)).toBe(300)
  await popup.getByRole("button", { name: "Scroll and export" }).click()

  await expect(popup.getByRole("status")).toHaveText("Markdown downloaded. 4 of 4 units translated.", { timeout: 20_000 })
  const markdown = readFileSync(join(downloads, readdirSync(downloads)[0]!), "utf8")
  for (const translation of ["第一段。", "第二段。", "第三段。", "最後一段。"]) expect(markdown).toContain(translation)
  expect(await page.evaluate(() => window.scrollY)).toBe(300)
})

test("translating the whole page is offered on a complete page, and asks for confirmation every time", async () => {
  const { popup } = await openPopupScrolledTo("bilingual", 0)
  const translateWholePage = popup.getByRole("button", { name: "Translate the whole page, then export" })

  await translateWholePage.click()
  await expect(popup.getByText(confirmation)).toBeVisible()
  await popup.getByRole("button", { name: "Cancel" }).click()
  await expect(popup.getByRole("status")).toHaveText("Export cancelled.")

  await translateWholePage.click()
  await expect(popup.getByText(confirmation)).toBeVisible()
  await popup.getByRole("button", { name: "Scroll and export" }).click()
  await expect(popup.getByRole("status")).toHaveText("Markdown downloaded. 2 of 2 units translated.", { timeout: 20_000 })
  // Chrome may finish writing the file after the popup reports it, which would leak it into the next test.
  await expect.poll(() => readdirSync(downloads)).toEqual([expect.stringMatching(/\.md$/)])
})

test("after 60 seconds the Completion Scroll reports what is still Pending, and cancelling produces no file", async () => {
  test.setTimeout(120_000)
  const { page, popup } = await openPopupScrolledTo("all-pending", 0)

  await popup.getByRole("button", { name: "Download Markdown" }).click()
  await popup.getByRole("button", { name: "Wait for translation to finish" }).click()
  await popup.getByRole("button", { name: "Scroll and export" }).click()

  await expect(popup.getByText("Read Frog is still translating 2 units after 60 seconds.")).toBeVisible({ timeout: 75_000 })
  await expect(popup.getByRole("button", { name: "Export anyway" })).toBeVisible()
  await popup.getByRole("button", { name: "Cancel" }).click()

  await expect(popup.getByRole("status")).toHaveText("Export cancelled.")
  await popup.waitForTimeout(1000)
  expect(readdirSync(downloads)).toEqual([])
  expect(await page.evaluate(() => window.scrollY)).toBe(0)
})

async function openPopupScrolledTo(fixture: string, scrollY: number): Promise<{ page: Page; popup: Page }> {
  const { port } = server.address() as AddressInfo
  const page = await context.newPage()
  await page.goto(`http://localhost:${port}/${fixture}`)
  await page.evaluate((top) => window.scrollTo(0, top), scrollY)

  // The popup cannot be opened from the toolbar here, so it runs as a background
  // tab of the same window; the fixture page stays the active tab it exports.
  const popup = await context.newPage()
  await keepRequestedFileNames(popup)
  await page.bringToFront()
  await popup.goto(`chrome-extension://${new URL((await serviceWorker()).url()).host}/popup.html`)
  return { page, popup }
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
  const profile = mkdtempSync(join(tmpdir(), "read-frog-export-scroll-profile-"))
  mkdirSync(join(profile, "Default"))
  writeFileSync(
    join(profile, "Default", "Preferences"),
    JSON.stringify({ download: { default_directory: folder, prompt_for_download: false } }),
  )
  return profile
}
