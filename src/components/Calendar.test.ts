import { HtmlCommand } from "@effect/ui/html"
import { HtmlLocator, HtmlScene } from "@effect/ui/html/testing"
import { Locator } from "@effect/ui/testing"
import { Effect } from "effect"
import { assert, describe, expect, it } from "vitest"
import {
  addDays,
  addMonths,
  addYears,
  Calendar,
  CalendarDayRef,
  CalendarEvents,
  compareDates,
  endOfWeek,
  isInRange,
  monthGrid,
  startOfWeek,
  todayIso
} from "./Calendar.ts"

const names = {
  "2026-11-02": "Monday, November 2, 2026",
  "2026-11-30": "Monday, November 30, 2026",
  "2026-12-01": "Tuesday, December 1, 2026",
  "2026-12-02": "Wednesday, December 2, 2026",
  "2026-12-03": "Thursday, December 3, 2026",
  "2026-12-04": "Friday, December 4, 2026",
  "2026-12-05": "Saturday, December 5, 2026",
  "2026-12-06": "Sunday, December 6, 2026",
  "2026-12-07": "Monday, December 7, 2026",
  "2026-12-08": "Tuesday, December 8, 2026",
  "2026-12-09": "Wednesday, December 9, 2026",
  "2026-12-10": "Thursday, December 10, 2026",
  "2026-12-11": "Friday, December 11, 2026",
  "2026-12-20": "Sunday, December 20, 2026",
  "2027-01-02": "Saturday, January 2, 2027",
  "2027-03-15": "Monday, March 15, 2027",
  "2027-12-02": "Thursday, December 2, 2027"
}

const day = (date: keyof typeof names) => HtmlLocator.role("button", { name: names[date] })

const heading = (name: string) => HtmlLocator.role("heading", { name })

const focusOn = (date: string) => ({ pending }: { pending: ReadonlyArray<unknown> }) =>
  assert.deepStrictEqual(
    pending.map((p) => (p as { readonly command: { readonly args: { readonly ref: { readonly key: string } } } }).command.args.ref.key),
    [CalendarDayRef.at(date).key]
  )

const props = {
  id: "cal",
  label: "Choose a date",
  value: ["2026-12-02"],
  today: "2026-12-02"
}

describe("Calendar helpers", () => {
  it("adds days across months and years", () => {
    expect(addDays("2026-12-31", 1)).toBe("2027-01-01")
    expect(addDays("2026-03-01", -1)).toBe("2026-02-28")
    expect(addDays("2028-03-01", -1)).toBe("2028-02-29")
    expect(addDays("2026-12-02", 7)).toBe("2026-12-09")
  })

  it("adds months clamping the day to the month's length", () => {
    expect(addMonths("2026-01-31", 1)).toBe("2026-02-28")
    expect(addMonths("2028-01-31", 1)).toBe("2028-02-29")
    expect(addMonths("2026-03-31", -1)).toBe("2026-02-28")
    expect(addMonths("2026-12-02", 1)).toBe("2027-01-02")
    expect(addMonths("2026-01-15", -1)).toBe("2025-12-15")
    expect(addMonths("2026-12-02", 12)).toBe("2027-12-02")
  })

  it("adds years, clamping February 29", () => {
    expect(addYears("2028-02-29", 1)).toBe("2029-02-28")
    expect(addYears("2026-12-02", 1)).toBe("2027-12-02")
    expect(addYears("2026-12-02", -1)).toBe("2025-12-02")
  })

  it("finds the start and end of the week for both first days", () => {
    expect(startOfWeek("2026-12-02", 1)).toBe("2026-11-30")
    expect(endOfWeek("2026-12-02", 1)).toBe("2026-12-06")
    expect(startOfWeek("2026-12-02", 0)).toBe("2026-11-29")
    expect(endOfWeek("2026-12-02", 0)).toBe("2026-12-05")
    // A Monday is its own week start, and its Sunday end.
    expect(startOfWeek("2026-11-30", 1)).toBe("2026-11-30")
    expect(endOfWeek("2026-11-30", 1)).toBe("2026-12-06")
  })

  it("builds six weeks of seven days from the week that starts the month", () => {
    const monday = monthGrid("2026-12", 1)
    expect(monday).toHaveLength(6)
    monday.forEach((week) => expect(week).toHaveLength(7))
    expect(monday[0]![0]).toBe("2026-11-30")
    expect(monday[0]![6]).toBe("2026-12-06")
    expect(monday[5]![6]).toBe("2027-01-10")
    const sunday = monthGrid("2026-12", 0)
    expect(sunday[0]![0]).toBe("2026-11-29")
    expect(sunday[0]![6]).toBe("2026-12-05")
    // February in a leap year still takes six weeks, and starts on Monday.
    const leap = monthGrid("2028-02", 1)
    expect(leap[0]![0]).toBe("2028-01-31")
    expect(leap.flat()).toContain("2028-02-29")
    expect(leap[5]![6]).toBe("2028-03-12")
  })

  it("compares dates and checks a range", () => {
    expect(compareDates("2026-12-02", "2026-12-03")).toBe(-1)
    expect(compareDates("2026-12-03", "2026-12-03")).toBe(0)
    expect(compareDates("2026-12-04", "2026-12-03")).toBe(1)
    expect(isInRange("2026-12-02", "2026-12-01", "2026-12-03")).toBe(true)
    expect(isInRange("2026-12-01", "2026-12-01", "2026-12-03")).toBe(true)
    expect(isInRange("2026-12-04", "2026-12-01", "2026-12-03")).toBe(false)
    expect(isInRange("2026-12-02")).toBe(true)
    expect(isInRange("2026-12-02", "2026-12-03")).toBe(false)
  })

  it("knows today's local date", () => {
    const now = new Date()
    const local = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}-${String(now.getDate()).padStart(2, "0")}`
    expect(todayIso()).toBe(local)
    expect(todayIso()).toMatch(/^\d{4}-\d{2}-\d{2}$/)
  })
})

describe("Calendar", () => {
  it("is a grid named by its month, with the selected day selected and in the tab order", () =>
    Effect.gen(function*() {
      const s = yield* HtmlScene.make(Calendar, props)
      s.expect(HtmlLocator.role("grid", { name: "December 2026" })).toHaveCount(1)
        .expect(HtmlLocator.role("grid", { name: "December 2026" })).toHaveAttribute("aria-labelledby", "cal-heading")
        .expect(heading("December 2026")).toHaveAttribute("id", "cal-heading")
        .expect(HtmlLocator.role("group", { name: "Choose a date" })).toHaveCount(1)
        .expect(HtmlLocator.role("columnheader", { name: "Mon" })).toHaveCount(1)
        .expect(HtmlLocator.role("columnheader", { name: "Sun" })).toHaveCount(1)
        .expect(day("2026-12-02")).toHaveAttribute("tabindex", "0")
        .expect(day("2026-12-02")).toHaveAttribute("aria-current", "date")
        .expect(day("2026-12-03")).toHaveAttribute("tabindex", "-1")
        .expect(day("2026-12-03")).toHaveAttribute("aria-current", false)
        .expect(Locator.attr("aria-selected", "true")).toHaveCount(1)
    }).pipe(Effect.scoped, Effect.runSync))

  it("starts on the selected date's month, else today's", () =>
    Effect.gen(function*() {
      const selected = yield* HtmlScene.make(Calendar, { ...props, value: ["2026-12-20"] })
      selected.expect(heading("December 2026")).toHaveCount(1)
        .expect(day("2026-12-20")).toHaveAttribute("tabindex", "0")
        .expect(day("2026-12-02")).toHaveAttribute("tabindex", "-1")
        .expect(day("2026-12-02")).toHaveAttribute("aria-current", "date")
      const none = yield* HtmlScene.make(Calendar, { ...props, value: [], today: "2027-03-15" })
      none.expect(heading("March 2027")).toHaveCount(1)
        .expect(day("2027-03-15")).toHaveAttribute("tabindex", "0")
        .expect(day("2027-03-15")).toHaveAttribute("aria-current", "date")
    }).pipe(Effect.scoped, Effect.runSync))

  it("starts on Sunday when weekStartsOn is 0", () =>
    Effect.gen(function*() {
      const s = yield* HtmlScene.make(Calendar, { ...props, weekStartsOn: 0 })
      s.expect(HtmlLocator.role("columnheader", { name: "Sun" })).toHaveCount(1)
        .expect(Locator.attr("title", "Sunday")).toHaveCount(1)
        .expect(Locator.attr("title", "Monday")).toHaveCount(1)
    }).pipe(Effect.scoped, Effect.runSync))

  it("clicking a day selects it and it moves the tab stop", () =>
    Effect.gen(function*() {
      const s = yield* HtmlScene.make(Calendar, props)
      s.click(day("2026-12-05")).emitted(CalendarEvents.Changed({ value: ["2026-12-05"] })).expectNone()
        // The Model keeps the focus, so the tab stop follows the click without a Command.
        .expect(day("2026-12-05")).toHaveAttribute("tabindex", "0")
        .expect(day("2026-12-02")).toHaveAttribute("tabindex", "-1")
    }).pipe(Effect.scoped, Effect.runSync))

  it("clicking the selected day again keeps it and sends nothing", () =>
    Effect.gen(function*() {
      const s = yield* HtmlScene.make(Calendar, props)
      s.click(day("2026-12-02")).expectNone()
    }).pipe(Effect.scoped, Effect.runSync))

  it("clicking a day of an adjacent month selects it and shows its month", () =>
    Effect.gen(function*() {
      const s = yield* HtmlScene.make(Calendar, props)
      s.click(day("2026-11-30")).emitted(CalendarEvents.Changed({ value: ["2026-11-30"] }))
        .expect(heading("November 2026")).toHaveCount(1)
        .expect(day("2026-11-30")).toHaveAttribute("tabindex", "0")
    }).pipe(Effect.scoped, Effect.runSync))

  it("toggles days in multiple mode", () =>
    Effect.gen(function*() {
      const multiple = { ...props, mode: "multiple" as const }
      const added = yield* HtmlScene.make(Calendar, multiple)
      added.click(day("2026-12-05")).emitted(CalendarEvents.Changed({ value: ["2026-12-02", "2026-12-05"] }))
      const removed = yield* HtmlScene.make(Calendar, multiple)
      removed.click(day("2026-12-02")).emitted(CalendarEvents.Changed({ value: [] }))
    }).pipe(Effect.scoped, Effect.runSync))

  it("two presses pick a range, sorted, and a third starts a new one", () =>
    Effect.gen(function*() {
      const range = { ...props, mode: "range" as const, value: [] }
      const s = yield* HtmlScene.make(Calendar, range)
      s.click(day("2026-12-08")).emitted(CalendarEvents.Changed({ value: ["2026-12-08"] }))
        .click(day("2026-12-04")).emitted(CalendarEvents.Changed({ value: ["2026-12-04", "2026-12-08"] }))
        .click(day("2026-12-10")).emitted(CalendarEvents.Changed({ value: ["2026-12-10"] }))
    }).pipe(Effect.scoped, Effect.runSync))

  it("Escape cancels an unfinished range, and is left alone otherwise", () =>
    Effect.gen(function*() {
      const range = { ...props, mode: "range" as const, value: [] }
      const s = yield* HtmlScene.make(Calendar, range)
      s.keydown(day("2026-12-02"), "Escape").expectIgnored()
        .click(day("2026-12-08")).emitted(CalendarEvents.Changed({ value: ["2026-12-08"] }))
        .keydown(day("2026-12-08"), "Escape").emitted(CalendarEvents.Changed({ value: [] }))
        .keydown(day("2026-12-08"), "Escape").expectIgnored()
    }).pipe(Effect.scoped, Effect.runSync))

  it("arrows move a day or a week and move focus", () =>
    Effect.gen(function*() {
      const s = yield* HtmlScene.make(Calendar, props)
      s.keydown(day("2026-12-02"), "ArrowRight")
        .check(focusOn("2026-12-03"))
        .resolve(HtmlCommand.Focus, { found: true })
        .keydown(day("2026-12-02"), "ArrowLeft")
        .check(focusOn("2026-12-01"))
        .resolve(HtmlCommand.Focus, { found: true })
        .keydown(day("2026-12-02"), "ArrowDown")
        .check(focusOn("2026-12-09"))
        .resolve(HtmlCommand.Focus, { found: true })
        .keydown(day("2026-12-02"), "ArrowUp")
        .check(focusOn("2026-11-25"))
        .resolve(HtmlCommand.Focus, { found: true })
    }).pipe(Effect.scoped, Effect.runSync))

  it("Home and End go to the week's first and last day", () =>
    Effect.gen(function*() {
      const s = yield* HtmlScene.make(Calendar, props)
      s.keydown(day("2026-12-02"), "Home")
        .check(focusOn("2026-11-30"))
        .resolve(HtmlCommand.Focus, { found: true })
        .keydown(day("2026-12-02"), "End")
        .check(focusOn("2026-12-06"))
        .resolve(HtmlCommand.Focus, { found: true })
    }).pipe(Effect.scoped, Effect.runSync))

  it("PageUp and PageDown change the month, and with Shift the year", () =>
    Effect.gen(function*() {
      const s = yield* HtmlScene.make(Calendar, props)
      s.keydown(day("2026-12-02"), "PageDown")
        .check(focusOn("2027-01-02"))
        .resolve(HtmlCommand.Focus, { found: true })
        .expect(heading("January 2027")).toHaveCount(1)
        .keydown(day("2027-01-02"), "PageUp")
        .check(focusOn("2026-12-02"))
        .resolve(HtmlCommand.Focus, { found: true })
        .expect(heading("December 2026")).toHaveCount(1)
        .keydown(day("2026-12-02"), "PageDown", { shift: true })
        .check(focusOn("2027-12-02"))
        .resolve(HtmlCommand.Focus, { found: true })
        .expect(heading("December 2027")).toHaveCount(1)
    }).pipe(Effect.scoped, Effect.runSync))

  it("clamps the keys to min and max", () =>
    Effect.gen(function*() {
      const s = yield* HtmlScene.make(Calendar, {
        ...props,
        min: "2026-12-02",
        max: "2026-12-10"
      })
      s.keydown(day("2026-12-02"), "ArrowLeft").expectNone()
        .keydown(day("2026-12-02"), "PageDown")
        .check(focusOn("2026-12-10"))
        .resolve(HtmlCommand.Focus, { found: true })
        .expect(heading("December 2026")).toHaveCount(1)
        .keydown(day("2026-12-10"), "ArrowRight").expectNone()
    }).pipe(Effect.scoped, Effect.runSync))

  it("marks disabled and out-of-range days, and won't pick them", () =>
    Effect.gen(function*() {
      const s = yield* HtmlScene.make(Calendar, {
        ...props,
        min: "2026-12-01",
        max: "2026-12-10",
        disabledDates: ["2026-12-08"]
      })
      s.expect(day("2026-12-08")).toHaveAttribute("aria-disabled", "true")
        .expect(day("2026-12-11")).toHaveAttribute("aria-disabled", "true")
        .expect(day("2026-11-30")).toHaveAttribute("aria-disabled", "true")
        .expect(day("2026-12-09")).toHaveAttribute("aria-disabled", false)
        .click(day("2026-12-08")).expectNone()
        .click(day("2026-12-11")).expectNone()
        // A disabled day can still receive focus from the keyboard.
        .keydown(day("2026-12-07"), "ArrowRight")
        .check(focusOn("2026-12-08"))
        .resolve(HtmlCommand.Focus, { found: true })
    }).pipe(Effect.scoped, Effect.runSync))

  it("disables Previous at the min month and Next at the max month", () =>
    Effect.gen(function*() {
      const previous = yield* HtmlScene.make(Calendar, { ...props, min: "2026-12-01" })
      previous.expect(HtmlLocator.role("button", { name: "Previous month" })).toBeDisabled()
        .expect(HtmlLocator.role("button", { name: "Next month" })).toBeDisabled(false)
      const next = yield* HtmlScene.make(Calendar, { ...props, max: "2026-12-31" })
      next.expect(HtmlLocator.role("button", { name: "Next month" })).toBeDisabled()
        .expect(HtmlLocator.role("button", { name: "Previous month" })).toBeDisabled(false)
    }).pipe(Effect.scoped, Effect.runSync))

  it("Previous and Next change the month and move the tab stop with it", () =>
    Effect.gen(function*() {
      const s = yield* HtmlScene.make(Calendar, props)
      s.click(HtmlLocator.role("button", { name: "Previous month" }))
        .expectNone()
        .expect(heading("November 2026")).toHaveCount(1)
        .expect(day("2026-11-02")).toHaveAttribute("tabindex", "0")
        .expect(day("2026-12-02")).toHaveAttribute("tabindex", "-1")
        .click(HtmlLocator.role("button", { name: "Next month" }))
        .expectNone()
        .expect(heading("December 2026")).toHaveCount(1)
        .expect(day("2026-12-02")).toHaveAttribute("tabindex", "0")
    }).pipe(Effect.scoped, Effect.runSync))

  it("selects the days inside a range and marks the middle ones", () =>
    Effect.gen(function*() {
      const s = yield* HtmlScene.make(Calendar, {
        ...props,
        mode: "range",
        value: ["2026-12-08", "2026-12-12"]
      })
      s.expect(Locator.attr("aria-selected", "true")).toHaveCount(5)
        .expect(Locator.attr("class", /ui-calendar-cell is-range-middle/)).toHaveCount(3)
        .expect(day("2026-12-07")).toHaveAttribute("aria-selected", false)
    }).pipe(Effect.scoped, Effect.runSync))

  it("leaves other keys and modified arrows to the browser", () =>
    Effect.gen(function*() {
      const s = yield* HtmlScene.make(Calendar, props)
      s.keydown(day("2026-12-02"), "Enter").expectIgnored()
        .keydown(day("2026-12-02"), "a").expectIgnored()
        .keydown(day("2026-12-02"), "ArrowRight", { ctrl: true }).expectIgnored()
        .keydown(day("2026-12-02"), "ArrowRight", { alt: true }).expectIgnored()
    }).pipe(Effect.scoped, Effect.runSync))

  it("autoFocus focuses the day with the tab stop when it mounts", () =>
    Effect.gen(function*() {
      const s = yield* HtmlScene.make(Calendar, { ...props, value: ["2026-12-20"], autoFocus: true })
      s.check(({ pending }) =>
        assert.deepStrictEqual(
          pending.map((entry) => (entry.command.args as { readonly ref: { readonly key: string } }).ref.key),
          [CalendarDayRef.at("2026-12-20").key]
        )
      ).resolve(HtmlCommand.Focus, { found: true })
    }).pipe(Effect.scoped, Effect.runSync))
})
