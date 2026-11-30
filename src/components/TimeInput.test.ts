import { HtmlCommand } from "@effect/ui/html"
import { HtmlLocator, HtmlScene } from "@effect/ui/html/testing"
import { Locator } from "@effect/ui/testing"
import { Effect } from "effect"
import { assert, describe, expect, it } from "vitest"
import {
  parseTime,
  TimeInputControl,
  TimeInputControlEvents,
  TimeInputSegmentRef,
  timeInputSegmentId,
  timeValue
} from "./TimeInput.ts"
import { timeLayout, usesTwelveHourClock } from "./DateInput.ts"

const spin = (name: string) => HtmlLocator.role("spinbutton", { name })
const group = (name: string) => HtmlLocator.role("group", { name })
const focused = (part: "hour" | "minute" | "period") => TimeInputSegmentRef.at(timeInputSegmentId("meeting", part)).key

const meeting = { id: "meeting", label: "Meeting time", value: "09:30" }

describe("time helpers", () => {
  it("reads the locale's clock and lets hour12 override it", () => {
    expect(usesTwelveHourClock("en-US")).toBe(true)
    expect(usesTwelveHourClock("es")).toBe(false)
    expect(usesTwelveHourClock("de")).toBe(false)
    expect(usesTwelveHourClock("es", true)).toBe(true)
    expect(usesTwelveHourClock("en-US", false)).toBe(false)
  })

  it("orders the parts and keeps the separators, with AM/PM only on a 12-hour clock", () => {
    const parts = (locale: string, hour12?: boolean) =>
      timeLayout(locale, hour12).flatMap((entry) => entry.kind === "part" ? [entry.part] : [])
    expect(parts("en-US", true)).toEqual(["hour", "minute", "period"])
    expect(parts("es", false)).toEqual(["hour", "minute"])
    expect(parts("de", false)).toEqual(["hour", "minute"])
    expect(timeLayout("es", false)).toContainEqual({ kind: "literal", text: ":" })
  })

  it("reads and writes 24-hour values, whichever clock shows them", () => {
    expect(parseTime("21:30", true)).toEqual({ hour: "9", minute: "30", period: "PM" })
    expect(parseTime("00:05", true)).toEqual({ hour: "12", minute: "05", period: "AM" })
    expect(parseTime("21:30", false)).toEqual({ hour: "21", minute: "30", period: "" })
    expect(parseTime("24:00", false)).toEqual({ hour: "", minute: "", period: "" })
    expect(timeValue({ hour: "9", minute: "30", period: "PM" }, true)).toBe("21:30")
    expect(timeValue({ hour: "12", minute: "05", period: "AM" }, true)).toBe("00:05")
    expect(timeValue({ hour: "9", minute: "30", period: "" }, true)).toBe("")
    expect(timeValue({ hour: "21", minute: "30", period: "" }, false)).toBe("21:30")
  })
})

describe("TimeInput", () => {
  it("is a named group with hour, minute and AM/PM spinbuttons, each with its value and range", () =>
    Effect.gen(function*() {
      const s = yield* HtmlScene.make(TimeInputControl, { ...meeting, description: "When we meet." })
      s.expect(group("Meeting time")).toHaveCount(1)
        .expect(group("Meeting time")).toHaveAttribute("aria-describedby", "meeting-description")
        .expect(spin("Hour")).toHaveAttribute("aria-valuenow", "9")
        .expect(spin("Hour")).toHaveAttribute("aria-valuemin", "1")
        .expect(spin("Hour")).toHaveAttribute("aria-valuemax", "12")
        .expect(spin("Minute")).toHaveAttribute("aria-valuenow", "30")
        .expect(spin("Minute")).toHaveAttribute("aria-valuemax", "59")
        .expect(spin("AM/PM")).toHaveAttribute("aria-valuenow", "0")
        .expect(spin("AM/PM")).toHaveAttribute("aria-valuetext", "AM")
        .expect(spin("AM/PM")).toHaveAttribute("aria-valuemax", "1")
    }).pipe(Effect.scoped, Effect.runSync))

  it("uses a 24-hour clock with no AM/PM part when asked", () =>
    Effect.gen(function*() {
      const s = yield* HtmlScene.make(TimeInputControl, {
        id: "meeting",
        label: "Meeting time",
        value: "18:45",
        locale: "es",
        hour12: false
      })
      s.expect(spin("Hour")).toHaveAttribute("aria-valuenow", "18")
        .expect(spin("Hour")).toHaveAttribute("aria-valuemin", "0")
        .expect(spin("Hour")).toHaveAttribute("aria-valuemax", "23")
        .expect(spin("Minute")).toHaveAttribute("aria-valuenow", "45")
        .expect(spin("AM/PM")).toHaveCount(0)
    }).pipe(Effect.scoped, Effect.runSync))

  it("takes hour, minute and AM/PM, and reports the 24-hour time once", () =>
    Effect.gen(function*() {
      const s = yield* HtmlScene.make(TimeInputControl, {
        id: "meeting",
        label: "Meeting time",
        value: "",
        now: "09:00"
      })
      s.keydown(spin("Hour"), "0")
        .keydown(spin("Hour"), "9")
        .check(({ pending }) =>
          assert.deepStrictEqual(
            pending.map((entry) => (entry.command.args as { readonly ref: { readonly key: string } }).ref.key),
            [focused("minute")]
          )
        )
        .resolve(HtmlCommand.Focus, { found: true })
        .keydown(spin("Minute"), "3")
        .keydown(spin("Minute"), "0")
        .check(({ pending }) =>
          assert.deepStrictEqual(
            pending.map((entry) => (entry.command.args as { readonly ref: { readonly key: string } }).ref.key),
            [focused("period")]
          )
        )
        .resolve(HtmlCommand.Focus, { found: true })
        .keydown(spin("AM/PM"), "P")
        .emitted(TimeInputControlEvents.Changed({ value: "21:30" }))
        .expect(spin("AM/PM")).toHaveAttribute("aria-valuetext", "PM")
    }).pipe(Effect.scoped, Effect.runSync))

  it("takes a 24-hour time without AM or PM", () =>
    Effect.gen(function*() {
      const s = yield* HtmlScene.make(TimeInputControl, {
        id: "meeting",
        label: "Meeting time",
        value: "",
        locale: "es",
        hour12: false
      })
      s.keydown(spin("Hour"), "2")
        .keydown(spin("Hour"), "1")
        .resolve(HtmlCommand.Focus, { found: true })
        .keydown(spin("Minute"), "4")
        .emitted(TimeInputControlEvents.Changed({ value: "21:04" }))
        .keydown(spin("Minute"), "5")
        .emitted(TimeInputControlEvents.Changed({ value: "21:45" }))
    }).pipe(Effect.scoped, Effect.runSync))

  it("sets AM and PM with A, P, the arrows and Home and End", () =>
    Effect.gen(function*() {
      const s = yield* HtmlScene.make(TimeInputControl, {
        id: "meeting",
        label: "Meeting time",
        value: "",
        now: "09:00"
      })
      // An empty part starts at the clock's value; the next press steps it.
      s.keydown(spin("AM/PM"), "ArrowUp").expect(spin("AM/PM")).toHaveAttribute("aria-valuetext", "AM")
        .keydown(spin("AM/PM"), "ArrowUp").expect(spin("AM/PM")).toHaveAttribute("aria-valuetext", "PM")
        .keydown(spin("AM/PM"), "a").expect(spin("AM/PM")).toHaveAttribute("aria-valuetext", "AM")
        .keydown(spin("AM/PM"), "p").expect(spin("AM/PM")).toHaveAttribute("aria-valuetext", "PM")
        .keydown(spin("AM/PM"), "Home").expect(spin("AM/PM")).toHaveAttribute("aria-valuetext", "AM")
        .keydown(spin("AM/PM"), "End").expect(spin("AM/PM")).toHaveAttribute("aria-valuetext", "PM")
    }).pipe(Effect.scoped, Effect.runSync))

  it("steps the hour and the minute, wrapping at their bounds", () =>
    Effect.gen(function*() {
      const s = yield* HtmlScene.make(TimeInputControl, {
        id: "meeting",
        label: "Meeting time",
        value: "23:30",
        locale: "es",
        hour12: false
      })
      s.keydown(spin("Hour"), "ArrowUp").emitted(TimeInputControlEvents.Changed({ value: "00:30" }))
        .keydown(spin("Hour"), "ArrowDown").emitted(TimeInputControlEvents.Changed({ value: "23:30" }))
        .keydown(spin("Minute"), "PageUp").emitted(TimeInputControlEvents.Changed({ value: "23:45" }))
        .keydown(spin("Minute"), "ArrowDown").emitted(TimeInputControlEvents.Changed({ value: "23:44" }))
        .keydown(spin("Minute"), "End").emitted(TimeInputControlEvents.Changed({ value: "23:59" }))
        .keydown(spin("Minute"), "Home").emitted(TimeInputControlEvents.Changed({ value: "23:00" }))
    }).pipe(Effect.scoped, Effect.runSync))

  it("steps an empty part from the given clock", () =>
    Effect.gen(function*() {
      const s = yield* HtmlScene.make(TimeInputControl, {
        id: "meeting",
        label: "Meeting time",
        value: "",
        locale: "es",
        hour12: false,
        now: "14:25"
      })
      s.keydown(spin("Hour"), "ArrowUp").expect(spin("Hour")).toHaveAttribute("aria-valuenow", "14")
        .keydown(spin("Minute"), "ArrowUp").expect(spin("Minute")).toHaveAttribute("aria-valuenow", "25")
        .emitted(TimeInputControlEvents.Changed({ value: "14:25" }))
    }).pipe(Effect.scoped, Effect.runSync))

  it("moves between the parts and clears them with Backspace, moving back", () =>
    Effect.gen(function*() {
      const s = yield* HtmlScene.make(TimeInputControl, meeting)
      s.keydown(spin("Hour"), "ArrowRight")
        .check(({ pending }) =>
          assert.deepStrictEqual(
            pending.map((entry) => (entry.command.args as { readonly ref: { readonly key: string } }).ref.key),
            [focused("minute")]
          )
        )
        .resolve(HtmlCommand.Focus, { found: true })
        .keydown(spin("Minute"), "Delete")
        .emitted(TimeInputControlEvents.Changed({ value: "" }))
        .keydown(spin("Minute"), "Backspace")
        .check(({ pending }) =>
          assert.deepStrictEqual(
            pending.map((entry) => (entry.command.args as { readonly ref: { readonly key: string } }).ref.key),
            [focused("hour")]
          )
        )
        .resolve(HtmlCommand.Focus, { found: true })
    }).pipe(Effect.scoped, Effect.runSync))

  it("links its description and error, and marks the group invalid", () =>
    Effect.gen(function*() {
      const s = yield* HtmlScene.make(TimeInputControl, {
        ...meeting,
        error: "Pick a time in the morning."
      })
      s.expect(group("Meeting time")).toHaveAttribute("aria-describedby", "meeting-error")
        .expect(group("Meeting time")).toHaveAttribute("aria-invalid", "true")
        .expect(Locator.attr("id", "meeting-error")).toHaveText("Pick a time in the morning.")
        .expect(Locator.attr("id", "meeting-label")).toHaveText("Meeting time")
    }).pipe(Effect.scoped, Effect.runSync))

  it("keeps a disabled field out of the Tab order", () =>
    Effect.gen(function*() {
      const s = yield* HtmlScene.make(TimeInputControl, { ...meeting, disabled: true })
      s.expect(group("Meeting time")).toHaveAttribute("aria-disabled", "true")
        .expect(spin("Hour")).toHaveAttribute("tabindex", false)
        .expect(spin("AM/PM")).toHaveAttribute("aria-disabled", "true")
        .keydown(spin("Hour"), "ArrowUp").expectIgnored()
    }).pipe(Effect.scoped, Effect.runSync))
})
