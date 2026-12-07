import { defineUnlistedScript } from "wxt/utils/define-unlisted-script"
import { completionScroll, liveScrollablePage, systemClock } from "../completion-scroll/completion-scroll"
import { findTranslationUnits } from "../export/extraction"

// Injected into the active tab when the reader confirms a Completion Scroll.
// Pending units are counted on the whole page: Read Frog keeps adding wrappers
// while the scroll runs, and the Export Scope is only decided at export time.
export default defineUnlistedScript(() =>
  completionScroll(
    liveScrollablePage(
      window,
      () => findTranslationUnits(document).filter((unit) => unit.state === "pending").length,
    ),
    systemClock,
  ),
)
