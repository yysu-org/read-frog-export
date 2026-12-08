import {
  loadSettings,
  saveSettings,
  type ExportScope,
  type ExportSettings,
  type Layout,
  type SyncStorageArea,
} from "../export/settings"

export interface SettingsPageDeps {
  message: (key: string) => string
  storage: SyncStorageArea
}

export async function initSettingsPage(doc: Document, deps: SettingsPageDeps): Promise<void> {
  const form = doc.querySelector<HTMLFormElement>("#settings")!
  const status = doc.querySelector<HTMLElement>("#status")!

  for (const element of doc.querySelectorAll<HTMLElement>("[data-i18n]")) {
    element.textContent = deps.message(element.dataset.i18n!)
  }

  const settings = await loadSettings(deps.storage)
  form.querySelector<HTMLInputElement>('[name="vaultName"]')!.value = settings.vaultName
  form.querySelector<HTMLInputElement>('[name="folderPath"]')!.value = settings.folderPath
  form.querySelector<HTMLInputElement>(`[name="layout"][value="${settings.layout}"]`)!.checked = true
  form.querySelector<HTMLInputElement>(`[name="exportScope"][value="${settings.exportScope}"]`)!.checked = true

  form.addEventListener("submit", (event) => event.preventDefault())

  // Saves run one after another so the last change is the one that stays. Only the
  // changed setting is written, so a Layout chosen in the popup meanwhile is kept.
  let saving = Promise.resolve()
  form.addEventListener("change", (event) => {
    const name = (event.target as HTMLInputElement).name as keyof ExportSettings
    const value = formSettings(form)[name]
    saving = saving
      .then(async () => saveSettings(deps.storage, { ...(await loadSettings(deps.storage)), [name]: value }))
      .then(
        () => {
          status.textContent = deps.message("settingsSaved")
        },
        (error: unknown) => {
          console.error(error)
          status.textContent = deps.message("settingsSaveFailed")
        },
      )
  })
}

function formSettings(form: HTMLFormElement): ExportSettings {
  const data = new FormData(form)
  return {
    vaultName: String(data.get("vaultName") ?? "").trim(),
    folderPath: String(data.get("folderPath") ?? "").trim(),
    layout: data.get("layout") as Layout,
    exportScope: data.get("exportScope") as ExportScope,
  }
}
