import { defineUnlistedScript } from "wxt/utils/define-unlisted-script"
import { exportPage } from "../export/export-page"
import { DEFAULT_SETTINGS } from "../export/settings"

// Injected into the active tab only when the user triggers an Export; the
// returned ExportResult is handed back to the popup by scripting.executeScript.
export default defineUnlistedScript(() => exportPage(document, DEFAULT_SETTINGS, new Date()))
