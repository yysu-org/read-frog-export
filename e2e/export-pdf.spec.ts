import { mkdtempSync, readFileSync } from "node:fs"
import { createServer, type Server } from "node:http"
import type { AddressInfo } from "node:net"
import { tmpdir } from "node:os"
import { join } from "node:path"
import { chromium, expect, test, type BrowserContext, type Page, type Worker } from "@playwright/test"

const extensionPath = join(import.meta.dirname, "..", ".output", "chrome-mv3-e2e")
const fixture = readFileSync(join(import.meta.dirname, "..", "tests", "fixtures", "structured.html"))

let server: Server
let context: BrowserContext

test.beforeAll(async () => {
  server = createServer((_request, response) => {
    response.writeHead(200, { "content-type": "text/html; charset=utf-8" })
    response.end(fixture)
  })
  await new Promise<void>((resolve) => server.listen(0, "localhost", resolve))
  context = await chromium.launchPersistentContext(mkdtempSync(join(tmpdir(), "read-frog-export-pdf-")), {
    channel: "chromium",
    args: [`--disable-extensions-except=${extensionPath}`, `--load-extension=${extensionPath}`],
  })
  // The print dialog cannot be driven here, so each page records its calls instead.
  await context.addInitScript(() => {
    const record = globalThis as unknown as { printCalls: number; print: () => void }
    record.printCalls = 0
    record.print = () => {
      record.printCalls += 1
    }
  })
})

test.afterAll(async () => {
  await context?.close()
  server?.close()
})

test("registers a PDF export command with no default shortcut", async () => {
  const worker = await serviceWorker()

  const commands = await worker.evaluate(async () => {
    const { chrome } = globalThis as unknown as {
      chrome: { commands: { getAll(): Promise<{ name?: string; description?: string; shortcut?: string }[]> } }
    }
    return chrome.commands.getAll()
  })

  expect(commands).toContainEqual({ name: "export-pdf", description: "Export PDF", shortcut: "" })
})

test("Export PDF opens the bilingual print page and the print dialog", async () => {
  const { popup } = await openPopupBeside(await openFixture())

  const [printPage] = await Promise.all([
    context.waitForEvent("page"),
    popup.getByRole("button", { name: "Export PDF" }).click(),
  ])

  await expectPrintPage(printPage)
  await expect(popup.getByRole("status")).toHaveText("Print page opened. 18 of 18 units translated.")
})

// The popup closes when the print page opens, so the print page repeats its summary.
test("the print page shows the export summary on screen but not in the PDF", async () => {
  const { popup } = await openPopupBeside(await openFixture())

  const [printPage] = await Promise.all([
    context.waitForEvent("page"),
    popup.getByRole("button", { name: "Export PDF" }).click(),
  ])

  const summary = printPage.locator(".export-summary")
  await expect(summary).toHaveText("18 of 18 units translated.")
  await expect(summary).toBeVisible()
  await printPage.emulateMedia({ media: "print" })
  await expect(summary).toBeHidden()
})

test("the PDF command's pending action runs the PDF export when the popup opens", async () => {
  const page = await openFixture()
  const worker = await serviceWorker()
  await worker.evaluate(async () => {
    const { chrome } = globalThis as unknown as {
      chrome: { storage: { session: { set(items: Record<string, unknown>): Promise<void> } } }
    }
    await chrome.storage.session.set({ pendingAction: "export-pdf" })
  })

  const printPageOpened = context.waitForEvent("page", (opened) => opened.url().endsWith("/print.html"))
  const { popup } = await openPopupBeside(page)

  await expectPrintPage(await printPageOpened)
  await expect(popup.getByRole("status")).toHaveText("Print page opened. 18 of 18 units translated.")
})

async function expectPrintPage(printPage: Page): Promise<void> {
  await expect(printPage).toHaveTitle("狐狸如何狩獵")
  await expect.poll(() => printPage.evaluate(() => (globalThis as unknown as { printCalls: number }).printCalls)).toBe(1)

  const paragraph = printPage.locator("main > p").first()
  const original = paragraph.locator(".original")
  const translation = paragraph.locator(".translation")
  await expect(original).toHaveText("Foxes hunt with their ears and great patience.")
  await expect(translation).toHaveText("狐狸用*耳朵*和極大的耐心狩獵。")

  const originalBox = (await original.boundingBox())!
  const translationBox = (await translation.boundingBox())!
  expect(originalBox.y + originalBox.height).toBeLessThanOrEqual(translationBox.y)

  const style = (locator: typeof original, property: string) =>
    locator.evaluate((element, name) => getComputedStyle(element).getPropertyValue(name), property)
  expect(parseFloat(await style(original, "font-size"))).toBeLessThan(parseFloat(await style(translation, "font-size")))
  expect(await style(original, "color")).toBe("rgb(102, 102, 102)")
  expect(await style(translation, "color")).toBe("rgb(0, 0, 0)")

  for (const selector of ["main > p", "main > pre"]) {
    expect(await style(printPage.locator(selector).first(), "break-inside")).toBe("avoid")
  }
  for (const selector of ["main > p .translation", "main > pre"]) {
    expect(await style(printPage.locator(selector).first(), "font-family")).toMatch(/Noto Sans (Mono )?CJK TC/)
  }

  await expect(printPage.locator("main h2")).toHaveText(["Hearing聽覺", "Comparison比較"])
  await expect(printPage.locator("main > ol > li")).toHaveCount(2)
  await expect(printPage.locator("main > blockquote p")).toHaveText("The fox knows many things.狐狸知道很多事。")
  await expect(printPage.locator("main > pre")).toContainText('listen("<snow>")')
  await expect(printPage.locator("main img")).toHaveAttribute("src", /\/images\/fox\.jpg$/)
  await expect(printPage.locator("main table tr")).toHaveCount(3)
}

async function openFixture(): Promise<Page> {
  const { port } = server.address() as AddressInfo
  const page = await context.newPage()
  await page.goto(`http://localhost:${port}/how-foxes-hunt`)
  return page
}

// The popup cannot be opened from the toolbar here, so it runs as a background
// tab of the same window; the fixture page stays the active tab it exports.
async function openPopupBeside(page: Page): Promise<{ popup: Page }> {
  const extensionId = new URL((await serviceWorker()).url()).host
  const popup = await context.newPage()
  await page.bringToFront()
  await popup.goto(`chrome-extension://${extensionId}/popup.html`)
  return { popup }
}

async function serviceWorker(): Promise<Worker> {
  const existing = context.serviceWorkers()[0]
  if (existing) return existing
  return context.waitForEvent("serviceworker")
}
