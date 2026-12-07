import { browser } from "wxt/browser"
import { initSettingsPage } from "../../settings-page/controller"

const message = (key: string) =>
  browser.i18n.getMessage(key as Parameters<typeof browser.i18n.getMessage>[0])

void initSettingsPage(document, { message, storage: browser.storage.sync })
