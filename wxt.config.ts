import { defineConfig } from "wxt"

export default defineConfig({
  srcDir: "src",
  imports: false,
  manifest: ({ mode }) => ({
    name: "__MSG_extName__",
    description: "__MSG_extDescription__",
    default_locale: "en",
    permissions: ["activeTab", "scripting", "storage", "clipboardWrite", "downloads"],
    // The e2e build alone can reach the localhost fixture page: Playwright cannot
    // grant activeTab by clicking the toolbar button.
    ...(mode === "e2e" ? { host_permissions: ["http://localhost/*"] } : {}),
  }),
})
