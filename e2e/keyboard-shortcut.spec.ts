import { mkdirSync, mkdtempSync, readdirSync, readFileSync, writeFileSync } from "node:fs"
import { createServer, type Server } from "node:http"
import type { AddressInfo } from "node:net"
import { tmpdir } from "node:os"
import { join } from "node:path"
import { chromium, expect, test, type BrowserContext, type Page, type Worker } from "@playwright/test"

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
  downloads = mkdtempSync(join(tmpdir(), "read-frog-export-shortcut-downloads-"))
  context = await chromium.launchPersistentContext(profileSavingDownloadsTo(downloads), {
    channel: "chromium",
    args: [`--disable-extensions-except=${extensionPath}`, `--load-extension=${extensionPath}`],
  })
})

test.afterAll(async () => {
  await context?.close()
  server?.close()
})

test("registers a Markdown export command with a default shortcut and no toolbar badge", async () => {
  const worker = await serviceWorker()

  const commands = await worker.evaluate(async () => {
    const { chrome } = globalThis as unknown as {
      chrome: {
        commands: {
          getAll(): Promise<{ name?: string; description?: string; shortcut?: string }[]>
        }
      }
    }
    return chrome.commands.getAll()
  })

  expect(commands).toContainEqual({
    name: "export-markdown",
    description: "Export Markdown",
    shortcut: "Alt+Shift+E",
  })

  const badgeText = await worker.evaluate(async () => {
    const { chrome } = globalThis as unknown as {
      chrome: { action: { getBadgeText(details: Record<string, never>): Promise<string> } }
    }
    return chrome.action.getBadgeText({})
  })
  expect(badgeText).toBe("")
})

test("runs Markdown export on popup load when a pending action is queued and consumes it", async () => {
  const { port } = server.address() as AddressInfo
  const page = await context.newPage()
  await page.goto(`http://localhost:${port}/fox-and-dog`)

  const worker = await serviceWorker()
  const extId = new URL(worker.url()).host

  // Queue the pending action in session storage (as the command handler does
  // before opening the popup). Verify nothing downloads until the popup opens.
  await worker.evaluate(async () => {
    const { chrome } = globalThis as unknown as {
      chrome: { storage: { session: { set(items: Record<string, unknown>): Promise<void> } } }
    }
    await chrome.storage.session.set({ pendingAction: "export-markdown" })
  })
  expect(readdirSync(downloads)).toEqual([])

  // Open the popup without clicking the button; keep the fixture tab active.
  const popup = await context.newPage()
  await keepRequestedFileNames(popup)
  await page.bringToFront()
  await popup.goto(`chrome-extension://${extId}/popup.html`)

  await expect
    .poll(() => readdirSync(downloads))
    .toEqual([expect.stringMatching(/^\d{4}-\d{2}-\d{2} 狐狸與狗\.md$/)])
  const [fileName] = readdirSync(downloads)
  const markdown = readFileSync(join(downloads, fileName!), "utf8")
  expect(markdown).toContain('title: "狐狸與狗"')
  expect(markdown).toContain("> The quick brown fox jumps over the lazy dog.\n\n敏捷的棕色狐狸跳過了懶狗。")
  await expect(popup.getByRole("status")).toHaveText("Markdown downloaded. 2 of 2 units translated.")

  // Opening the popup again must not re-run the consumed pending action.
  const secondPopup = await context.newPage()
  await page.bringToFront()
  await secondPopup.goto(`chrome-extension://${extId}/popup.html`)
  await expect(secondPopup.getByRole("button", { name: "Download Markdown" })).toBeVisible()
  await expect(secondPopup.locator("#status")).toHaveText("")
  expect(readdirSync(downloads)).toHaveLength(1)
})

async function serviceWorker(): Promise<Worker> {
  const existing = context.serviceWorkers()[0]
  if (existing) return existing
  return context.waitForEvent("serviceworker")
}

async function keepRequestedFileNames(page: Page): Promise<void> {
  const session = await context.newCDPSession(page)
  await session.send("Browser.setDownloadBehavior", { behavior: "default" })
}

function profileSavingDownloadsTo(folder: string): string {
  const profile = mkdtempSync(join(tmpdir(), "read-frog-export-shortcut-profile-"))
  mkdirSync(join(profile, "Default"))
  writeFileSync(
    join(profile, "Default", "Preferences"),
    JSON.stringify({ download: { default_directory: folder, prompt_for_download: false } }),
  )
  return profile
}
