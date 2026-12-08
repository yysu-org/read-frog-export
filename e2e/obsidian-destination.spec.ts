import { existsSync, mkdirSync, mkdtempSync, readFileSync, writeFileSync } from "node:fs"
import { createServer, type Server } from "node:http"
import type { AddressInfo } from "node:net"
import { tmpdir } from "node:os"
import { join } from "node:path"
import { chromium, expect, test, type BrowserContext } from "@playwright/test"

const extensionPath = join(import.meta.dirname, "..", ".output", "chrome-mv3-e2e")
const fixture = readFileSync(join(import.meta.dirname, "..", "tests", "fixtures", "bilingual.html"))

let server: Server
let context: BrowserContext
let extId: string
let protocolLog: string

test.beforeAll(async () => {
  server = createServer((_request, response) => {
    response.writeHead(200, { "content-type": "text/html; charset=utf-8" })
    response.end(fixture)
  })
  await new Promise<void>((resolve) => server.listen(0, "localhost", resolve))

  const tempDir = mkdtempSync(join(tmpdir(), "read-frog-export-obsidian-"))
  protocolLog = join(tempDir, "uris.log")
  const binDir = join(tempDir, "bin")
  mkdirSync(binDir, { recursive: true })
  writeFileSync(
    join(binDir, "xdg-open"),
    `#!/bin/sh\necho "$1" >> "${protocolLog}"\n`,
    { mode: 0o755 },
  )
  writeFileSync(
    join(binDir, "xdg-settings"),
    `#!/bin/sh\nif [ "$1" = "get" ]; then echo "obsidian.desktop"; fi\n`,
    { mode: 0o755 },
  )

  const profile = join(tempDir, "profile")
  mkdirSync(profile, { recursive: true })
  const env = { ...process.env, PATH: `${binDir}:${process.env.PATH ?? ""}` }

  // First launch discovers the unpacked extension's ID so we can pre-approve
  // the obsidian:// protocol handler for its origin in Chrome Preferences.
  const probe = await chromium.launchPersistentContext(profile, {
    channel: "chromium",
    env,
    args: [`--disable-extensions-except=${extensionPath}`, `--load-extension=${extensionPath}`],
  })
  const sw = probe.serviceWorkers()[0] ?? (await probe.waitForEvent("serviceworker"))
  extId = new URL(sw.url()).host
  await probe.close()

  const prefsPath = join(profile, "Default", "Preferences")
  const prefs = JSON.parse(readFileSync(prefsPath, "utf8")) as Record<string, unknown>
  prefs.protocol_handler = {
    allowed_origin_protocol_pairs: {
      [`chrome-extension://${extId}`]: { obsidian: true },
    },
  }
  writeFileSync(prefsPath, JSON.stringify(prefs))

  context = await chromium.launchPersistentContext(profile, {
    channel: "chromium",
    env,
    args: [`--disable-extensions-except=${extensionPath}`, `--load-extension=${extensionPath}`],
  })
})

test.afterAll(async () => {
  await context?.close()
  server?.close()
})

test("Save to Obsidian copies Markdown to the clipboard and opens the Obsidian URI", async () => {
  const settings = await context.newPage()
  await settings.goto(`chrome-extension://${extId}/options.html`)
  await settings.getByLabel("Obsidian vault name").fill("My Vault")
  await settings.getByLabel("Folder in the vault").fill("Clippings/Read Frog")
  await settings.getByLabel("Folder in the vault").blur()
  await expect(settings.getByRole("status")).toHaveText("Settings saved.")
  await settings.close()

  const { port } = server.address() as AddressInfo
  const page = await context.newPage()
  await page.goto(`http://localhost:${port}/fox-and-dog`)

  const popup = await context.newPage()
  await popup.goto(`chrome-extension://${extId}/popup.html`)
  await expect(popup.getByRole("button", { name: "Save to Obsidian" })).toBeVisible()
  await page.bringToFront()

  await popup.getByRole("button", { name: "Save to Obsidian" }).click()

  await expect(popup.getByRole("status")).toHaveText(
    "Opening Obsidian. Your clipboard now holds the note. 2 of 2 units translated.",
  )

  await expect
    .poll(() => readProtocolUris())
    .toEqual([
      expect.stringMatching(
        /^obsidian:\/\/new\?vault=My%20Vault&file=Clippings%2FRead%20Frog%2F\d{4}-\d{2}-\d{2}%20%E7%8B%90%E7%8B%B8%E8%88%87%E7%8B%97&clipboard=true$/,
      ),
    ])

  const [uri] = readProtocolUris()
  expect(uri).not.toContain("overwrite=")
  expect(uri).not.toContain("append=")
  expect(uri).not.toContain("content=")

  await context.grantPermissions(["clipboard-read"], { origin: `http://localhost:${port}` })
  await page.bringToFront()
  const clipboardText = await page.evaluate(() => navigator.clipboard.readText())
  expect(clipboardText).toContain('title: "狐狸與狗"')
  expect(clipboardText).toContain(
    "> The quick brown fox jumps over the lazy dog.\n\n敏捷的棕色狐狸跳過了懶狗。",
  )

  // Exporting the same page a second time sends another non-overwriting URI.
  await page.bringToFront()
  await popup.getByRole("button", { name: "Save to Obsidian" }).click()
  await expect.poll(() => readProtocolUris()).toHaveLength(2)

  // Clearing the vault name returns the first button to "Download Markdown".
  const resetSettings = await context.newPage()
  await resetSettings.goto(`chrome-extension://${extId}/options.html`)
  await resetSettings.getByLabel("Obsidian vault name").fill("")
  await resetSettings.getByLabel("Obsidian vault name").blur()
  await expect(resetSettings.getByRole("status")).toHaveText("Settings saved.")
  await resetSettings.close()

  const popupAfterClear = await context.newPage()
  await popupAfterClear.goto(`chrome-extension://${extId}/popup.html`)
  await expect(popupAfterClear.getByRole("button", { name: "Download Markdown" })).toBeVisible()
})

test("a shortcut-started Save to Obsidian copies the note and offers an Open in Obsidian button", async () => {
  const settings = await context.newPage()
  await settings.goto(`chrome-extension://${extId}/options.html`)
  await settings.getByLabel("Obsidian vault name").fill("My Vault")
  await settings.getByLabel("Folder in the vault").fill("")
  await settings.getByLabel("Folder in the vault").blur()
  await expect(settings.getByRole("status")).toHaveText("Settings saved.")
  await settings.close()

  const { port } = server.address() as AddressInfo
  const page = await context.newPage()
  await page.goto(`http://localhost:${port}/fox-and-dog`)

  // Queue the pending action the way the keyboard command does, then open the
  // popup without any click, so it has no user activation.
  const worker = context.serviceWorkers()[0] ?? (await context.waitForEvent("serviceworker"))
  await worker.evaluate(async () => {
    const { chrome } = globalThis as unknown as {
      chrome: { storage: { session: { set(items: Record<string, unknown>): Promise<void> } } }
    }
    await chrome.storage.session.set({ pendingAction: "export-markdown" })
  })
  const urisBefore = readProtocolUris().length
  const popup = await context.newPage()
  await page.bringToFront()
  await popup.goto(`chrome-extension://${extId}/popup.html`)

  await expect(popup.getByRole("status")).toHaveText(
    "Your clipboard now holds the note. Click Open in Obsidian to create it. 2 of 2 units translated.",
  )
  const openButton = popup.getByRole("button", { name: "Open in Obsidian" })
  await expect(openButton).toBeVisible()
  expect(readProtocolUris()).toHaveLength(urisBefore)

  await context.grantPermissions(["clipboard-read"], { origin: `http://localhost:${port}` })
  await page.bringToFront()
  expect(await page.evaluate(() => navigator.clipboard.readText())).toContain('title: "狐狸與狗"')

  await openButton.click()
  await expect
    .poll(() => readProtocolUris().slice(urisBefore))
    .toEqual([
      expect.stringMatching(
        /^obsidian:\/\/new\?vault=My%20Vault&name=\d{4}-\d{2}-\d{2}%20%E7%8B%90%E7%8B%B8%E8%88%87%E7%8B%97&clipboard=true$/,
      ),
    ])
  await expect(popup.getByRole("status")).toHaveText(
    "Opening Obsidian. Your clipboard now holds the note. 2 of 2 units translated.",
  )
  await expect(openButton).toBeHidden()
})

function readProtocolUris(): string[] {
  if (!existsSync(protocolLog)) return []
  return readFileSync(protocolLog, "utf8")
    .split("\n")
    .map((line) => line.trim())
    .filter(Boolean)
}
