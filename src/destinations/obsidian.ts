import type { ExportResult } from "../export/export-page"
import type { ExportSettings } from "../export/settings"

export class ObsidianOpenError extends Error {
  constructor(cause: unknown) {
    super("Could not open Obsidian", { cause })
    this.name = "ObsidianOpenError"
  }
}

export interface ObsidianDeps {
  writeClipboard: (text: string) => Promise<void>
  openUri: (uri: string) => Promise<void> | void
}

export function hasObsidianVault(settings: Pick<ExportSettings, "vaultName">): boolean {
  return settings.vaultName.trim().length > 0
}

export interface ObsidianUriOptions {
  vaultName: string
  folderPath: string
  fileName: string
}

export function buildObsidianUri(options: ObsidianUriOptions): string {
  const vault = options.vaultName.trim()
  if (!vault) {
    throw new Error("Obsidian vault name is required")
  }
  const folder = normalizeFolderPath(options.folderPath)
  const target = folder
    ? `file=${encodeURIComponent(`${folder}/${options.fileName}`)}`
    : `name=${encodeURIComponent(options.fileName)}`
  return `obsidian://new?vault=${encodeURIComponent(vault)}&${target}&clipboard=true`
}

export async function saveToObsidian(
  result: Pick<ExportResult, "markdown" | "fileName">,
  settings: Pick<ExportSettings, "vaultName" | "folderPath">,
  deps: ObsidianDeps,
): Promise<void> {
  const uri = await copyNoteForObsidian(result, settings, deps)
  await openObsidianUri(uri, deps)
}

// Writes the note to the clipboard and returns the URI that creates it.
export async function copyNoteForObsidian(
  result: Pick<ExportResult, "markdown" | "fileName">,
  settings: Pick<ExportSettings, "vaultName" | "folderPath">,
  deps: Pick<ObsidianDeps, "writeClipboard">,
): Promise<string> {
  const uri = buildObsidianUri({
    vaultName: settings.vaultName,
    folderPath: settings.folderPath,
    fileName: result.fileName,
  })
  await deps.writeClipboard(result.markdown)
  return uri
}

export async function openObsidianUri(uri: string, deps: Pick<ObsidianDeps, "openUri">): Promise<void> {
  try {
    await deps.openUri(uri)
  } catch (error) {
    throw new ObsidianOpenError(error)
  }
}

function normalizeFolderPath(folderPath: string): string {
  return folderPath
    .trim()
    .replace(/\\/g, "/")
    .replace(/^\/+|\/+$/g, "")
    .replace(/\/{2,}/g, "/")
}
