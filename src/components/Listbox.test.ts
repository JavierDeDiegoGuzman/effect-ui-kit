import { HtmlCommand } from "@effect/ui/html"
import { HtmlLocator, HtmlScene } from "@effect/ui/html/testing"
import { Locator } from "@effect/ui/testing"
import { Effect } from "effect"
import { assert, describe, it } from "vitest"
import { Listbox, ListboxEvents, ListboxOptionRef } from "./Listbox.ts"

const fruits = {
  id: "fruit",
  label: "Fruit",
  options: [
    { value: "apple", label: "Apple" },
    { value: "banana", label: "Banana" },
    { value: "cherry", label: "Cherry", disabled: true },
    { value: "date", label: "Date" },
    { value: "elderberry", label: "Elderberry" }
  ],
  value: ["apple"]
}

const toppings = {
  id: "toppings",
  label: "Pizza toppings",
  options: [
    { value: "basil", label: "Basil", description: "Fresh leaves" },
    { value: "cheese", label: "Extra cheese" },
    { value: "mushroom", label: "Mushroom", disabled: true },
    { value: "olive", label: "Olive" },
    { value: "onion", label: "Onion" }
  ],
  value: ["basil"],
  multiple: true
}

const option = (name: string) => HtmlLocator.role("option", { name })

const focusOn = (value: string) => ({ pending }: { pending: ReadonlyArray<unknown> }) =>
  assert.deepStrictEqual(
    pending.map((p) => (p as { readonly command: { readonly args: { readonly ref: { readonly key: string } } } }).command.args.ref.key),
    [ListboxOptionRef.at(value).key]
  )

describe("Listbox", () => {
  it("is a named listbox with the selected option selected and in the tab order", () =>
    Effect.gen(function*() {
      const s = yield* HtmlScene.make(Listbox, fruits)
      s.expect(HtmlLocator.role("listbox", { name: "Fruit" })).toHaveCount(1)
        .expect(HtmlLocator.role("listbox", { name: "Fruit" })).toHaveAttribute("id", "fruit")
        .expect(HtmlLocator.role("listbox", { name: "Fruit" })).toHaveAttribute("aria-multiselectable", false)
        .expect(option("Apple")).toHaveAttribute("aria-selected", "true")
        .expect(option("Apple")).toHaveAttribute("tabindex", "0")
        .expect(option("Banana")).toHaveAttribute("aria-selected", "false")
        .expect(option("Banana")).toHaveAttribute("tabindex", "-1")
        .expect(option("Cherry")).toHaveAttribute("aria-disabled", "true")
        .expect(option("Cherry")).toHaveAttribute("tabindex", "-1")
    }).pipe(Effect.scoped, Effect.runSync))

  it("is a multi-selectable list when multiple, each option described by its description", () =>
    Effect.gen(function*() {
      const s = yield* HtmlScene.make(Listbox, toppings)
      s.expect(HtmlLocator.role("listbox", { name: "Pizza toppings" })).toHaveAttribute("aria-multiselectable", "true")
        .expect(option("Basil")).toHaveAttribute("aria-selected", "true")
        .expect(option("Basil")).toHaveAttribute("aria-describedby", "toppings-basil-description")
        .expect(Locator.attr("id", "toppings-basil-description")).toHaveText("Fresh leaves")
        .expect(option("Extra cheese")).toHaveAttribute("aria-describedby", false)
    }).pipe(Effect.scoped, Effect.runSync))

  it("puts the tab stop on the first selected enabled option, else the first enabled one", () =>
    Effect.gen(function*() {
      // The selected option is disabled, so the first enabled one takes the tab stop.
      const disabledSelected = yield* HtmlScene.make(Listbox, { ...fruits, value: ["cherry"] })
      disabledSelected.expect(option("Apple")).toHaveAttribute("tabindex", "0")
      const none = yield* HtmlScene.make(Listbox, { ...fruits, value: [] })
      none.expect(option("Apple")).toHaveAttribute("tabindex", "0")
        .expect(option("Date")).toHaveAttribute("tabindex", "-1")
      const first = yield* HtmlScene.make(Listbox, { ...fruits, value: ["banana"] })
      first.expect(option("Banana")).toHaveAttribute("tabindex", "0")
        .expect(option("Apple")).toHaveAttribute("tabindex", "-1")
    }).pipe(Effect.scoped, Effect.runSync))

  it("a click picks an option in a single list, and a disabled one does nothing", () =>
    Effect.gen(function*() {
      const s = yield* HtmlScene.make(Listbox, fruits)
      s.click(option("Date")).emitted(ListboxEvents.Changed({ value: ["date"] }))
        .click(option("Cherry")).expectNone()
    }).pipe(Effect.scoped, Effect.runSync))

  it("a click moves no focus command but makes the clicked option the tab stop", () =>
    Effect.gen(function*() {
      const s = yield* HtmlScene.make(Listbox, { ...fruits, value: ["apple"] })
      // The Model keeps the focus, so the tab stop follows the click without a Command.
      s.click(option("Date")).emitted(ListboxEvents.Changed({ value: ["date"] })).expectNone()
    }).pipe(Effect.scoped, Effect.runSync))

  it("ArrowDown and ArrowUp select and move focus in a single list, skipping disabled options and wrapping", () =>
    Effect.gen(function*() {
      const s = yield* HtmlScene.make(Listbox, fruits)
      s.keydown(option("Apple"), "ArrowDown")
        .emitted(ListboxEvents.Changed({ value: ["banana"] }))
        .check(focusOn("banana"))
        .resolve(HtmlCommand.Focus, { found: true })
        .keydown(option("Banana"), "ArrowDown")
        .emitted(ListboxEvents.Changed({ value: ["date"] }))
        .check(focusOn("date"))
        .resolve(HtmlCommand.Focus, { found: true })
        .keydown(option("Apple"), "ArrowUp")
        .emitted(ListboxEvents.Changed({ value: ["elderberry"] }))
        .check(focusOn("elderberry"))
        .resolve(HtmlCommand.Focus, { found: true })
    }).pipe(Effect.scoped, Effect.runSync))

  it("Home and End select the first and last enabled option", () =>
    Effect.gen(function*() {
      const s = yield* HtmlScene.make(Listbox, { ...fruits, value: ["banana"] })
      s.keydown(option("Date"), "Home")
        .emitted(ListboxEvents.Changed({ value: ["apple"] }))
        .check(focusOn("apple"))
        .resolve(HtmlCommand.Focus, { found: true })
        .keydown(option("Apple"), "End")
        .emitted(ListboxEvents.Changed({ value: ["elderberry"] }))
        .check(focusOn("elderberry"))
        .resolve(HtmlCommand.Focus, { found: true })
    }).pipe(Effect.scoped, Effect.runSync))

  it("typing a letter selects the next option that starts with it in a single list", () =>
    Effect.gen(function*() {
      const s = yield* HtmlScene.make(Listbox, fruits)
      s.keydown(option("Apple"), "d").emitted(ListboxEvents.Changed({ value: ["date"] }))
        .check(focusOn("date"))
        .resolve(HtmlCommand.Focus, { found: true })
        .keydown(option("Date"), "e").emitted(ListboxEvents.Changed({ value: ["elderberry"] }))
        .check(focusOn("elderberry"))
        .resolve(HtmlCommand.Focus, { found: true })
    }).pipe(Effect.scoped, Effect.runSync))

  it("leaves Escape and Space in a single list, and modified letters, to the browser", () =>
    Effect.gen(function*() {
      const s = yield* HtmlScene.make(Listbox, fruits)
      s.keydown(option("Apple"), "Escape").expectIgnored()
        .keydown(option("Apple"), " ").expectIgnored()
        .keydown(option("Apple"), "a", { ctrl: true }).expectIgnored()
        .keydown(option("Apple"), "ArrowRight").expectIgnored()
    }).pipe(Effect.scoped, Effect.runSync))

  it("a multiple list moves focus with the arrows without changing the selection", () =>
    Effect.gen(function*() {
      const s = yield* HtmlScene.make(Listbox, toppings)
      s.keydown(option("Basil"), "ArrowDown")
        .check(focusOn("cheese"))
        .resolve(HtmlCommand.Focus, { found: true })
        .keydown(option("Extra cheese"), "End")
        .check(focusOn("onion"))
        .resolve(HtmlCommand.Focus, { found: true })
        .keydown(option("Basil"), "ArrowUp")
        .check(focusOn("onion"))
        .resolve(HtmlCommand.Focus, { found: true })
    }).pipe(Effect.scoped, Effect.runSync))

  it("Space toggles the focused option in a multiple list", () =>
    Effect.gen(function*() {
      const added = yield* HtmlScene.make(Listbox, toppings)
      added.keydown(option("Extra cheese"), " ")
        .emitted(ListboxEvents.Changed({ value: ["basil", "cheese"] }))
        .check(focusOn("cheese"))
        .resolve(HtmlCommand.Focus, { found: true })
      const removed = yield* HtmlScene.make(Listbox, toppings)
      removed.keydown(option("Basil"), " ").emitted(ListboxEvents.Changed({ value: [] }))
        .check(focusOn("basil"))
        .resolve(HtmlCommand.Focus, { found: true })
    }).pipe(Effect.scoped, Effect.runSync))

  it("Shift+ArrowDown extends the selection from the anchor and skips disabled options", () =>
    Effect.gen(function*() {
      const s = yield* HtmlScene.make(Listbox, toppings)
      s.keydown(option("Basil"), "ArrowDown", { shift: true })
        .emitted(ListboxEvents.Changed({ value: ["basil", "cheese"] }))
        .check(focusOn("cheese"))
        .resolve(HtmlCommand.Focus, { found: true })
        .keydown(option("Extra cheese"), "ArrowDown", { shift: true })
        .emitted(ListboxEvents.Changed({ value: ["basil", "cheese", "olive"] }))
        .check(focusOn("olive"))
        .resolve(HtmlCommand.Focus, { found: true })
    }).pipe(Effect.scoped, Effect.runSync))

  it("Ctrl+A selects every enabled option, and again clears them", () =>
    Effect.gen(function*() {
      const s = yield* HtmlScene.make(Listbox, toppings)
      s.keydown(option("Basil"), "a", { ctrl: true })
        .emitted(ListboxEvents.Changed({ value: ["basil", "cheese", "olive", "onion"] }))
        .expectNone()
      const all = yield* HtmlScene.make(Listbox, {
        ...toppings,
        value: ["basil", "cheese", "olive", "onion"]
      })
      all.keydown(option("Basil"), "a", { meta: true }).emitted(ListboxEvents.Changed({ value: [] })).expectNone()
    }).pipe(Effect.scoped, Effect.runSync))

  it("a click toggles in a multiple list, and a disabled one does nothing", () =>
    Effect.gen(function*() {
      const toggled = yield* HtmlScene.make(Listbox, toppings)
      toggled.click(option("Extra cheese")).emitted(ListboxEvents.Changed({ value: ["basil", "cheese"] }))
      const removed = yield* HtmlScene.make(Listbox, toppings)
      removed.click(option("Basil")).emitted(ListboxEvents.Changed({ value: [] }))
      const disabled = yield* HtmlScene.make(Listbox, toppings)
      disabled.click(option("Mushroom")).expectNone()
    }).pipe(Effect.scoped, Effect.runSync))

  it("a Shift range starts at the anchor, not at the focused option", () =>
    Effect.gen(function*() {
      // Choosing Onion sets the anchor; moving the focus with a plain arrow
      // leaves it there, so a later Shift range starts at Onion.
      const s = yield* HtmlScene.make(Listbox, toppings)
      s.click(option("Onion")).emitted(ListboxEvents.Changed({ value: ["basil", "onion"] }))
        .keydown(option("Onion"), "ArrowUp")
        .check(focusOn("olive"))
        .resolve(HtmlCommand.Focus, { found: true })
        .keydown(option("Olive"), "ArrowDown", { shift: true })
        .emitted(ListboxEvents.Changed({ value: ["basil", "onion"] }))
        .check(focusOn("onion"))
        .resolve(HtmlCommand.Focus, { found: true })
    }).pipe(Effect.scoped, Effect.runSync))

  it("typing in a multiple list moves focus without selecting", () =>
    Effect.gen(function*() {
      const s = yield* HtmlScene.make(Listbox, toppings)
      s.keydown(option("Basil"), "o")
        .check(focusOn("olive"))
        .resolve(HtmlCommand.Focus, { found: true })
    }).pipe(Effect.scoped, Effect.runSync))
})
