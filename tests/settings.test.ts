import { describe, expect, it } from "vitest"
import { loadSettings, saveSettings, type SyncStorageArea } from "../src/export/settings"

function createFakeSyncArea(initial: Record<string, unknown> = {}): SyncStorageArea & {
  raw: Record<string, unknown>
} {
  const raw: Record<string, unknown> = { ...initial }
  return {
    raw,
    async get(key) {
      return key in raw ? { [key]: structuredClone(raw[key]) } : {}
    },
    async set(items) {
      Object.assign(raw, structuredClone(items))
    },
  }
}

describe("loadSettings", () => {
  it("applies the defaults before the user has opened the settings page", async () => {
    await expect(loadSettings(createFakeSyncArea())).resolves.toEqual({
      vaultName: "",
      folderPath: "",
      layout: "original-quoted",
      exportScope: "article",
    })
  })
})

describe("saveSettings", () => {
  it("keeps saved settings for the next load", async () => {
    const area = createFakeSyncArea()
    const saved = {
      vaultName: "Reading",
      folderPath: "Clippings/Read Frog",
      layout: "original-folded",
      exportScope: "whole-page",
    } as const

    await saveSettings(area, saved)

    await expect(loadSettings(area)).resolves.toEqual(saved)
  })
})

describe("loadSettings with unusable stored values", () => {
  it("falls back to the default for each value that is missing or not recognised", async () => {
    const area = createFakeSyncArea({
      settings: { vaultName: "Reading", folderPath: 42, layout: "side-by-side" },
    })

    await expect(loadSettings(area)).resolves.toEqual({
      vaultName: "Reading",
      folderPath: "",
      layout: "original-quoted",
      exportScope: "article",
    })
  })
})
