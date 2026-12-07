import { defineConfig } from "wxt"
import { MARKDOWN_EXPORT_COMMAND, PDF_EXPORT_COMMAND } from "./src/commands/pending-action"

export default defineConfig({
  srcDir: "src",
  imports: false,
  manifest: ({ mode }) => ({
    name: "__MSG_extName__",
    description: "__MSG_extDescription__",
    default_locale: "en",
    permissions: ["activeTab", "scripting", "storage", "clipboardWrite", "downloads"],
    commands: {
      [MARKDOWN_EXPORT_COMMAND]: {
        suggested_key: {
          default: "Alt+Shift+E",
        },
        description: "__MSG_commandExportMarkdown__",
      },
      // No default shortcut: users assign their own.
      [PDF_EXPORT_COMMAND]: {
        description: "__MSG_commandExportPdf__",
      },
    },
    // The e2e build alone can reach the localhost fixture page: Playwright cannot
    // grant activeTab by clicking the toolbar button.
    ...(mode === "e2e" ? { host_permissions: ["http://localhost/*"] } : {}),
  }),
})
