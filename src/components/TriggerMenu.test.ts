import { HtmlCommand } from "@effect/ui/html"
import { HtmlLocator, HtmlScene } from "@effect/ui/html/testing"
import { Effect, type Scope } from "effect"
import { assert, describe, it } from "vitest"
import { TriggerMenu, TriggerMenuEvents } from "./TriggerMenu.ts"

const people = ["Ada Lovelace", "Grace Hopper", "Alan Turing", "Katherine Johnson", "Margaret Hamilton"]
  .map((label) => ({ value: label.toLowerCase().replace(/\s+/g, "-"), label }))

const commands = [
  { value: "giphy", label: "/giphy", insert: "/giphy" },
  { value: "shrug", label: "/shrug", insert: "/shrug ¯\\_(ツ)_/¯" }
]

const props = {
  id: "tm",
  label: "Comment",
  value: "",
  triggers: [
    { char: "@", label: "People", options: people },
    { char: "/", label: "Commands", options: commands }
  ]
}
const input = HtmlLocator.role("combobox", { name: "Comment" })
const option = (name: string) => HtmlLocator.role("option", { name })
const run = (test: Effect.Effect<void, never, Scope.Scope>) => test.pipe(Effect.scoped, Effect.runSync)

/** Types `text` with the caret at `caret`, as a browser sends it. */
const typeAt = (caret: number) => ({ selectionStart: caret, selectionEnd: caret })

describe("TriggerMenu", () => {
  it("a trigger after whitespace opens its list, narrows it and highlights the first match; Enter inserts it", () =>
    run(Effect.gen(function*() {
      const s = yield* HtmlScene.make(TriggerMenu, { ...props, value: "Hi @gr" })
      s.expect(input).toHaveAttribute("aria-expanded", "false")
        .type(input, "Hi @gr", typeAt(6))
        .emitted(TriggerMenuEvents.Changed({ value: "Hi @gr" }))
        .expect(input).toHaveAttribute("aria-expanded", "true")
        .expect(input).toHaveAttribute("aria-activedescendant", "tm-option-0")
        .expect(HtmlLocator.role("listbox", { name: "People" })).toExist()
        .expect(HtmlLocator.role("option")).toHaveCount(1)
        .expect(option("Grace Hopper")).toHaveAttribute("aria-selected", "true")
        .keydown(input, "Enter")
        .emitted(TriggerMenuEvents.Changed({ value: "Hi @Grace Hopper " }))
        .expect(input).toHaveAttribute("aria-expanded", "false")
        // The caret lands right after the inserted text.
        .check(({ pending }) =>
          assert.strictEqual(
            (pending[0]!.command.args as { readonly options?: { readonly start?: number } }).options?.start,
            "Hi @Grace Hopper ".length
          )
        )
        .resolve(HtmlCommand.Select, { found: true })
    })))

  it("a trigger inside a word or followed by a space doesn't open", () =>
    run(Effect.gen(function*() {
      const midWord = yield* HtmlScene.make(TriggerMenu, props)
      midWord.type(input, "a@b", typeAt(3))
        .emitted(TriggerMenuEvents.Changed({ value: "a@b" }))
        .expect(input).toHaveAttribute("aria-expanded", "false")
        .expect(HtmlLocator.role("option")).toBeAbsent()
      const afterSpace = yield* HtmlScene.make(TriggerMenu, props)
      afterSpace.type(input, "Hi @ ", typeAt(5))
        .emitted(TriggerMenuEvents.Changed({ value: "Hi @ " }))
        .expect(input).toHaveAttribute("aria-expanded", "false")
        .expect(HtmlLocator.role("option")).toBeAbsent()
    })))

  it("a query that matches nothing closes the list", () =>
    run(Effect.gen(function*() {
      const s = yield* HtmlScene.make(TriggerMenu, { ...props, value: "Hi @zzz" })
      s.type(input, "Hi @zzz", typeAt(7))
        .emitted(TriggerMenuEvents.Changed({ value: "Hi @zzz" }))
        .expect(input).toHaveAttribute("aria-expanded", "false")
        .expect(HtmlLocator.role("option")).toBeAbsent()
    })))

  it("ArrowDown and ArrowUp move the highlight and wrap", () =>
    run(Effect.gen(function*() {
      const s = yield* HtmlScene.make(TriggerMenu, { ...props, value: "@" })
      s.type(input, "@", typeAt(1))
        .emitted(TriggerMenuEvents.Changed({ value: "@" }))
        .expect(input).toHaveAttribute("aria-activedescendant", "tm-option-0")
        .keydown(input, "ArrowDown")
        .expect(input).toHaveAttribute("aria-activedescendant", "tm-option-1")
        .expect(option("Grace Hopper")).toHaveAttribute("aria-selected", "true")
        .keydown(input, "ArrowUp")
        .expect(input).toHaveAttribute("aria-activedescendant", "tm-option-0")
        .keydown(input, "ArrowUp")
        .expect(input).toHaveAttribute("aria-activedescendant", "tm-option-4")
    })))

  it("a second trigger opens its own list, named by its label, and its options insert as given", () =>
    run(Effect.gen(function*() {
      const s = yield* HtmlScene.make(TriggerMenu, { ...props, value: "/sh" })
      s.type(input, "/sh", typeAt(3))
        .emitted(TriggerMenuEvents.Changed({ value: "/sh" }))
        .expect(HtmlLocator.role("listbox", { name: "Commands" })).toExist()
        .expect(HtmlLocator.role("option")).toHaveCount(1)
        .keydown(input, "Enter")
        .emitted(TriggerMenuEvents.Changed({ value: "/shrug ¯\\_(ツ)_/¯ " }))
        .resolve(HtmlCommand.Select, { found: true })
    })))

  it("Escape closes the list and sends nothing", () =>
    run(Effect.gen(function*() {
      const s = yield* HtmlScene.make(TriggerMenu, { ...props, value: "Hi @gr" })
      s.type(input, "Hi @gr", typeAt(6))
        .emitted(TriggerMenuEvents.Changed({ value: "Hi @gr" }))
        .keydown(input, "Escape")
        .expect(input).toHaveAttribute("aria-expanded", "false")
    })))

  it("a click on an option inserts it", () =>
    run(Effect.gen(function*() {
      const s = yield* HtmlScene.make(TriggerMenu, { ...props, value: "Hi @al" })
      s.type(input, "Hi @al", typeAt(6))
        .emitted(TriggerMenuEvents.Changed({ value: "Hi @al" }))
        .click(option("Alan Turing"))
        .emitted(TriggerMenuEvents.Changed({ value: "Hi @Alan Turing " }))
        .resolve(HtmlCommand.Select, { found: true })
    })))

  it("Enter with the list closed is left to the browser", () =>
    run(Effect.gen(function*() {
      const s = yield* HtmlScene.make(TriggerMenu, { ...props, value: "Hello" })
      s.keydown(input, "Enter").expectIgnored()
    })))
})
