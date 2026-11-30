import { HtmlCommand } from "@effect/ui/html"
import { HtmlLocator, HtmlScene } from "@effect/ui/html/testing"
import { Locator } from "@effect/ui/testing"
import { Effect } from "effect"
import { assert, describe, it } from "vitest"
import { Toolbar, ToolbarEvents, ToolbarItemRef } from "./Toolbar.ts"

const editor = {
  id: "editor",
  label: "Text editor",
  items: [
    { _tag: "Button", value: "undo", label: "Undo", icon: "undo", iconOnly: true },
    { _tag: "Button", value: "redo", label: "Redo", icon: "redo", iconOnly: true },
    { _tag: "Separator", key: "history" },
    { _tag: "Toggle", value: "bold", label: "Bold", pressed: true },
    { _tag: "Toggle", value: "italic", label: "Italic", pressed: false },
    { _tag: "Toggle", value: "archive", label: "Archive", pressed: false, disabled: true },
    { _tag: "Separator", key: "insert" },
    { _tag: "Button", value: "link", label: "Link", disabled: true }
  ]
} as const

const layout = {
  id: "layout",
  label: "Layout",
  orientation: "vertical",
  items: [
    { _tag: "Button", value: "save", label: "Save" },
    { _tag: "Separator", key: "tools" },
    { _tag: "Toggle", value: "snap", label: "Snap", pressed: true },
    { _tag: "Toggle", value: "grid", label: "Grid", pressed: false }
  ]
} as const

const item = (name: string) => HtmlLocator.role("button", { name })

const focusOn = (value: string) => ({ pending }: { pending: ReadonlyArray<unknown> }) =>
  assert.deepStrictEqual(
    pending.map((p) => (p as { readonly command: { readonly args: { readonly ref: { readonly key: string } } } }).command.args.ref.key),
    [ToolbarItemRef.at(value).key]
  )

describe("Toolbar", () => {
  it("is a named toolbar with an orientation and one tab stop", () =>
    Effect.gen(function*() {
      const s = yield* HtmlScene.make(Toolbar, editor)
      s.expect(HtmlLocator.role("toolbar", { name: "Text editor" })).toHaveCount(1)
        .expect(HtmlLocator.role("toolbar", { name: "Text editor" })).toHaveAttribute("id", "editor")
        .expect(HtmlLocator.role("toolbar", { name: "Text editor" })).toHaveAttribute("aria-orientation", "horizontal")
        .expect(item("Undo")).toHaveAttribute("tabindex", "0")
        .expect(item("Redo")).toHaveAttribute("tabindex", "-1")
        .expect(item("Link")).toHaveAttribute("tabindex", "-1")
    }).pipe(Effect.scoped, Effect.runSync))

  it("names icon-only items and says whether each toggle is pressed", () =>
    Effect.gen(function*() {
      const s = yield* HtmlScene.make(Toolbar, editor)
      s.expect(item("Undo")).toHaveAccessibleName("Undo")
        .expect(item("Bold")).toHaveAttribute("aria-pressed", "true")
        .expect(item("Italic")).toHaveAttribute("aria-pressed", "false")
        .expect(item("Undo")).toHaveAttribute("aria-pressed", false)
    }).pipe(Effect.scoped, Effect.runSync))

  it("separators are separators, running across the toolbar", () =>
    Effect.gen(function*() {
      const s = yield* HtmlScene.make(Toolbar, editor)
      s.expect(HtmlLocator.role("separator")).toHaveCount(2)
        .expect(Locator.attr("id", "editor-history")).toHaveAttribute("aria-orientation", "vertical")
        .expect(Locator.attr("id", "editor-history")).toHaveAttribute("role", "separator")
    }).pipe(Effect.scoped, Effect.runSync))

  it("a disabled item says so with aria-disabled and stays in the tab order", () =>
    Effect.gen(function*() {
      const s = yield* HtmlScene.make(Toolbar, editor)
      s.expect(item("Link")).toHaveAttribute("aria-disabled", "true")
        .expect(item("Link")).toBeDisabled(false)
        .expect(item("Archive")).toHaveAttribute("aria-disabled", "true")
        .expect(item("Undo")).toHaveAttribute("aria-disabled", false)
    }).pipe(Effect.scoped, Effect.runSync))

  it("clicking a button emits Pressed", () =>
    Effect.gen(function*() {
      const s = yield* HtmlScene.make(Toolbar, editor)
      s.click(item("Undo")).emitted(ToolbarEvents.Pressed({ value: "undo" }))
    }).pipe(Effect.scoped, Effect.runSync))

  it("clicking a toggle emits Toggled with the opposite state", () =>
    Effect.gen(function*() {
      const s = yield* HtmlScene.make(Toolbar, editor)
      s.click(item("Italic")).emitted(ToolbarEvents.Toggled({ value: "italic", pressed: true }))
        .click(item("Bold")).emitted(ToolbarEvents.Toggled({ value: "bold", pressed: false }))
    }).pipe(Effect.scoped, Effect.runSync))

  it("clicking a disabled item does nothing", () =>
    Effect.gen(function*() {
      const s = yield* HtmlScene.make(Toolbar, editor)
      s.click(item("Link")).expectIgnored()
        .click(item("Archive")).expectIgnored()
    }).pipe(Effect.scoped, Effect.runSync))

  it("a disabled toolbar keeps its one tab stop, disables every item and ignores presses", () =>
    Effect.gen(function*() {
      const s = yield* HtmlScene.make(Toolbar, { ...editor, disabled: true })
      s.expect(item("Undo")).toHaveAttribute("tabindex", "0")
        .expect(item("Undo")).toHaveAttribute("aria-disabled", "true")
        .expect(item("Bold")).toHaveAttribute("aria-disabled", "true")
        .expect(item("Link")).toHaveAttribute("aria-disabled", "true")
        .click(item("Undo")).expectIgnored()
        .click(item("Bold")).expectIgnored()
    }).pipe(Effect.scoped, Effect.runSync))

  it("ArrowRight and ArrowLeft move focus over separators, never press, and wrap", () =>
    Effect.gen(function*() {
      const s = yield* HtmlScene.make(Toolbar, editor)
      s.keydown(item("Undo"), "ArrowRight")
        .check(focusOn("redo"))
        .resolve(HtmlCommand.Focus, { found: true })
        // The separator between Redo and Bold is skipped.
        .keydown(item("Redo"), "ArrowRight")
        .check(focusOn("bold"))
        .resolve(HtmlCommand.Focus, { found: true })
        .check(({ emitted }) => assert.deepStrictEqual(emitted, []))
        .keydown(item("Link"), "ArrowRight")
        .check(focusOn("undo"))
        .resolve(HtmlCommand.Focus, { found: true })
        .keydown(item("Undo"), "ArrowLeft")
        .check(focusOn("link"))
        .resolve(HtmlCommand.Focus, { found: true })
    }).pipe(Effect.scoped, Effect.runSync))

  it("Home and End move to the first and last items", () =>
    Effect.gen(function*() {
      const s = yield* HtmlScene.make(Toolbar, editor)
      s.keydown(item("Bold"), "Home")
        .check(focusOn("undo"))
        .resolve(HtmlCommand.Focus, { found: true })
        .keydown(item("Undo"), "End")
        .check(focusOn("link"))
        .resolve(HtmlCommand.Focus, { found: true })
    }).pipe(Effect.scoped, Effect.runSync))

  it("arrows reach disabled items instead of skipping them", () =>
    Effect.gen(function*() {
      const s = yield* HtmlScene.make(Toolbar, editor)
      s.keydown(item("Italic"), "ArrowRight")
        .check(focusOn("archive"))
        .resolve(HtmlCommand.Focus, { found: true })
        .keydown(item("Archive"), "ArrowRight")
        .check(focusOn("link"))
        .resolve(HtmlCommand.Focus, { found: true })
    }).pipe(Effect.scoped, Effect.runSync))

  it("puts the tab stop on the first enabled item when the first one is disabled", () =>
    Effect.gen(function*() {
      const s = yield* HtmlScene.make(Toolbar, {
        id: "actions",
        label: "Actions",
        items: [
          { _tag: "Button", value: "cut", label: "Cut", disabled: true },
          { _tag: "Button", value: "copy", label: "Copy" }
        ]
      })
      s.expect(item("Cut")).toHaveAttribute("tabindex", "-1")
        .expect(item("Copy")).toHaveAttribute("tabindex", "0")
    }).pipe(Effect.scoped, Effect.runSync))

  it("records the focused item as the tab stop", () =>
    Effect.gen(function*() {
      const s = yield* HtmlScene.make(Toolbar, editor)
      s.focus(item("Italic"))
        .expect(item("Italic")).toHaveAttribute("tabindex", "0")
        .expect(item("Undo")).toHaveAttribute("tabindex", "-1")
        .focus(item("Redo"))
        .expect(item("Redo")).toHaveAttribute("tabindex", "0")
        .expect(item("Italic")).toHaveAttribute("tabindex", "-1")
    }).pipe(Effect.scoped, Effect.runSync))

  it("a vertical toolbar moves with ArrowDown and ArrowUp, and ignores the horizontal arrows", () =>
    Effect.gen(function*() {
      const s = yield* HtmlScene.make(Toolbar, layout)
      s.expect(HtmlLocator.role("toolbar", { name: "Layout" })).toHaveAttribute("aria-orientation", "vertical")
        .expect(HtmlLocator.role("separator")).toHaveAttribute("aria-orientation", "horizontal")
        .keydown(item("Snap"), "ArrowDown")
        .check(focusOn("grid"))
        .resolve(HtmlCommand.Focus, { found: true })
        .keydown(item("Snap"), "ArrowUp")
        .check(focusOn("save"))
        .resolve(HtmlCommand.Focus, { found: true })
        .keydown(item("Snap"), "ArrowRight")
        .expectIgnored()
    }).pipe(Effect.scoped, Effect.runSync))

  it("leaves other keys and modified arrows to the browser", () =>
    Effect.gen(function*() {
      const s = yield* HtmlScene.make(Toolbar, editor)
      s.keydown(item("Undo"), "a").expectIgnored()
        .keydown(item("Undo"), "ArrowRight", { shift: true }).expectIgnored()
        .keydown(item("Undo"), "ArrowDown").expectIgnored()
    }).pipe(Effect.scoped, Effect.runSync))
})