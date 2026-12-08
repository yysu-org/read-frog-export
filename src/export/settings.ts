export type Layout = "original-quoted" | "original-omitted" | "original-folded" | "translation-omitted"

export type ExportScope = "article" | "whole-page"

export interface ExportSettings {
  // No vault when empty.
  vaultName: string
  folderPath: string
  layout: Layout
  exportScope: ExportScope
}

export const DEFAULT_SETTINGS: ExportSettings = {
  vaultName: "",
  folderPath: "",
  layout: "original-quoted",
  exportScope: "article",
}

export interface SyncStorageArea {
  get(keys: string): Promise<Record<string, unknown>>
  set(items: Record<string, unknown>): Promise<void>
}

const SETTINGS_KEY = "settings"

export const LAYOUTS: readonly Layout[] = [
  "original-quoted",
  "original-omitted",
  "original-folded",
  "translation-omitted",
]
const EXPORT_SCOPES: readonly ExportScope[] = ["article", "whole-page"]

export async function loadSettings(area: SyncStorageArea): Promise<ExportSettings> {
  const stored = (await area.get(SETTINGS_KEY))[SETTINGS_KEY]
  const values = (typeof stored === "object" && stored !== null ? stored : {}) as Record<string, unknown>
  const text = (value: unknown, fallback: string) => (typeof value === "string" ? value : fallback)
  const oneOf = <T extends string>(options: readonly T[], value: unknown, fallback: T) =>
    options.includes(value as T) ? (value as T) : fallback
  return {
    vaultName: text(values.vaultName, DEFAULT_SETTINGS.vaultName),
    folderPath: text(values.folderPath, DEFAULT_SETTINGS.folderPath),
    layout: oneOf(LAYOUTS, values.layout, DEFAULT_SETTINGS.layout),
    exportScope: oneOf(EXPORT_SCOPES, values.exportScope, DEFAULT_SETTINGS.exportScope),
  }
}

export async function saveSettings(area: SyncStorageArea, settings: ExportSettings): Promise<void> {
  await area.set({ [SETTINGS_KEY]: settings })
}
