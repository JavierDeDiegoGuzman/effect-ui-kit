import { HtmlLocator, HtmlScene } from "@effect/ui/html/testing"
import { Locator } from "@effect/ui/testing"
import { Effect } from "effect"
import { describe, expect, it } from "vitest"
import {
  commitValue,
  NumberInputControl,
  NumberInputControlEvents,
  parseNumber,
  stepValue
} from "./NumberInput.ts"

// A scene can't run the view of a child component, so these mount the field
// component that `NumberInput` renders, with the same props. The demo and the
// browser tests drive the view helper itself.
const spin = (name: string) => HtmlLocator.role("spinbutton", { name })

const button = (controls: string, label: string) =>
  Locator.and(Locator.attr("aria-controls", controls), Locator.attr("aria-label", label))

const queried = { id: "quantity", label: "Quantity", value: 2, min: 1, max: 10 }
const priced = {
  id: "price",
  label: "Price",
  value: 19.99,
  min: 0,
  step: 0.01,
  format: (value: number) => `${value.toFixed(2)} €`
}

describe("NumberInput", () => {
  it("is a spinbutton named by its label, with its value, bounds and formatted text", () =>
    Effect.gen(function*() {
      const s = yield* HtmlScene.make(NumberInputControl, { ...queried, description: "Between 1 and 10." })
      s.expect(spin("Quantity")).toHaveValue("2")
        .expect(spin("Quantity")).toHaveAttribute("aria-valuenow", "2")
        .expect(spin("Quantity")).toHaveAttribute("aria-valuemin", "1")
        .expect(spin("Quantity")).toHaveAttribute("aria-valuemax", "10")
        .expect(spin("Quantity")).toHaveAttribute("aria-valuetext", "2")
        .expect(spin("Quantity")).toHaveAttribute("aria-describedby", "quantity-description")
    }).pipe(Effect.scoped, Effect.runSync))

  it("shows the value through format, and gives it as aria-valuetext", () =>
    Effect.gen(function*() {
      const s = yield* HtmlScene.make(NumberInputControl, priced)
      s.expect(spin("Price")).toHaveValue("19.99 €")
        .expect(spin("Price")).toHaveAttribute("aria-valuenow", "19.99")
        .expect(spin("Price")).toHaveAttribute("aria-valuetext", "19.99 €")
    }).pipe(Effect.scoped, Effect.runSync))

  it("shows an empty field for null, with no value text", () =>
    Effect.gen(function*() {
      const s = yield* HtmlScene.make(NumberInputControl, {
        id: "extra",
        label: "Extra",
        value: null,
        description: "Leave empty for none."
      })
      s.expect(spin("Extra")).toHaveValue("")
        .expect(spin("Extra")).toHaveAttribute("aria-valuenow", false)
        .expect(spin("Extra")).toHaveAttribute("aria-valuetext", false)
    }).pipe(Effect.scoped, Effect.runSync))

  it("steps with the arrow keys, Shift, Page Up and Down, and jumps with Home and End", () =>
    Effect.gen(function*() {
      const s = yield* HtmlScene.make(NumberInputControl, queried)
      s.keydown(spin("Quantity"), "ArrowUp").emitted(NumberInputControlEvents.Committed({ value: 3 }))
        .keydown(spin("Quantity"), "ArrowDown").emitted(NumberInputControlEvents.Committed({ value: 1 }))
        .keydown(spin("Quantity"), "ArrowUp", { shift: true })
        .emitted(NumberInputControlEvents.Committed({ value: 10 }))
        .keydown(spin("Quantity"), "PageDown").emitted(NumberInputControlEvents.Committed({ value: 1 }))
        .keydown(spin("Quantity"), "Home").emitted(NumberInputControlEvents.Committed({ value: 1 }))
        .keydown(spin("Quantity"), "End").emitted(NumberInputControlEvents.Committed({ value: 10 }))
        .keydown(spin("Quantity"), "a").expectIgnored()
    }).pipe(Effect.scoped, Effect.runSync))

  it("keeps 0.1 + 0.2 exact", () =>
    Effect.gen(function*() {
      const s = yield* HtmlScene.make(NumberInputControl, {
        id: "tenths",
        label: "Tenths",
        value: 0.2,
        min: 0,
        max: 1,
        step: 0.1
      })
      s.keydown(spin("Tenths"), "ArrowUp").emitted(NumberInputControlEvents.Committed({ value: 0.3 }))
    }).pipe(Effect.scoped, Effect.runSync))

  it("keeps the typed text in the field, and commits it on change, reading the format", () =>
    Effect.gen(function*() {
      const s = yield* HtmlScene.make(NumberInputControl, priced)
      s.type(spin("Price"), "12,5")
        .expect(spin("Price")).toHaveValue("12,5")
        .change(spin("Price"), "12,5 €")
        .emitted(NumberInputControlEvents.Committed({ value: 12.5 }))
        .expect(spin("Price")).toHaveValue("19.99 €")
    }).pipe(Effect.scoped, Effect.runSync))

  it("reads full-width digits and a full-width comma", () =>
    Effect.gen(function*() {
      const s = yield* HtmlScene.make(NumberInputControl, priced)
      s.change(spin("Price"), "１２，３４ €")
        .emitted(NumberInputControlEvents.Committed({ value: 12.34 }))
        .expect(spin("Price")).toHaveValue("19.99 €")
    }).pipe(Effect.scoped, Effect.runSync))

  it("clamps a typed value to the bounds, and keeps the value when the text is not a number", () =>
    Effect.gen(function*() {
      const s = yield* HtmlScene.make(NumberInputControl, queried)
      s.change(spin("Quantity"), "99").emitted(NumberInputControlEvents.Committed({ value: 10 }))
        .change(spin("Quantity"), "-3").emitted(NumberInputControlEvents.Committed({ value: 1 }))
        .change(spin("Quantity"), "abc")
        .emitted(NumberInputControlEvents.Committed({ value: 2 }))
        .expect(spin("Quantity")).toHaveValue("2")
    }).pipe(Effect.scoped, Effect.runSync))

  it("empties an optional field, and keeps a required one as it was", () =>
    Effect.gen(function*() {
      const empty = yield* HtmlScene.make(NumberInputControl, { id: "extra", label: "Extra", value: null })
      empty.change(spin("Extra"), "").emitted(NumberInputControlEvents.Committed({ value: null }))
      const required = yield* HtmlScene.make(NumberInputControl, {
        id: "serial",
        label: "Serial",
        value: 5,
        min: 1,
        required: true
      })
      required.change(spin("Serial"), "   ").emitted(NumberInputControlEvents.Committed({ value: 5 }))
    }).pipe(Effect.scoped, Effect.runSync))

  it("steps with the buttons, keeps them out of the Tab order, and disables one at its bound", () =>
    Effect.gen(function*() {
      const s = yield* HtmlScene.make(NumberInputControl, queried)
      s.expect(button("quantity", "Increase")).toHaveAttribute("tabindex", "-1")
        .expect(button("quantity", "Decrease")).toHaveAttribute("tabindex", "-1")
        .expect(button("quantity", "Increase")).toHaveAttribute("aria-controls", "quantity")
        .click(button("quantity", "Increase"))
        .emitted(NumberInputControlEvents.Committed({ value: 3 }))
        .click(button("quantity", "Decrease"))
        .emitted(NumberInputControlEvents.Committed({ value: 1 }))
        .expect(button("quantity", "Decrease")).toBeDisabled(false)
      const top = yield* HtmlScene.make(NumberInputControl, {
        id: "top",
        label: "Top",
        value: 10,
        min: 0,
        max: 10
      })
      top.expect(button("top", "Increase")).toBeDisabled()
        .expect(button("top", "Decrease")).toBeDisabled(false)
      const bottom = yield* HtmlScene.make(NumberInputControl, {
        id: "bottom",
        label: "Bottom",
        value: 0,
        min: 0,
        max: 10
      })
      bottom.expect(button("bottom", "Decrease")).toBeDisabled()
        .expect(button("bottom", "Increase")).toBeDisabled(false)
    }).pipe(Effect.scoped, Effect.runSync))

  it("links its description and error, marks itself invalid, and adds a star when required", () =>
    Effect.gen(function*() {
      const s = yield* HtmlScene.make(NumberInputControl, {
        id: "boost",
        label: "Boost",
        value: 4,
        min: 0,
        error: "Keep it under 4.",
        required: true
      })
      s.expect(spin("Boost")).toHaveAttribute("aria-describedby", "boost-error")
        .expect(spin("Boost")).toHaveAttribute("aria-invalid", "true")
        .expect(Locator.className("ui-field-required")).toHaveCount(1)
        .expect(Locator.attr("id", "boost-error")).toHaveText("Keep it under 4.")
    }).pipe(Effect.scoped, Effect.runSync))

  it("is disabled as a whole, its buttons included", () =>
    Effect.gen(function*() {
      const s = yield* HtmlScene.make(NumberInputControl, { id: "frozen", label: "Frozen", value: 3, disabled: true })
      s.expect(spin("Frozen")).toBeDisabled()
        .expect(button("frozen", "Increase")).toBeDisabled()
        .expect(button("frozen", "Decrease")).toBeDisabled()
    }).pipe(Effect.scoped, Effect.runSync))

  it("submits the plain number under its name, never the formatted text", () =>
    Effect.gen(function*() {
      const s = yield* HtmlScene.make(NumberInputControl, { ...priced, name: "price" })
      s.expect(Locator.attr("name", "price")).toHaveValue("19.99")
        .expect(spin("Price")).toHaveAttribute("name", false)
    }).pipe(Effect.scoped, Effect.runSync))
})

describe("number helpers", () => {
  it("reads a number from text with either separator, format symbols and full-width digits", () => {
    expect(parseNumber("12,5 €")).toBe(12.5)
    expect(parseNumber("€ 12.50")).toBe(12.5)
    // １２，５ in full-width digits with a full-width comma.
    expect(parseNumber("１２，５")).toBe(12.5)
    expect(parseNumber("1.234.567")).toBe(1234567)
    expect(parseNumber("1,234.5")).toBe(1234.5)
    expect(parseNumber("-0,5")).toBe(-0.5)
    expect(parseNumber("abc")).toBeNull()
    expect(parseNumber("")).toBeNull()
  })

  it("steps in integer units of the step's decimals and stops at the bounds", () => {
    expect(stepValue(0.1, 0.2, { step: 0.1 })).toBe(0.3)
    expect(stepValue(0.1, 0.1, { step: 0.1 })).toBe(0.2)
    expect(stepValue(null, 1, { step: 1 })).toBe(1)
    expect(stepValue(null, -1, { step: 1, min: 1 })).toBe(1)
    expect(stepValue(9, 5, { step: 1, max: 10 })).toBe(10)
    expect(stepValue(0, -1, { step: 1, min: 0 })).toBe(0)
  })

  it("commits typed text, clamping it and rounding it to the step's decimals", () => {
    expect(commitValue("99", { value: 2, min: 1, max: 10, step: 1 })).toBe(10)
    expect(commitValue("1.239", { value: 0, step: 0.01 })).toBe(1.24)
    expect(commitValue("", { value: 2, min: 1, max: 10, step: 1 })).toBeNull()
    expect(commitValue("", { value: 2, min: 1, max: 10, step: 1, required: true })).toBe(2)
    expect(commitValue("nope", { value: 2, min: 1, max: 10, step: 1 })).toBe(2)
  })
})
