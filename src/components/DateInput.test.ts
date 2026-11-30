import { HtmlCommand } from "@effect/ui/html"
import { HtmlLocator, HtmlScene } from "@effect/ui/html/testing"
import { Locator } from "@effect/ui/testing"
import { Effect } from "effect"
import { assert, describe, expect, it } from "vitest"
import {
  dateInputSegmentId,
  DateInputControl,
  DateInputControlEvents,
  DateInputSegmentRef,
  dateLayout,
  dateValue,
  daysInMonth,
  isLeapYear,
  stepPart,
  typeDigit
} from "./DateInput.ts"

const spin = (name: string) => HtmlLocator.role("spinbutton", { name })
const group = (name: string) => HtmlLocator.role("group", { name })
const focused = (part: "day" | "month" | "year") => DateInputSegmentRef.at(dateInputSegmentId("birthday", part)).key

const birthday = { id: "birthday", label: "Date of birth", value: "2026-12-25" }

describe("date helpers", () => {
  it("knows leap years and the days of each month", () => {
    expect(isLeapYear(2024)).toBe(true)
    expect(isLeapYear(2027)).toBe(false)
    expect(isLeapYear(1900)).toBe(false)
    expect(isLeapYear(2000)).toBe(true)
    expect(daysInMonth(2026, 2)).toBe(28)
    expect(daysInMonth(2028, 2)).toBe(29)
    expect(daysInMonth(2026, 4)).toBe(30)
    expect(daysInMonth(2026, 1)).toBe(31)
  })

  it("orders the parts and keeps the separators the locale writes", () => {
    const parts = (locale: string) =>
      dateLayout(locale).flatMap((entry) => entry.kind === "part" ? [entry.part] : [])
    expect(parts("en-US")).toEqual(["month", "day", "year"])
    expect(parts("es")).toEqual(["day", "month", "year"])
    expect(parts("de")).toEqual(["day", "month", "year"])
    expect(parts("ja-JP")).toEqual(["year", "month", "day"])
    expect(dateLayout("en-US")).toContainEqual({ kind: "literal", text: "/" })
    expect(dateLayout("de")).toContainEqual({ kind: "literal", text: "." })
  })

  it("fills a part digit by digit, moving on when it can take no more", () => {
    const month = { min: 1, max: 12, digits: 2 }
    expect(typeDigit("", "1", month)).toEqual({ typed: "1", value: 1, done: false })
    expect(typeDigit("1", "2", month)).toEqual({ typed: "12", value: 12, done: true })
    expect(typeDigit("", "4", month)).toEqual({ typed: "4", value: 4, done: true })

    const day = { min: 1, max: 31, digits: 2 }
    expect(typeDigit("", "4", day)).toEqual({ typed: "4", value: 4, done: true })
    expect(typeDigit("", "3", day)).toEqual({ typed: "3", value: 3, done: false })
    expect(typeDigit("3", "1", day)).toEqual({ typed: "31", value: 31, done: true })
    // A digit that can't follow starts the number over.
    expect(typeDigit("3", "2", day)).toEqual({ typed: "2", value: 2, done: false })

    const year = { min: 1, max: 9999, digits: 4 }
    expect(typeDigit("202", "6", year)).toEqual({ typed: "2026", value: 2026, done: true })

    const minute = { min: 0, max: 59, digits: 2 }
    expect(typeDigit("", "6", minute)).toEqual({ typed: "6", value: 6, done: true })
  })

  it("steps a part with wrapping, starting an empty one at the given value", () => {
    expect(stepPart("31", 1, 1, 31, 15)).toBe("1")
    expect(stepPart("1", -1, 1, 31, 15)).toBe("31")
    expect(stepPart("", 1, 1, 31, 30)).toBe("30")
    expect(stepPart("12", 3, 1, 12, 1)).toBe("3")
    expect(stepPart("55", 15, 0, 59, 0)).toBe("10")
  })

  it("reads and writes whole dates only", () => {
    expect(dateValue({ day: "25", month: "12", year: "2026" })).toBe("2026-12-25")
    expect(dateValue({ day: "", month: "12", year: "2026" })).toBe("")
    expect(dateValue({ day: "29", month: "2", year: "2027" })).toBe("")
    expect(dateValue({ day: "29", month: "2", year: "2028" })).toBe("2028-02-29")
  })
})

describe("DateInput", () => {
  it("is a named group with a spinbutton per part, each with its value and range", () =>
    Effect.gen(function*() {
      const s = yield* HtmlScene.make(DateInputControl, { ...birthday, description: "The day you were born." })
      s.expect(group("Date of birth")).toHaveCount(1)
        .expect(group("Date of birth")).toHaveAttribute("aria-describedby", "birthday-description")
        .expect(spin("Month")).toHaveAttribute("aria-valuenow", "12")
        .expect(spin("Month")).toHaveAttribute("aria-valuemin", "1")
        .expect(spin("Month")).toHaveAttribute("aria-valuemax", "12")
        .expect(spin("Month")).toHaveAttribute("aria-valuetext", "12")
        .expect(spin("Day")).toHaveAttribute("aria-valuenow", "25")
        .expect(spin("Day")).toHaveAttribute("aria-valuemax", "31")
        .expect(spin("Year")).toHaveAttribute("aria-valuenow", "2026")
        .expect(spin("Year")).toHaveAttribute("aria-valuemax", "9999")
        .expect(spin("Month")).toHaveAttribute("tabindex", "0")
    }).pipe(Effect.scoped, Effect.runSync))

  it("shows a placeholder in an empty part, and reads it as Empty", () =>
    Effect.gen(function*() {
      const s = yield* HtmlScene.make(DateInputControl, { id: "birthday", label: "Date of birth", value: "" })
      s.expect(spin("Month")).toHaveAttribute("aria-valuenow", false)
        .expect(spin("Month")).toHaveAttribute("aria-valuetext", "Empty")
        .expect(Locator.attr("id", dateInputSegmentId("birthday", "month"))).toHaveText("mm")
        .expect(Locator.attr("id", dateInputSegmentId("birthday", "day"))).toHaveText("dd")
        .expect(Locator.attr("id", dateInputSegmentId("birthday", "year"))).toHaveText("yyyy")
    }).pipe(Effect.scoped, Effect.runSync))

  it("gives February its 28 or 29 days, and a day max that follows the month and year", () =>
    Effect.gen(function*() {
      const leap = yield* HtmlScene.make(DateInputControl, {
        id: "birthday",
        label: "Date of birth",
        value: "2028-02-29"
      })
      leap.expect(spin("Day")).toHaveAttribute("aria-valuemax", "29")
      const plain = yield* HtmlScene.make(DateInputControl, {
        id: "birthday",
        label: "Date of birth",
        value: "2026-02-28"
      })
      plain.expect(spin("Day")).toHaveAttribute("aria-valuemax", "28")
    }).pipe(Effect.scoped, Effect.runSync))

  it("fills the parts in order, moves focus on, and reports the date once", () =>
    Effect.gen(function*() {
      const s = yield* HtmlScene.make(DateInputControl, {
        id: "birthday",
        label: "Date of birth",
        value: "",
        today: "2026-11-30"
      })
      s.keydown(spin("Month"), "1").keydown(spin("Month"), "2")
        .check(({ pending }) =>
          assert.deepStrictEqual(
            pending.map((entry) => (entry.command.args as { readonly ref: { readonly key: string } }).ref.key),
            [focused("day")]
          )
        )
        .resolve(HtmlCommand.Focus, { found: true })
        .keydown(spin("Day"), "2")
        .keydown(spin("Day"), "5")
        .resolve(HtmlCommand.Focus, { found: true })
        .keydown(spin("Year"), "2").emitted(DateInputControlEvents.Changed({ value: "0002-12-25" }))
        .keydown(spin("Year"), "0").emitted(DateInputControlEvents.Changed({ value: "0020-12-25" }))
        .keydown(spin("Year"), "2").emitted(DateInputControlEvents.Changed({ value: "0202-12-25" }))
        .keydown(spin("Year"), "6").emitted(DateInputControlEvents.Changed({ value: "2026-12-25" }))
    }).pipe(Effect.scoped, Effect.runSync))

  it("moves on at once when a part can't take another digit", () =>
    Effect.gen(function*() {
      const s = yield* HtmlScene.make(DateInputControl, {
        id: "birthday",
        label: "Date of birth",
        value: "",
        today: "2026-11-30"
      })
      s.keydown(spin("Month"), "4")
        .check(({ pending }) =>
          assert.deepStrictEqual(
            pending.map((entry) => (entry.command.args as { readonly ref: { readonly key: string } }).ref.key),
            [focused("day")]
          )
        )
        .resolve(HtmlCommand.Focus, { found: true })
        .keydown(spin("Day"), "4")
        .check(({ pending }) =>
          assert.deepStrictEqual(
            pending.map((entry) => (entry.command.args as { readonly ref: { readonly key: string } }).ref.key),
            [focused("year")]
          )
        )
        .resolve(HtmlCommand.Focus, { found: true })
    }).pipe(Effect.scoped, Effect.runSync))

  it("steps with the arrows, Page keys, Home and End, wrapping at the bounds", () =>
    Effect.gen(function*() {
      const s = yield* HtmlScene.make(DateInputControl, { ...birthday, value: "2026-12-31" })
      s.keydown(spin("Day"), "ArrowUp").emitted(DateInputControlEvents.Changed({ value: "2026-12-01" }))
        .keydown(spin("Day"), "ArrowDown").emitted(DateInputControlEvents.Changed({ value: "2026-12-31" }))
        .keydown(spin("Month"), "PageDown").emitted(DateInputControlEvents.Changed({ value: "2026-09-30" }))
        .keydown(spin("Month"), "PageUp").emitted(DateInputControlEvents.Changed({ value: "2026-12-30" }))
        .keydown(spin("Day"), "End").emitted(DateInputControlEvents.Changed({ value: "2026-12-31" }))
        .keydown(spin("Day"), "Home").emitted(DateInputControlEvents.Changed({ value: "2026-12-01" }))
        .keydown(spin("Year"), "PageUp").emitted(DateInputControlEvents.Changed({ value: "2031-12-01" }))
    }).pipe(Effect.scoped, Effect.runSync))

  it("starts an empty part at today's value", () =>
    Effect.gen(function*() {
      const s = yield* HtmlScene.make(DateInputControl, {
        id: "birthday",
        label: "Date of birth",
        value: "",
        today: "2026-11-30"
      })
      s.keydown(spin("Day"), "ArrowUp").expect(spin("Day")).toHaveAttribute("aria-valuenow", "30")
        .keydown(spin("Year"), "ArrowUp").expect(spin("Year")).toHaveAttribute("aria-valuenow", "2026")
        .keydown(spin("Month"), "ArrowUp").expect(spin("Month")).toHaveAttribute("aria-valuenow", "11")
        .emitted(DateInputControlEvents.Changed({ value: "2026-11-30" }))
    }).pipe(Effect.scoped, Effect.runSync))

  it("moves the day back when the year leaves February 29 behind", () =>
    Effect.gen(function*() {
      const s = yield* HtmlScene.make(DateInputControl, { ...birthday, value: "2028-02-29" })
      s.keydown(spin("Year"), "2").emitted(DateInputControlEvents.Changed({ value: "" }))
        .keydown(spin("Year"), "0").emitted(DateInputControlEvents.Changed({ value: "0020-02-29" }))
        .keydown(spin("Year"), "2").emitted(DateInputControlEvents.Changed({ value: "" }))
        .keydown(spin("Year"), "7")
        .emitted(DateInputControlEvents.Changed({ value: "2027-02-28" }))
        .expect(spin("Day")).toHaveAttribute("aria-valuenow", "28")
    }).pipe(Effect.scoped, Effect.runSync))

  it("moves between the parts with the left and right arrows", () =>
    Effect.gen(function*() {
      const s = yield* HtmlScene.make(DateInputControl, birthday)
      s.keydown(spin("Month"), "ArrowRight")
        .check(({ pending }) =>
          assert.deepStrictEqual(
            pending.map((entry) => (entry.command.args as { readonly ref: { readonly key: string } }).ref.key),
            [focused("day")]
          )
        )
        .resolve(HtmlCommand.Focus, { found: true })
        .keydown(spin("Day"), "ArrowRight")
        .check(({ pending }) =>
          assert.deepStrictEqual(
            pending.map((entry) => (entry.command.args as { readonly ref: { readonly key: string } }).ref.key),
            [focused("year")]
          )
        )
        .resolve(HtmlCommand.Focus, { found: true })
        .keydown(spin("Year"), "ArrowLeft")
        .check(({ pending }) =>
          assert.deepStrictEqual(
            pending.map((entry) => (entry.command.args as { readonly ref: { readonly key: string } }).ref.key),
            [focused("day")]
          )
        )
        .resolve(HtmlCommand.Focus, { found: true })
        .keydown(spin("Day"), "ArrowLeft")
        .check(({ pending }) =>
          assert.deepStrictEqual(
            pending.map((entry) => (entry.command.args as { readonly ref: { readonly key: string } }).ref.key),
            [focused("month")]
          )
        )
        .resolve(HtmlCommand.Focus, { found: true })
    }).pipe(Effect.scoped, Effect.runSync))

  it("clears a part with Backspace and Delete, then moves back", () =>
    Effect.gen(function*() {
      const s = yield* HtmlScene.make(DateInputControl, birthday)
      s.keydown(spin("Day"), "Backspace").emitted(DateInputControlEvents.Changed({ value: "" }))
        .expect(spin("Day")).toHaveAttribute("aria-valuenow", false)
        .keydown(spin("Day"), "Backspace")
        .check(({ pending }) =>
          assert.deepStrictEqual(
            pending.map((entry) => (entry.command.args as { readonly ref: { readonly key: string } }).ref.key),
            [focused("month")]
          )
        )
        .resolve(HtmlCommand.Focus, { found: true })
      const deleted = yield* HtmlScene.make(DateInputControl, birthday)
      deleted.keydown(spin("Month"), "Delete").emitted(DateInputControlEvents.Changed({ value: "" }))
        .expect(spin("Month")).toHaveAttribute("aria-valuetext", "Empty")
    }).pipe(Effect.scoped, Effect.runSync))

  it("leaves the keys it doesn't handle to the browser", () =>
    Effect.gen(function*() {
      const s = yield* HtmlScene.make(DateInputControl, birthday)
      s.keydown(spin("Month"), "Enter").expectIgnored()
        .keydown(spin("Month"), "a").expectIgnored()
        .keydown(spin("Year"), "Tab").expectIgnored()
    }).pipe(Effect.scoped, Effect.runSync))

  it("links its description and error, and marks the group invalid", () =>
    Effect.gen(function*() {
      const s = yield* HtmlScene.make(DateInputControl, {
        ...birthday,
        description: "The day you were born.",
        error: "Pick a day in the past."
      })
      s.expect(group("Date of birth")).toHaveAttribute("aria-describedby", "birthday-description birthday-error")
        .expect(group("Date of birth")).toHaveAttribute("aria-invalid", "true")
        .expect(Locator.attr("id", "birthday-error")).toHaveText("Pick a day in the past.")
        .expect(Locator.attr("id", "birthday-label")).toHaveText("Date of birth")
    }).pipe(Effect.scoped, Effect.runSync))

  it("keeps a disabled field out of the Tab order", () =>
    Effect.gen(function*() {
      const s = yield* HtmlScene.make(DateInputControl, { ...birthday, disabled: true })
      s.expect(group("Date of birth")).toHaveAttribute("aria-disabled", "true")
        .expect(spin("Month")).toHaveAttribute("tabindex", false)
        .expect(spin("Month")).toHaveAttribute("aria-disabled", "true")
        .expect(spin("Day")).toHaveAttribute("tabindex", false)
    }).pipe(Effect.scoped, Effect.runSync))
})
