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
  // A page can stop scrolling short of its reported height, for example when
  // the document itself does not scroll.
  let stuck = false
  // Read Frog only translates units it has seen, and the reader may have
  // landed partway down the page.
  page.scrollTo({ left, top: 0 })
  await clock.sleep(STEP_PAUSE_MS)
  while (clock.now() < deadline) {
    if (!stuck && !atBottom(page)) {
      quietSince = null
      const before = page.scrollPosition().top
      page.scrollTo({ left, top: before + page.viewportHeight() })
      stuck = page.scrollPosition().top <= before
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

export function liveScrollablePage(view: Window, pendingCount: () => number): ScrollablePage {
  return {
    scrollPosition: () => ({ left: view.scrollX, top: view.scrollY }),
    // "instant" overrides a page's smooth scroll-behavior, so the position can
    // be read back straight away.
    scrollTo: ({ left, top }) => view.scrollTo({ left, top, behavior: "instant" }),
    viewportHeight: () => view.innerHeight,
    pageHeight: () => (view.document.scrollingElement ?? view.document.documentElement).scrollHeight,
    pendingCount,
  }
}

export const systemClock: ScrollClock = {
  now: () => Date.now(),
  sleep: (ms) => new Promise((resolve) => setTimeout(resolve, ms)),
}
