import { readFileSync } from "node:fs"
import { join } from "node:path"
import { JSDOM } from "jsdom"
import { describe, expect, it, vi } from "vitest"
import {
  createSessionPendingActionStore,
  handleCommand,
  MARKDOWN_EXPORT_COMMAND,
  type PendingAction,
  type PendingActionStore,
  type SessionStorageArea,
} from "../src/commands/pending-action"
import { initPopup } from "../src/popup/controller"

function createMemoryStore(): PendingActionStore {
  let pending: PendingAction | null = null
  return {
    async set(action) {
      pending = action
    },
    async consume() {
      const action = pending
      pending = null
      return action
    },
    async clear() {
      pending = null
    },
  }
}

describe("handleCommand", () => {
  it("records a pending Markdown export and opens the popup", async () => {
    const store = createMemoryStore()
    const openPopup = vi.fn(async () => {})

    const handled = await handleCommand(MARKDOWN_EXPORT_COMMAND, { store, openPopup })

    expect(handled).toBe(true)
    expect(openPopup).toHaveBeenCalledTimes(1)
    await expect(store.consume()).resolves.toBe(MARKDOWN_EXPORT_COMMAND)
  })

  it("ignores unknown commands without opening the popup", async () => {
    const store = createMemoryStore()
    const openPopup = vi.fn(async () => {})

    const handled = await handleCommand("unknown-command", { store, openPopup })

    expect(handled).toBe(false)
    expect(openPopup).not.toHaveBeenCalled()
    await expect(store.consume()).resolves.toBeNull()
  })

  it("opens the popup synchronously before the storage write resolves", async () => {
    let resolveWrite!: () => void
    const writePromise = new Promise<void>((resolve) => {
      resolveWrite = resolve
    })
    const events: string[] = []
    const store: PendingActionStore = {
      set() {
        events.push("store.set")
        return writePromise
      },
      async consume() {
        return null
      },
      async clear() {},
    }
    const openPopup = vi.fn(async () => {
      events.push("openPopup")
    })

    const promise = handleCommand(MARKDOWN_EXPORT_COMMAND, { store, openPopup })

    expect(events).toEqual(["store.set", "openPopup"])
    resolveWrite()
    await promise
  })

  it("clears the pending action when opening the popup fails", async () => {
    const store = createMemoryStore()
    const openPopup = vi.fn(async () => {
      throw new Error("Could not find an active browser window")
    })

    await expect(handleCommand(MARKDOWN_EXPORT_COMMAND, { store, openPopup })).rejects.toThrow(
      "Could not find an active browser window",
    )
    await expect(store.consume()).resolves.toBeNull()
  })
})

function createFakeStorageArea(): SessionStorageArea & { raw: Record<string, unknown> } {
  const raw: Record<string, unknown> = {}
  return {
    raw,
    async get(key) {
      return key in raw ? { [key]: raw[key] } : {}
    },
    async set(items) {
      Object.assign(raw, items)
    },
    async remove(key) {
      delete raw[key]
    },
  }
}

describe("createSessionPendingActionStore", () => {
  it("consumes a stored pending action once and returns null afterwards", async () => {
    const area = createFakeStorageArea()
    const store = createSessionPendingActionStore(area)

    await store.set(MARKDOWN_EXPORT_COMMAND)

    await expect(store.consume()).resolves.toBe(MARKDOWN_EXPORT_COMMAND)
    await expect(store.consume()).resolves.toBeNull()
  })

  it("returns null and clears invalid values found in storage", async () => {
    const area = createFakeStorageArea()
    const store = createSessionPendingActionStore(area)
    await area.set({ pendingAction: "something-unexpected" })

    await expect(store.consume()).resolves.toBeNull()
    expect(area.raw).toEqual({})
  })

  it("clears a stored pending action", async () => {
    const area = createFakeStorageArea()
    const store = createSessionPendingActionStore(area)

    await store.set(MARKDOWN_EXPORT_COMMAND)
    await store.clear()

    await expect(store.consume()).resolves.toBeNull()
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

describe("popup pending action on load", () => {
  it("runs Markdown export on load when triggered by the keyboard command and matches button click", async () => {
    const store = createMemoryStore()
    const shortcutDoc = createPopupDocument()
    const shortcutExport = vi.fn(async () => SUMMARY)

    await handleCommand(MARKDOWN_EXPORT_COMMAND, {
      store,
      openPopup: async () => {
        await initPopup(shortcutDoc, {
          message: getMessage,
          exportMarkdown: shortcutExport,
          exportPdf: async () => ({ counts: { translated: 0, total: 0 }, originalUnavailable: false }),
          pendingActions: store,
        })
      },
    })

    const clickDoc = createPopupDocument()
    const clickExport = vi.fn(async () => SUMMARY)
    await initPopup(clickDoc, {
      message: getMessage,
      exportMarkdown: clickExport,
      exportPdf: async () => ({ counts: { translated: 0, total: 0 }, originalUnavailable: false }),
      pendingActions: createMemoryStore(),
    })
    clickDoc.querySelector<HTMLButtonElement>("#export-markdown")!.click()
    await vi.waitFor(() => {
      expect(clickDoc.querySelector("#status")!.textContent).toBe("Markdown downloaded. 2 of 2 units translated.")
    })

    expect(shortcutExport).toHaveBeenCalledTimes(1)
    expect(shortcutDoc.querySelector("#status")!.textContent).toBe(
      clickDoc.querySelector("#status")!.textContent,
    )
    expect(shortcutDoc.querySelector<HTMLButtonElement>("#export-markdown")!.disabled).toBe(false)
  })

  it("shows the same error message as clicking the button when the shortcut export fails", async () => {
    const store = createMemoryStore()
    const errorSpy = vi.spyOn(console, "error").mockImplementation(() => {})
    const shortcutDoc = createPopupDocument()

    try {
      await handleCommand(MARKDOWN_EXPORT_COMMAND, {
        store,
        openPopup: async () => {
          await initPopup(shortcutDoc, {
            message: getMessage,
            exportMarkdown: async () => {
              throw new Error("No active tab")
            },
            exportPdf: async () => ({ counts: { translated: 0, total: 0 }, originalUnavailable: false }),
            pendingActions: store,
          })
        },
      })

      expect(shortcutDoc.querySelector("#status")!.textContent).toBe(
        "The export failed. Reload the page and try again.",
      )
      expect(shortcutDoc.querySelector<HTMLButtonElement>("#export-markdown")!.disabled).toBe(false)
    } finally {
      errorSpy.mockRestore()
    }
  })

  it("does not run export on load when opened manually or on a second open after a shortcut", async () => {
    const store = createMemoryStore()
    const firstExport = vi.fn(async () => SUMMARY)

    await handleCommand(MARKDOWN_EXPORT_COMMAND, {
      store,
      openPopup: async () => {
        await initPopup(createPopupDocument(), {
          message: getMessage,
          exportMarkdown: firstExport,
          exportPdf: async () => ({ counts: { translated: 0, total: 0 }, originalUnavailable: false }),
          pendingActions: store,
        })
      },
    })

    const secondDoc = createPopupDocument()
    const secondExport = vi.fn(async () => SUMMARY)
    await initPopup(secondDoc, {
      message: getMessage,
      exportMarkdown: secondExport,
      exportPdf: async () => ({ counts: { translated: 0, total: 0 }, originalUnavailable: false }),
      pendingActions: store,
    })

    expect(firstExport).toHaveBeenCalledTimes(1)
    expect(secondExport).not.toHaveBeenCalled()
    expect(secondDoc.querySelector("#status")!.textContent).toBe("")
  })
})
