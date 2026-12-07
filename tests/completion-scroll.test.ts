import { describe, expect, it } from "vitest"
import { completionScroll, type ScrollablePage, type ScrollClock } from "../src/completion-scroll/completion-scroll"

const VIEWPORT = 1000

// A page whose Read Frog starts translating a unit once it enters the viewport,
// shows it Pending for `translateMs`, then Translated. A unit with
// translateMs: Infinity stays Pending forever.
interface FakeUnit {
  top: number
  translateMs: number
  // Delay between the unit entering the viewport and Read Frog showing it as
  // Pending, the way its IntersectionObserver callback and config read lag.
  startDelayMs?: number
}

function fakePage(options: { height: number; units: FakeUnit[]; start?: number }) {
  let now = 0
  const height = options.height
  let position = { left: 0, top: options.start ?? 0 }
  const seenAt = new Map<FakeUnit, number>()
  const scrolledTo: number[] = []

  function noticeVisibleUnits() {
    for (const unit of options.units) {
      if (!seenAt.has(unit) && unit.top >= position.top && unit.top < position.top + VIEWPORT) {
        seenAt.set(unit, now)
      }
    }
  }
  noticeVisibleUnits()

  const stateOf = (unit: FakeUnit): "untranslated" | "pending" | "translated" => {
    const seen = seenAt.get(unit)
    if (seen === undefined) return "untranslated"
    const startedAt = seen + (unit.startDelayMs ?? 0)
    if (now < startedAt) return "untranslated"
    return now < startedAt + unit.translateMs ? "pending" : "translated"
  }

  const page: ScrollablePage = {
    scrollPosition: () => ({ ...position }),
    scrollTo(next) {
      position = { left: next.left, top: Math.max(0, Math.min(next.top, height - VIEWPORT)) }
      scrolledTo.push(position.top)
    },
    viewportHeight: () => VIEWPORT,
    pageHeight: () => height,
    pendingCount: () => options.units.filter((unit) => stateOf(unit) === "pending").length,
  }
  const clock: ScrollClock = {
    now: () => now,
    // Like an IntersectionObserver, Read Frog only notices what is in view
    // once the page gets to run, not in the middle of a scroll.
    async sleep(ms) {
      noticeVisibleUnits()
      now += ms
    },
  }
  return {
    page,
    clock,
    elapsed: () => now,
    position: () => position,
    scrolledTo,
    states: () => options.units.map(stateOf),
  }
}

describe("Completion Scroll", () => {
  it("also translates the part of the page above where the reader stopped", async () => {
    const units = [
      { top: 100, translateMs: 2000 },
      { top: 4500, translateMs: 2000 },
    ]
    const fake = fakePage({ height: 5000, units, start: 3500 })

    const result = await completionScroll(fake.page, fake.clock)

    expect(result).toEqual({ timedOut: false, pending: 0 })
    expect(fake.states()).toEqual(["translated", "translated"])
    expect(fake.position()).toEqual({ left: 0, top: 3500 })
  })

  it("scrolls to the bottom so every unit gets translated, then reports nothing Pending", async () => {
    const units = [
      { top: 100, translateMs: 2000 },
      { top: 2500, translateMs: 2000 },
      { top: 4900, translateMs: 2000 },
    ]
    const fake = fakePage({ height: 5000, units })

    const result = await completionScroll(fake.page, fake.clock)

    expect(result).toEqual({ timedOut: false, pending: 0 })
    expect(fake.states()).toEqual(["translated", "translated", "translated"])
    expect(Math.max(...fake.scrolledTo)).toBe(4000)
  })

  it("stops after 60 seconds and reports how many units are still Pending", async () => {
    const fake = fakePage({
      height: 3000,
      units: [
        { top: 100, translateMs: Infinity },
        { top: 1500, translateMs: 1000 },
        { top: 2900, translateMs: Infinity },
      ],
    })

    const result = await completionScroll(fake.page, fake.clock)

    expect(result).toEqual({ timedOut: true, pending: 2 })
    expect(fake.elapsed()).toBeGreaterThanOrEqual(60_000)
    expect(fake.elapsed()).toBeLessThanOrEqual(61_000)
  })

  it.each([
    ["finishing", 1000],
    ["timing out", Infinity],
  ])("returns the reader to the original scroll position after %s", async (_, translateMs) => {
    const fake = fakePage({ height: 6000, start: 1234, units: [{ top: 5900, translateMs }] })

    await completionScroll(fake.page, fake.clock)

    expect(fake.position()).toEqual({ left: 0, top: 1234 })
  })

  it("returns the reader to the original scroll position when reading the page fails", async () => {
    const fake = fakePage({ height: 6000, start: 1234, units: [] })
    fake.page.pendingCount = () => {
      throw new Error("page changed")
    }

    await expect(completionScroll(fake.page, fake.clock)).rejects.toThrow("page changed")

    expect(fake.position()).toEqual({ left: 0, top: 1234 })
  })

  it("does not finish before Read Frog has started on the units it just scrolled into view", async () => {
    const units = [{ top: 4900, translateMs: 3000, startDelayMs: 500 }]
    const fake = fakePage({ height: 5000, units })

    const result = await completionScroll(fake.page, fake.clock)

    expect(result).toEqual({ timedOut: false, pending: 0 })
    expect(fake.states()).toEqual(["translated"])
  })

  it("treats a page that stops scrolling short of its height as its bottom", async () => {
    const fake = fakePage({ height: 5000, units: [{ top: 100, translateMs: 1000 }] })
    const scrollTo = fake.page.scrollTo
    fake.page.scrollTo = (position) => scrollTo({ ...position, top: Math.min(position.top, 2000) })

    const result = await completionScroll(fake.page, fake.clock)

    expect(result).toEqual({ timedOut: false, pending: 0 })
    expect(fake.elapsed()).toBeLessThan(10_000)
  })
})
