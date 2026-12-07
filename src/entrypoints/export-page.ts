import { browser } from "wxt/browser"
import { defineUnlistedScript } from "wxt/utils/define-unlisted-script"
import { exportPage } from "../export/export-page"
import { loadSettings } from "../export/settings"

// Injected into the active tab only when the user triggers an Export; the
// returned ExportResult is handed back to the popup by scripting.executeScript.
export default defineUnlistedScript(async () =>
  exportPage(document, await loadSettings(browser.storage.sync), new Date()),
)
