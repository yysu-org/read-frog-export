import { browser } from "wxt/browser"
import { defineBackground } from "wxt/utils/define-background"
import { createSessionPendingActionStore, handleCommand } from "../commands/pending-action"

export default defineBackground(() => {
  const store = createSessionPendingActionStore(browser.storage.session)

  browser.commands.onCommand.addListener((command) => {
    void handleCommand(command, {
      store,
      openPopup: () => browser.action.openPopup(),
    }).catch((error) => {
      console.error(error)
    })
  })
})
