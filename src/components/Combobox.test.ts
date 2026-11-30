import { HtmlLocator, HtmlScene } from "@effect/ui/html/testing"
import { Effect } from "effect"
import { describe, it } from "vitest"
import { Combobox, ComboboxEvents, normalizeText } from "./Combobox.ts"
import { assert } from "vitest"

const props = {
  id: "c",
  label: "City",
  value: null,
  options: [
    { value: "madrid", label: "Madrid" },
    { value: "malaga", label: "Málaga" },
    { value: "murcia", label: "Murcia", disabled: true }
  ]
}
const input = HtmlLocator.role("combobox", { name: "City" })

describe("Combobox", () => {
  it("normalizes accents and case", () => {
    assert.strictEqual(normalizeText("Málaga"), "malaga")
  })

  it("typing filters, opens and highlights the first match; Enter picks it", () =>
    Effect.gen(function*() {
      const s = yield* HtmlScene.make(Combobox, props)
      s.expect(input).toHaveAttribute("aria-expanded", "false")
        .type(input, "mal")
        .emitted(ComboboxEvents.Searched({ query: "mal" }))
        .expect(input).toHaveAttribute("aria-expanded", "true")
        .expect(input).toHaveAttribute("aria-activedescendant", "c-option-malaga")
        .expect(HtmlLocator.role("option")).toHaveCount(1)
        .keydown(input, "Enter")
        .emitted(ComboboxEvents.Picked({ value: "malaga" }))
        .expect(input).toHaveAttribute("aria-expanded", "false")
    }).pipe(Effect.scoped, Effect.runSync))

  it("ArrowDown opens and moves, skipping disabled options", () =>
    Effect.gen(function*() {
      const s = yield* HtmlScene.make(Combobox, props)
      s.keydown(input, "ArrowDown")
        .expect(input).toHaveAttribute("aria-activedescendant", "c-option-madrid")
        .keydown(input, "ArrowDown")
        .expect(input).toHaveAttribute("aria-activedescendant", "c-option-malaga")
        .keydown(input, "ArrowDown")
        .expect(input).toHaveAttribute("aria-activedescendant", "c-option-madrid")
    }).pipe(Effect.scoped, Effect.runSync))

  it("a disabled option can't be picked; blurring an emptied input clears the value", () =>
    Effect.gen(function*() {
      const s = yield* HtmlScene.make(Combobox, { ...props, value: "madrid" })
      s.expect(input).toHaveValue("Madrid")
        .click(input)
        .click(HtmlLocator.role("option", { name: "Murcia" }))
        .expectNone()
        .type(input, "")
        .emitted(ComboboxEvents.Searched({ query: "" }))
        .blur(input)
        .emitted(ComboboxEvents.Picked({ value: null }))
    }).pipe(Effect.scoped, Effect.runSync))

  it("required is native on the visible field, which is empty while nothing is picked", () =>
    Effect.gen(function*() {
      const s = yield* HtmlScene.make(Combobox, { ...props, required: true })
      s.expect(input).toHaveAttribute("required", "")
        .expect(input).toHaveValue("")
    }).pipe(Effect.scoped, Effect.runSync))
})
