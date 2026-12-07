export interface ScrollPosition {
  left: number
  top: number
}

// The live page as a Completion Scroll sees it. Scrolling is the only change it
// makes to the page (ADR 0001).
export interface ScrollablePage {
  scrollPosition(): ScrollPosition
  scrollTo(position: ScrollPosition): void
  viewportHeight(): number
  pageHeight(): number
  pendingCount(): number
}

export interface ScrollClock {
  now(): number
  sleep(ms: number): Promise<void>
}

export interface CompletionScrollResult {
  timedOut: boolean
  pending: number
}

export const COMPLETION_SCROLL_LIMIT_MS = 60_000

// Read Frog translates a unit once its IntersectionObserver reports it in view,
// which needs a rendered frame at each position.
const STEP_PAUSE_MS = 300
// Read Frog shows a unit as Pending only after an asynchronous config read, and
// lazily loaded content can still extend the page, so the bottom must stay
// quiet this long before the scroll is complete.
const SETTLE_MS = 1000

export async function completionScroll(page: ScrollablePage, clock: ScrollClock): Promise<CompletionScrollResult> {
  const original = page.scrollPosition()
  try {
    return await scrollUntilComplete(page, clock, original.left)
  } finally {
    page.scrollTo(original)
  }
}

async function scrollUntilComplete(
  page: ScrollablePage,
  clock: ScrollClock,
  left: number,
): Promise<CompletionScrollResult> {
  const deadline = clock.now() + COMPLETION_SCROLL_LIMIT_MS
  let quietSince: number | null = null
  while (clock.now() < deadline) {
    if (!atBottom(page)) {
      quietSince = null
      page.scrollTo({ left, top: page.scrollPosition().top + page.viewportHeight() })
    } else if (page.pendingCount() > 0) {
      quietSince = null
    } else {
      quietSince ??= clock.now()
      if (clock.now() - quietSince >= SETTLE_MS) return { timedOut: false, pending: 0 }
    }
    await clock.sleep(Math.min(STEP_PAUSE_MS, deadline - clock.now()))
  }
  return { timedOut: true, pending: page.pendingCount() }
}

function atBottom(page: ScrollablePage): boolean {
  return page.scrollPosition().top + page.viewportHeight() >= page.pageHeight() - 1
}
