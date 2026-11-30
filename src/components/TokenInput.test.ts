import { HtmlLocator, HtmlScene } from "@effect/ui/html/testing"
import { Locator } from "@effect/ui/testing"
import { Effect } from "effect"
import { assert, describe, it } from "vitest"
import { TokenInput, TokenInputEvents } from "./TokenInput.ts"

const props = {
  id: "t",
  label: "Tags",
  value: ["marketing"],
  suggestions: [
    { value: "design", label: "Design" },
    { value: "engineering", label: "Engineering" },
    { value: "marketing", label: "Marketing" }
  ]
}
const input = HtmlLocator.role("combobox", { name: "Tags" })
const status = HtmlLocator.role("status")

describe("TokenInput", () => {
  it("typing filters and highlights; Enter adds the suggestion and announces it", () =>
    Effect.gen(function*() {
      const s = yield* HtmlScene.make(TokenInput, props)
      s.expect(input).toHaveAttribute("aria-expanded", "false")
        .type(input, "des")
        .expect(input).toHaveAttribute("aria-expanded", "true")
        .expect(input).toHaveAttribute("aria-activedescendant", "t-option-design")
        .expect(HtmlLocator.role("option")).toHaveCount(1)
        .expect(HtmlLocator.role("option")).toHaveText("Design")
        .keydown(input, "Enter")
        .emitted(TokenInputEvents.Changed({ value: ["marketing", "design"] }))
        .expect(input).toHaveValue("")
        .expect(input).toHaveAttribute("aria-expanded", "false")
        .expect(status).toHaveText("Added Design")
        .props({ ...props, value: ["marketing", "design"] })
        .expect(HtmlLocator.role("button", { name: "Remove Design" })).toExist()
        .expect(input).toHaveAttribute("aria-describedby", /t-summary/)
    }).pipe(Effect.scoped, Effect.runSync))

  it("a comma adds the trimmed text and prevents itself; a duplicate is ignored", () =>
    Effect.gen(function*() {
      const s = yield* HtmlScene.make(TokenInput, props)
      s.type(input, "  neW tag  ")
        .keydown(input, ",")
        .expectDefaultPrevented()
        .emitted(TokenInputEvents.Changed({ value: ["marketing", "neW tag"] }))
        .expect(input).toHaveValue("")
        .expect(status).toHaveText("Added neW tag")
        .props({ ...props, value: ["marketing", "neW tag"] })
        .type(input, "new tag")
        .keydown(input, ",")
        .expect(status).toHaveText("Already added new tag")
        .expect(input).toHaveValue("")
        .check(({ emitted }) => assert.deepStrictEqual(emitted, []))
    }).pipe(Effect.scoped, Effect.runSync))

  it("Backspace in an empty input removes the last token; a chip's × removes its own", () =>
    Effect.gen(function*() {
      const s = yield* HtmlScene.make(TokenInput, { ...props, value: ["marketing", "support"] })
      s.expect(input).toHaveValue("")
        .keydown(input, "Backspace")
        .emitted(TokenInputEvents.Changed({ value: ["marketing"] }))
        .expect(status).toHaveText("Removed support")
        .props({ ...props, value: ["marketing"] })
        .click(HtmlLocator.role("button", { name: "Remove Marketing" }))
        .emitted(TokenInputEvents.Changed({ value: [] }))
        .expect(status).toHaveText("Removed Marketing")
        .props({ ...props, value: [] })
        .expect(HtmlLocator.role("button")).toHaveCount(0)
    }).pipe(Effect.scoped, Effect.runSync))

  it("max stops adding, and the input describes the hint", () =>
    Effect.gen(function*() {
      const s = yield* HtmlScene.make(TokenInput, { ...props, max: 1 })
      s.expect(input).toHaveAttribute("aria-describedby", /t-max/)
        .expect(Locator.attr("id", "t-max")).toHaveText("Up to 1 tag")
        .type(input, "des")
        .keydown(input, "Enter")
        .expect(input).toHaveValue("")
        .expect(input).toHaveAttribute("aria-expanded", "false")
        .expect(status).toHaveText("Up to 1 tag")
        .check(({ emitted }) => assert.deepStrictEqual(emitted, []))
    }).pipe(Effect.scoped, Effect.runSync))

  it("arrows wrap around the suggestions; Escape closes and then clears the text", () =>
    Effect.gen(function*() {
      const s = yield* HtmlScene.make(TokenInput, props)
      s.keydown(input, "ArrowDown")
        .expect(input).toHaveAttribute("aria-expanded", "true")
        .expect(input).toHaveAttribute("aria-activedescendant", "t-option-design")
        .keydown(input, "ArrowDown")
        .expect(input).toHaveAttribute("aria-activedescendant", "t-option-engineering")
        .keydown(input, "ArrowDown")
        .expect(input).toHaveAttribute("aria-activedescendant", "t-option-design")
        .keydown(input, "ArrowUp")
        .expect(input).toHaveAttribute("aria-activedescendant", "t-option-engineering")
        .type(input, "en")
        .expect(input).toHaveAttribute("aria-activedescendant", "t-option-engineering")
        .keydown(input, "Escape")
        .expect(input).toHaveAttribute("aria-expanded", "false")
        .expect(input).toHaveValue("en")
        .keydown(input, "Escape")
        .expect(input).toHaveValue("")
    }).pipe(Effect.scoped, Effect.runSync))

  it("leaving closes the list and keeps the typed text; allowCustom=false doesn't add text", () =>
    Effect.gen(function*() {
      const s = yield* HtmlScene.make(TokenInput, { ...props, allowCustom: false })
      s.type(input, "des")
        .blur(input)
        .expect(input).toHaveAttribute("aria-expanded", "false")
        .expect(input).toHaveValue("des")
        .keydown(input, "Enter")
        .expect(input).toHaveValue("des")
        .check(({ emitted }) => assert.deepStrictEqual(emitted, []))
    }).pipe(Effect.scoped, Effect.runSync))
})
