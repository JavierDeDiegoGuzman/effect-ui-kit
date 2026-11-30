import { HtmlCommand } from "@effect/ui/html"
import { HtmlLocator, HtmlScene } from "@effect/ui/html/testing"
import { Effect } from "effect"
import { assert, describe, it } from "vitest"
import { ToggleGroup, ToggleGroupEvents, ToggleGroupItemRef } from "./ToggleGroup.ts"

const formatting = {
  id: "formatting",
  label: "Formatting",
  items: [
    { value: "bold", label: "Bold" },
    { value: "italic", label: "Italic", disabled: true },
    { value: "underline", label: "Underline" },
    { value: "strike", label: "Strike" }
  ],
  value: ["bold"],
  multiple: true
}

const alignment = {
  id: "alignment",
  label: "Text alignment",
  items: [
    { value: "left", label: "Left" },
    { value: "center", label: "Center" },
    { value: "right", label: "Right" }
  ],
  value: ["left"]
}

const density = {
  id: "density",
  label: "Density",
  items: [
    { value: "compact", label: "Compact" },
    { value: "cozy", label: "Cozy" },
    { value: "roomy", label: "Roomy" }
  ],
  value: ["cozy"],
  orientation: "vertical" as const
}

const item = (name: string) => HtmlLocator.role("button", { name })

const focusOn = (value: string) => ({ pending }: { pending: ReadonlyArray<unknown> }) =>
  assert.deepStrictEqual(
    pending.map((p) => (p as { readonly command: { readonly args: { readonly ref: { readonly key: string } } } }).command.args.ref.key),
    [ToggleGroupItemRef.at(value).key]
  )

describe("ToggleGroup", () => {
  it("is a named group with the pressed item pressed and the only tab stop", () =>
    Effect.gen(function*() {
      const s = yield* HtmlScene.make(ToggleGroup, formatting)
      s.expect(HtmlLocator.role("group", { name: "Formatting" })).toHaveCount(1)
        .expect(HtmlLocator.role("group", { name: "Formatting" })).toHaveAttribute("id", "formatting")
        .expect(item("Bold")).toHaveAttribute("aria-pressed", "true")
        .expect(item("Bold")).toHaveAttribute("tabindex", "0")
        .expect(item("Underline")).toHaveAttribute("aria-pressed", "false")
        .expect(item("Underline")).toHaveAttribute("tabindex", "-1")
        .expect(item("Italic")).toBeDisabled()
    }).pipe(Effect.scoped, Effect.runSync))

  it("puts the tab stop on the pressed item, not on the first one", () =>
    Effect.gen(function*() {
      const s = yield* HtmlScene.make(ToggleGroup, { ...formatting, value: ["underline"] })
      s.expect(item("Underline")).toHaveAttribute("tabindex", "0")
        .expect(item("Bold")).toHaveAttribute("tabindex", "-1")
    }).pipe(Effect.scoped, Effect.runSync))

  it("clicking an unpressed item adds it, in the items' order", () =>
    Effect.gen(function*() {
      const s = yield* HtmlScene.make(ToggleGroup, formatting)
      s.click(item("Underline"))
        .emitted(ToggleGroupEvents.Changed({ value: ["bold", "underline"] }))
    }).pipe(Effect.scoped, Effect.runSync))

  it("clicking a pressed item unpresses it", () =>
    Effect.gen(function*() {
      const s = yield* HtmlScene.make(ToggleGroup, formatting)
      s.click(item("Bold")).emitted(ToggleGroupEvents.Changed({ value: [] }))
    }).pipe(Effect.scoped, Effect.runSync))

  it("single mode replaces the pressed item, and pressing it again clears the value", () =>
    Effect.gen(function*() {
      const first = yield* HtmlScene.make(ToggleGroup, alignment)
      first.click(item("Center")).emitted(ToggleGroupEvents.Changed({ value: ["center"] }))
      const pressed = yield* HtmlScene.make(ToggleGroup, { ...alignment, value: ["center"] })
      pressed.click(item("Center")).emitted(ToggleGroupEvents.Changed({ value: [] }))
    }).pipe(Effect.scoped, Effect.runSync))

  it("ArrowRight and ArrowLeft move focus without pressing, skipping disabled items and wrapping", () =>
    Effect.gen(function*() {
      const s = yield* HtmlScene.make(ToggleGroup, formatting)
      s.keydown(item("Bold"), "ArrowRight")
        .check(focusOn("underline"))
        .resolve(HtmlCommand.Focus, { found: true })
        .keydown(item("Bold"), "ArrowLeft")
        .check(focusOn("strike"))
        .resolve(HtmlCommand.Focus, { found: true })
        .keydown(item("Strike"), "ArrowRight")
        .check(focusOn("bold"))
        .resolve(HtmlCommand.Focus, { found: true })
    }).pipe(Effect.scoped, Effect.runSync))

  it("Home and End move to the first and last enabled item", () =>
    Effect.gen(function*() {
      const s = yield* HtmlScene.make(ToggleGroup, formatting)
      s.keydown(item("Underline"), "Home")
        .check(focusOn("bold"))
        .resolve(HtmlCommand.Focus, { found: true })
        .keydown(item("Bold"), "End")
        .check(focusOn("strike"))
        .resolve(HtmlCommand.Focus, { found: true })
    }).pipe(Effect.scoped, Effect.runSync))

  it("leaves other keys and modified arrows to the browser", () =>
    Effect.gen(function*() {
      const s = yield* HtmlScene.make(ToggleGroup, formatting)
      s.keydown(item("Bold"), "a").expectIgnored()
        .keydown(item("Bold"), "ArrowRight", { shift: true }).expectIgnored()
        .keydown(item("Bold"), "ArrowDown").expectIgnored()
    }).pipe(Effect.scoped, Effect.runSync))

  it("a vertical group moves with ArrowDown and ArrowUp, and ignores the horizontal arrows", () =>
    Effect.gen(function*() {
      const s = yield* HtmlScene.make(ToggleGroup, density)
      s.keydown(item("Cozy"), "ArrowDown")
        .check(focusOn("roomy"))
        .resolve(HtmlCommand.Focus, { found: true })
        .keydown(item("Cozy"), "ArrowUp")
        .check(focusOn("compact"))
        .resolve(HtmlCommand.Focus, { found: true })
        .keydown(item("Cozy"), "ArrowRight")
        .expectIgnored()
    }).pipe(Effect.scoped, Effect.runSync))
})
