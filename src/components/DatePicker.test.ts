import { HtmlCommand } from "@effect/ui/html"
import { HtmlLocator, HtmlScene } from "@effect/ui/html/testing"
import { Locator } from "@effect/ui/testing"
import { Effect } from "effect"
import { assert, describe, expect, it } from "vitest"
import { Calendar, CalendarEvents } from "./Calendar.ts"
import { DatePicker, DatePickerEvents, DatePickerInput, formatDateText, parseDateText } from "./DatePicker.ts"

const props = {
  id: "dp",
  label: "Appointment",
  value: "2026-12-25",
  today: "2026-12-02"
}

const input = HtmlLocator.role("textbox", { name: "Appointment" })
const trigger = HtmlLocator.role("button", { name: "Choose date" })
const dialog = HtmlLocator.role("dialog", { name: "Choose date" })

const focusOn = (key: string) => ({ pending }: { pending: ReadonlyArray<unknown> }) =>
  assert.deepStrictEqual(
    pending.map((p) => (p as { readonly command: { readonly args: { readonly ref: { readonly key: string } } } }).command.args.ref.key),
    [key]
  )

const emittedNothing = ({ emitted }: { readonly emitted: ReadonlyArray<unknown> }) =>
  assert.deepStrictEqual(emitted, [])

describe("parseDateText", () => {
  it("reads an ISO date", () => {
    expect(parseDateText("2026-12-25", "en-US")).toBe("2026-12-25")
    expect(parseDateText("2026-1-5", "en-US")).toBe("2026-01-05")
    expect(parseDateText(" 2026-12-25 ", "en-US")).toBe("2026-12-25")
  })

  it("reads the locale's numeric order", () => {
    expect(parseDateText("12/25/2026", "en-US")).toBe("2026-12-25")
    expect(parseDateText("12.25.2026", "en-US")).toBe("2026-12-25")
    expect(parseDateText("12-25-2026", "en-US")).toBe("2026-12-25")
    expect(parseDateText("1/5/2026", "en-US")).toBe("2026-01-05")
    expect(parseDateText("25/12/2026", "es")).toBe("2026-12-25")
    expect(parseDateText("25.12.2026", "de-DE")).toBe("2026-12-25")
    expect(parseDateText("2026/12/25", "ja-JP")).toBe("2026-12-25")
  })

  it("reads a month name in the locale", () => {
    expect(parseDateText("Dec 25, 2026", "en-US")).toBe("2026-12-25")
    expect(parseDateText("December 25, 2026", "en-US")).toBe("2026-12-25")
    expect(parseDateText("25 dic 2026", "es")).toBe("2026-12-25")
    expect(parseDateText("25 de diciembre de 2026", "es")).toBe("2026-12-25")
    expect(parseDateText("25. Dezember 2026", "de-DE")).toBe("2026-12-25")
    // English month names read in any locale, as the field suggests the format.
    expect(parseDateText("Dec 25, 2026", "es")).toBe("2026-12-25")
  })

  it("reads nothing from text that isn't a date", () => {
    expect(parseDateText("", "en-US")).toBeNull()
    expect(parseDateText("   ", "en-US")).toBeNull()
    expect(parseDateText("tomorrow", "en-US")).toBeNull()
    expect(parseDateText("12/25", "en-US")).toBeNull()
    expect(parseDateText("12/25/26", "en-US")).toBeNull()
    expect(parseDateText("2026-02-30", "en-US")).toBeNull()
    expect(parseDateText("13/45/2026", "en-US")).toBeNull()
    // Day first in es, so the American order names no date.
    expect(parseDateText("12/25/2026", "es")).toBeNull()
    expect(parseDateText("Dec 2026", "en-US")).toBeNull()
  })
})

describe("formatDateText", () => {
  it("writes the date as the locale does", () => {
    expect(formatDateText("2026-12-25", "en-US")).toBe("Dec 25, 2026")
    expect(formatDateText("2026-12-25", "es")).toBe("25 dic 2026")
    expect(formatDateText("2026-12-25", "de-DE")).toBe("25.12.2026")
    // A value that isn't an ISO date shows as it is.
    expect(formatDateText("soon", "en-US")).toBe("soon")
  })
})

describe("DatePicker", () => {
  it("is a text field named by its label, with the value formatted", () =>
    Effect.gen(function*() {
      const s = yield* HtmlScene.make(DatePicker, props)
      s.expect(input).toHaveValue("Dec 25, 2026")
        .expect(input).toHaveAttribute("aria-invalid", false)
        .expect(trigger).toHaveAttribute("aria-haspopup", "dialog")
        .expect(trigger).toHaveAttribute("aria-expanded", "false")
        // The popup is a closed popover, so it isn't in the accessibility tree yet.
        .expect(dialog).toHaveCount(0)
        .click(trigger)
        // A child component is a leaf in a scene: the Calendar's grid is not
        // rendered, only the dialog that holds it.
        .expect(dialog).toHaveCount(1)
        .expect(HtmlLocator.role("grid", { name: "December 2026" })).toHaveCount(0)
    }).pipe(Effect.scoped, Effect.runSync))

  it("shows the date in the locale's words", () =>
    Effect.gen(function*() {
      const s = yield* HtmlScene.make(DatePicker, { ...props, label: "Fecha", locale: "es", value: "2026-12-24" })
      s.expect(HtmlLocator.role("textbox", { name: "Fecha" })).toHaveValue("24 dic 2026")
    }).pipe(Effect.scoped, Effect.runSync))

  it("typing and leaving the field commits the date and drops the draft", () =>
    Effect.gen(function*() {
      const s = yield* HtmlScene.make(DatePicker, { ...props, value: "" })
      s.type(input, "12/25/2026")
        .change(input, "12/25/2026")
        .emitted(DatePickerEvents.Changed({ value: "2026-12-25" }))
        // The props still say empty, so the field goes back to them.
        .expect(input).toHaveValue("")
        .expectNone()
    }).pipe(Effect.scoped, Effect.runSync))

  it("Enter commits the typed text", () =>
    Effect.gen(function*() {
      const s = yield* HtmlScene.make(DatePicker, { ...props, value: "", locale: "de-DE" })
      s.type(input, "25.12.2026")
        .keydown(input, "Enter")
        .emitted(DatePickerEvents.Changed({ value: "2026-12-25" }))
      // Other keys are left to the browser.
      const other = yield* HtmlScene.make(DatePicker, props)
      other.keydown(input, "a").expectIgnored()
        .keydown(input, "ArrowDown").expectIgnored()
    }).pipe(Effect.scoped, Effect.runSync))

  it("emptying the field clears the value", () =>
    Effect.gen(function*() {
      const s = yield* HtmlScene.make(DatePicker, props)
      s.type(input, "")
        .change(input, "")
        .emitted(DatePickerEvents.Changed({ value: "" }))
        .expect(input).toHaveValue("Dec 25, 2026")
    }).pipe(Effect.scoped, Effect.runSync))

  it("drops text that isn't a date and shows the value again", () =>
    Effect.gen(function*() {
      const s = yield* HtmlScene.make(DatePicker, props)
      s.type(input, "not a date")
        .change(input, "not a date")
        .check(emittedNothing)
        .expect(input).toHaveValue("Dec 25, 2026")
      const enter = yield* HtmlScene.make(DatePicker, props)
      enter.type(input, "2026-02-30")
        .keydown(input, "Enter")
        .check(emittedNothing)
        .expect(input).toHaveValue("Dec 25, 2026")
    }).pipe(Effect.scoped, Effect.runSync))

  it("refuses a typed date past max, before min, or disabled", () =>
    Effect.gen(function*() {
      const bounded = { ...props, min: "2026-12-02", max: "2026-12-31", disabledDates: ["2026-12-25"] }
      const past = yield* HtmlScene.make(DatePicker, bounded)
      past.type(input, "01/15/2027")
        .change(input, "01/15/2027")
        .check(emittedNothing)
        .expect(input).toHaveValue("Dec 25, 2026")
      const before = yield* HtmlScene.make(DatePicker, bounded)
      before.type(input, "12/01/2026")
        .change(input, "12/01/2026")
        .check(emittedNothing)
      const disabled = yield* HtmlScene.make(DatePicker, bounded)
      disabled.type(input, "12/25/2026")
        .change(input, "12/25/2026")
        .check(emittedNothing)
      // A date inside the bounds and not disabled goes through.
      const picked = yield* HtmlScene.make(DatePicker, bounded)
      picked.type(input, "12/24/2026")
        .change(input, "12/24/2026")
        .emitted(DatePickerEvents.Changed({ value: "2026-12-24" }))
    }).pipe(Effect.scoped, Effect.runSync))

  it("the button opens the calendar, and pressing it again closes it", () =>
    Effect.gen(function*() {
      const s = yield* HtmlScene.make(DatePicker, props)
      s.click(trigger)
        .expect(trigger).toHaveAttribute("aria-expanded", "true")
        .expect(dialog).toHaveCount(1)
        .click(trigger)
        .expect(trigger).toHaveAttribute("aria-expanded", "false")
        .expect(dialog).toHaveCount(0)
    }).pipe(Effect.scoped, Effect.runSync))

  it("Alt+ArrowDown opens the calendar", () =>
    Effect.gen(function*() {
      const s = yield* HtmlScene.make(DatePicker, props)
      s.keydown(input, "ArrowDown", { alt: true })
        .expect(trigger).toHaveAttribute("aria-expanded", "true")
        .expectNone()
    }).pipe(Effect.scoped, Effect.runSync))

  it("picking a day sends it, closes the popup and focuses the field", () =>
    Effect.gen(function*() {
      const s = yield* HtmlScene.make(DatePicker, { ...props, value: "" })
      s.click(trigger)
        .childEmit(Calendar, "calendar", CalendarEvents.Changed({ value: ["2026-12-20"] }))
        .emitted(DatePickerEvents.Changed({ value: "2026-12-20" }))
        .expect(trigger).toHaveAttribute("aria-expanded", "false")
        .check(focusOn(DatePickerInput.key))
        .resolve(HtmlCommand.Focus, { found: true })
    }).pipe(Effect.scoped, Effect.runSync))

  it("a disabled field can be neither typed nor opened", () =>
    Effect.gen(function*() {
      const s = yield* HtmlScene.make(DatePicker, { ...props, disabled: true })
      s.expect(input).toBeDisabled()
        .expect(trigger).toBeDisabled()
    }).pipe(Effect.scoped, Effect.runSync))

  it("links the description and the error to the field", () =>
    Effect.gen(function*() {
      const s = yield* HtmlScene.make(DatePicker, {
        ...props,
        description: "Between 2 December and 31 January.",
        error: "That date is taken."
      })
      s.expect(input).toHaveAttribute("aria-describedby", "dp-description dp-error")
        .expect(input).toHaveAttribute("aria-invalid", "true")
        .expect(Locator.attr("id", "dp-description")).toHaveText("Between 2 December and 31 January.")
        .expect(Locator.attr("id", "dp-error")).toHaveText("That date is taken.")
    }).pipe(Effect.scoped, Effect.runSync))
})
