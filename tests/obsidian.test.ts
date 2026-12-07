import { readFileSync } from "node:fs"
import { join } from "node:path"
import { JSDOM } from "jsdom"
import { describe, expect, it, vi } from "vitest"
import type { PendingActionStore } from "../src/commands/pending-action"
import {
  buildObsidianUri,
  copyNoteForObsidian,
  hasObsidianVault,
  ObsidianOpenError,
  openObsidianUri,
} from "../src/destinations/obsidian"
import { initPopup } from "../src/popup/controller"

describe("hasObsidianVault", () => {
  it("returns true when a vault name is configured and false when empty or whitespace", () => {
    expect(hasObsidianVault({ vaultName: "Reading" })).toBe(true)
    expect(hasObsidianVault({ vaultName: "" })).toBe(false)
    expect(hasObsidianVault({ vaultName: "   " })).toBe(false)
  })
})

describe("buildObsidianUri", () => {
  it("builds a non-overwriting obsidian://new URI using the clipboard in the configured vault and folder", () => {
    const uri = buildObsidianUri({
      vaultName: "My Vault",
      folderPath: "Clippings/Read Frog",
      fileName: "2026-12-07 狐狸與狗",
    })

    expect(uri).toBe(
      "obsidian://new?vault=My%20Vault&file=Clippings%2FRead%20Frog%2F2026-12-07%20%E7%8B%90%E7%8B%B8%E8%88%87%E7%8B%97&clipboard=true",
    )
    expect(uri).not.toContain("overwrite=")
    expect(uri).not.toContain("append=")
    expect(uri).not.toContain("content=")
    expect(uri).not.toContain("+")
  })

  it("uses name instead of file when no folder is configured", () => {
    const uri = buildObsidianUri({
      vaultName: "Reading",
      folderPath: "",
      fileName: "2026-12-07 Article",
    })

    expect(uri).toBe("obsidian://new?vault=Reading&name=2026-12-07%20Article&clipboard=true")
  })

  it("normalizes leading, trailing, repeated, and Windows slashes in folderPath", () => {
    const uri = buildObsidianUri({
      vaultName: "Reading",
      folderPath: "  /Clippings\\\\Read Frog// ",
      fileName: "2026-12-07 Note",
    })

    expect(uri).toBe(
      "obsidian://new?vault=Reading&file=Clippings%2FRead%20Frog%2F2026-12-07%20Note&clipboard=true",
    )
  })

  it("throws when vaultName is blank", () => {
    expect(() =>
      buildObsidianUri({ vaultName: "   ", folderPath: "Clippings", fileName: "2026-12-07 Note" }),
    ).toThrow("Obsidian vault name is required")
  })
})

describe("copyNoteForObsidian and openObsidianUri", () => {
  it("writes the full Markdown to the clipboard before opening the Obsidian URI, even for very long articles", async () => {
    const events: string[] = []
    let clipboard = ""
    let openedUri = ""
    const longMarkdown = `# Long Article\n\n${"敏捷的棕色狐狸跳過了懶狗。\n\n".repeat(10_000)}`

    const uri = await copyNoteForObsidian(
      { markdown: longMarkdown, fileName: "2026-12-07 Long Article" },
      { vaultName: "Reading", folderPath: "Articles" },
      {
        writeClipboard: async (text) => {
          events.push("clipboard")
          clipboard = text
        },
      },
    )
    await openObsidianUri(uri, {
      openUri: async (uri) => {
        events.push("open")
        openedUri = uri
      },
    })

    expect(events).toEqual(["clipboard", "open"])
    expect(clipboard).toBe(longMarkdown)
    expect(openedUri).toBe(
      "obsidian://new?vault=Reading&file=Articles%2F2026-12-07%20Long%20Article&clipboard=true",
    )
    expect(openedUri.length).toBeLessThan(200)
  })

  it("keeps the note on the clipboard and throws ObsidianOpenError when opening Obsidian fails", async () => {
    let clipboard = ""
    const markdown = "# Note\n\nContent"

    const uri = await copyNoteForObsidian(
      { markdown, fileName: "2026-12-07 Note" },
      { vaultName: "Reading", folderPath: "" },
      {
        writeClipboard: async (text) => {
          clipboard = text
        },
      },
    )
    await expect(
      openObsidianUri(uri, {
        openUri: async () => {
          throw new Error("Protocol handler unavailable")
        },
      }),
    ).rejects.toBeInstanceOf(ObsidianOpenError)

    expect(clipboard).toBe(markdown)
  })

  it("rejects without a URI to open when writing to the clipboard fails", async () => {
    await expect(
      copyNoteForObsidian(
        { markdown: "# Note", fileName: "2026-12-07 Note" },
        { vaultName: "Reading", folderPath: "" },
        {
          writeClipboard: async () => {
            throw new Error("Clipboard permission denied")
          },
        },
      ),
    ).rejects.toThrow("Clipboard permission denied")
  })
})

const popupHtml = readFileSync(
  join(import.meta.dirname, "..", "src", "entrypoints", "popup", "index.html"),
  "utf8",
)
const enMessages = JSON.parse(
  readFileSync(
    join(import.meta.dirname, "..", "public", "_locales", "en", "messages.json"),
    "utf8",
  ),
) as Record<string, { message: string }>

function createPopupDocument(): Document {
  return new JSDOM(popupHtml).window.document
}

const SUMMARY = { counts: { translated: 2, total: 2 }, originalUnavailable: false }

function getMessage(key: string, substitutions: string[] = []): string {
  return (enMessages[key]?.message ?? "")
    .replace("$TRANSLATED$", substitutions[0] ?? "")
    .replace("$TOTAL$", substitutions[1] ?? "")
}

const emptyPendingActions: PendingActionStore = {
  async set() {},
  async consume() {
    return null
  },
  async clear() {},
}

describe("popup Obsidian destination", () => {
  it('labels the first button "Save to Obsidian" when a vault is configured and "Download Markdown" otherwise', async () => {
    const obsidianDoc = createPopupDocument()
    await initPopup(obsidianDoc, {
      message: getMessage,
      loadDestination: async () => "obsidian",
      exportMarkdown: async () => SUMMARY,
      exportPdf: async () => ({ counts: { translated: 0, total: 0 }, originalUnavailable: false }),
      pendingActions: emptyPendingActions,
    })
    expect(obsidianDoc.querySelector("#export-markdown")!.textContent).toBe("Save to Obsidian")

    const downloadDoc = createPopupDocument()
    await initPopup(downloadDoc, {
      message: getMessage,
      loadDestination: async () => "download",
      exportMarkdown: async () => SUMMARY,
      exportPdf: async () => ({ counts: { translated: 0, total: 0 }, originalUnavailable: false }),
      pendingActions: emptyPendingActions,
    })
    expect(downloadDoc.querySelector("#export-markdown")!.textContent).toBe("Download Markdown")
  })

  it("tells the user their clipboard now holds the note after saving to Obsidian", async () => {
    const doc = createPopupDocument()
    await initPopup(doc, {
      message: getMessage,
      loadDestination: async () => "obsidian",
      exportMarkdown: async () => SUMMARY,
      exportPdf: async () => ({ counts: { translated: 0, total: 0 }, originalUnavailable: false }),
      pendingActions: emptyPendingActions,
    })

    doc.querySelector<HTMLButtonElement>("#export-markdown")!.click()

    await vi.waitFor(() => {
      expect(doc.querySelector("#status")!.textContent).toBe(
        "Opening Obsidian. Your clipboard now holds the note. 2 of 2 units translated.",
      )
    })
  })

  it("tells the user the note stays on the clipboard when Obsidian fails to open", async () => {
    const doc = createPopupDocument()
    const errorSpy = vi.spyOn(console, "error").mockImplementation(() => {})

    try {
      await initPopup(doc, {
        message: getMessage,
        loadDestination: async () => "obsidian",
        exportMarkdown: async () => {
          throw new ObsidianOpenError(new Error("No handler"))
        },
        exportPdf: async () => ({ counts: { translated: 0, total: 0 }, originalUnavailable: false }),
        pendingActions: emptyPendingActions,
      })

      doc.querySelector<HTMLButtonElement>("#export-markdown")!.click()

      await vi.waitFor(() => {
        expect(doc.querySelector("#status")!.textContent).toBe(
          "Could not open Obsidian. Your clipboard still holds the note so you can paste it manually.",
        )
      })
    } finally {
      errorSpy.mockRestore()
    }
  })
})

function pendingMarkdownExport(): PendingActionStore {
  let pending: "export-markdown" | null = "export-markdown"
  return {
    async set() {},
    async consume() {
      const action = pending
      pending = null
      return action
    },
    async clear() {},
  }
}

describe("popup Obsidian destination without a click in the popup", () => {
  it("copies the note, then opens Obsidian only when the Open in Obsidian button is clicked", async () => {
    const doc = createPopupDocument()
    const openInObsidian = vi.fn(async () => {})

    await initPopup(doc, {
      message: getMessage,
      loadDestination: async () => "obsidian",
      exportMarkdown: async () => ({ ...SUMMARY, openInObsidian }),
      exportPdf: async () => ({ counts: { translated: 0, total: 0 }, originalUnavailable: false }),
      pendingActions: pendingMarkdownExport(),
    })

    const status = doc.querySelector("#status")!
    const openButton = doc.querySelector<HTMLButtonElement>("#open-in-obsidian")!
    expect(status.textContent).toBe(
      "Your clipboard now holds the note. Click Open in Obsidian to create it. 2 of 2 units translated.",
    )
    expect(openButton.hidden).toBe(false)
    expect(openButton.textContent).toBe("Open in Obsidian")
    expect(openInObsidian).not.toHaveBeenCalled()

    openButton.click()

    await vi.waitFor(() => {
      expect(status.textContent).toBe(
        "Opening Obsidian. Your clipboard now holds the note. 2 of 2 units translated.",
      )
    })
    expect(openInObsidian).toHaveBeenCalledTimes(1)
    expect(openButton.hidden).toBe(true)
  })

  it("tells the user the note stays on the clipboard when the Open in Obsidian button fails", async () => {
    const doc = createPopupDocument()
    const errorSpy = vi.spyOn(console, "error").mockImplementation(() => {})

    try {
      await initPopup(doc, {
        message: getMessage,
        loadDestination: async () => "obsidian",
        exportMarkdown: async () => ({
          ...SUMMARY,
          openInObsidian: async () => {
            throw new ObsidianOpenError(new Error("No handler"))
          },
        }),
        exportPdf: async () => ({ counts: { translated: 0, total: 0 }, originalUnavailable: false }),
        pendingActions: pendingMarkdownExport(),
      })

      doc.querySelector<HTMLButtonElement>("#open-in-obsidian")!.click()

      await vi.waitFor(() => {
        expect(doc.querySelector("#status")!.textContent).toBe(
          "Could not open Obsidian. Your clipboard still holds the note so you can paste it manually.",
        )
      })
    } finally {
      errorSpy.mockRestore()
    }
  })

  it("opens Obsidian straight away when the export is started by a click in the popup", async () => {
    const doc = createPopupDocument()
    const openInObsidian = vi.fn(async () => {})

    await initPopup(doc, {
      message: getMessage,
      loadDestination: async () => "obsidian",
      exportMarkdown: async () => ({ ...SUMMARY, openInObsidian }),
      exportPdf: async () => ({ counts: { translated: 0, total: 0 }, originalUnavailable: false }),
      pendingActions: emptyPendingActions,
    })

    doc.querySelector<HTMLButtonElement>("#export-markdown")!.click()

    await vi.waitFor(() => {
      expect(doc.querySelector("#status")!.textContent).toBe(
        "Opening Obsidian. Your clipboard now holds the note. 2 of 2 units translated.",
      )
    })
    expect(openInObsidian).toHaveBeenCalledTimes(1)
    expect(doc.querySelector<HTMLButtonElement>("#open-in-obsidian")!.hidden).toBe(true)
  })
})
