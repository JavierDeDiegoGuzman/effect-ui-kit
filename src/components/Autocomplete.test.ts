import { HtmlLocator, HtmlScene } from "@effect/ui/html/testing"
import { Locator } from "@effect/ui/testing"
import { Effect, type Scope } from "effect"
import { assert, describe, it } from "vitest"
import { Autocomplete, AutocompleteEvents, matchRange } from "./Autocomplete.ts"

const props = {
  id: "a",
  label: "Fruit",
  value: "",
  suggestions: ["Apple", "Apricot", "Pineapple", "Málaga berry"]
}
const input = HtmlLocator.role("combobox", { name: "Fruit" })
const option = (name: string) => HtmlLocator.role("option", { name })
const run = (test: Effect.Effect<void, never, Scope.Scope>) => test.pipe(Effect.scoped, Effect.runSync)

describe("Autocomplete", () => {
  it("matches ignoring accents and case, and maps the range back to the letters as written", () => {
    assert.deepStrictEqual(matchRange("Málaga berry", "mala"), [0, 4])
    assert.deepStrictEqual(matchRange("Málaga berry", "BERRY"), [7, 12])
    assert.strictEqual(matchRange("Málaga berry", "zzz"), null)
    assert.strictEqual(matchRange("Málaga berry", ""), null)
  })

  it("typing opens the list without a highlight and sends every keystroke", () =>
    run(Effect.gen(function*() {
      const s = yield* HtmlScene.make(Autocomplete, props)
      s.expect(input).toHaveAttribute("aria-expanded", "false")
        .type(input, "mala")
        .emitted(AutocompleteEvents.Changed({ value: "mala" }))
        .expect(input).toHaveAttribute("aria-expanded", "true")
        .expect(input).toHaveAttribute("aria-activedescendant", false)
    })))

  it("text that matches nothing keeps the list closed", () =>
    run(Effect.gen(function*() {
      const s = yield* HtmlScene.make(Autocomplete, props)
      s.type(input, "zzz")
        .emitted(AutocompleteEvents.Changed({ value: "zzz" }))
        .expect(input).toHaveAttribute("aria-expanded", "false")
        .expect(HtmlLocator.role("option")).toBeAbsent()
    })))

  it("shows the app's text, filters ignoring accents and bolds the matched part", () =>
    run(Effect.gen(function*() {
      const s = yield* HtmlScene.make(Autocomplete, { ...props, value: "mala" })
      s.expect(input).toHaveValue("mala")
        .click(input)
        .expect(input).toHaveAttribute("aria-expanded", "true")
        .expect(HtmlLocator.role("option")).toHaveCount(1)
        .expect(option("Málaga berry")).toExist()
        .expect(Locator.tag("mark")).toHaveText("Mála")
        .expect(Locator.className("ui-autocomplete-match")).toHaveText("Mála")
    })))

  it("ArrowDown highlights the first, arrows wrap, and Enter fills in the highlight", () =>
    run(Effect.gen(function*() {
      const s = yield* HtmlScene.make(Autocomplete, { ...props, value: "ap" })
      s.click(input)
        .expect(input).toHaveAttribute("aria-expanded", "true")
        .keydown(input, "ArrowDown")
        .expect(input).toHaveAttribute("aria-activedescendant", "a-suggestion-0")
        .expect(option("Apple")).toHaveAttribute("aria-selected", "true")
        .keydown(input, "ArrowUp")
        .expect(input).toHaveAttribute("aria-activedescendant", "a-suggestion-2")
        .keydown(input, "ArrowDown")
        .expect(input).toHaveAttribute("aria-activedescendant", "a-suggestion-0")
        .keydown(input, "Enter")
        .emitted(AutocompleteEvents.Changed({ value: "Apple" }))
        .expect(input).toHaveAttribute("aria-expanded", "false")
    })))

  it("Enter with nothing highlighted submits the typed text", () =>
    run(Effect.gen(function*() {
      const s = yield* HtmlScene.make(Autocomplete, { ...props, value: "ap" })
      s.keydown(input, "Enter")
        .emitted(AutocompleteEvents.Submitted({ value: "ap" }))
        .expect(input).toHaveAttribute("aria-expanded", "false")
    })))

  it("Escape closes the list, and a second Escape clears the text", () =>
    run(Effect.gen(function*() {
      const s = yield* HtmlScene.make(Autocomplete, { ...props, value: "ap" })
      s.type(input, "ap")
        .emitted(AutocompleteEvents.Changed({ value: "ap" }))
        .expect(input).toHaveAttribute("aria-expanded", "true")
        .keydown(input, "Escape")
        .expect(input).toHaveAttribute("aria-expanded", "false")
        .keydown(input, "Escape")
        .emitted(AutocompleteEvents.Changed({ value: "" }))
    })))

  it("startsWith matches the start only; none shows the app's list as given", () =>
    run(Effect.gen(function*() {
      const startsWith = yield* HtmlScene.make(Autocomplete, { ...props, value: "apple", filter: "startsWith" })
      startsWith.click(input)
        .expect(HtmlLocator.role("option")).toHaveCount(1)
        .expect(option("Apple")).toExist()
      const none = yield* HtmlScene.make(Autocomplete, { ...props, value: "zzz", filter: "none" })
      none.click(input)
        .expect(HtmlLocator.role("option")).toHaveCount(4)
    })))

  it("a disabled field is disabled", () =>
    run(Effect.gen(function*() {
      const s = yield* HtmlScene.make(Autocomplete, { ...props, value: "Apple", disabled: true })
      s.expect(input).toBeDisabled()
        .expect(input).toHaveAttribute("aria-expanded", "false")
    })))
})
