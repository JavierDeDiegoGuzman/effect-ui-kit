import { HtmlCommand as Cmd } from "@effect/ui/html"
import { HtmlLocator, HtmlScene } from "@effect/ui/html/testing"
import { Effect } from "effect"
import { assert, describe, it } from "vitest"
import { Menubar, MenubarEvents, MenubarItemRef, MenubarTriggerRef } from "./Menubar.ts"

const props = {
  id: "mb",
  label: "Application",
  menus: [
    {
      value: "file",
      label: "File",
      items: [
        { value: "new", label: "New" },
        { value: "open", label: "Open" },
        { value: "save", label: "Save", disabled: true },
        { value: "close", label: "Close", separatorBefore: true }
      ]
    },
    {
      value: "edit",
      label: "Edit",
      items: [
        { value: "undo", label: "Undo" },
        { value: "redo", label: "Redo" },
        { value: "paste", label: "Paste", disabled: true }
      ]
    },
    {
      value: "view",
      label: "View",
      items: [
        { value: "grid", label: "Show grid", checked: true },
        { value: "rulers", label: "Show rulers", checked: false }
      ]
    },
    {
      value: "help",
      label: "Help",
      items: [
        { value: "docs", label: "Docs", disabled: true },
        { value: "about", label: "About" }
      ]
    }
  ]
}

// Triggers and items are both `menuitem`; names are unique in these props.
const menuitem = (name: string) => HtmlLocator.role("menuitem", { name })

type Pending = { readonly pending: ReadonlyArray<{ readonly command: { readonly args: unknown } }> }
const focusedKeys = ({ pending }: Pending) => pending.map((p) => (p.command.args as { readonly ref: { readonly key: string } }).ref.key)

describe("Menubar", () => {
  it("is a named menubar of menu items; only the first trigger is in the tab order", () =>
    Effect.gen(function*() {
      const s = yield* HtmlScene.make(Menubar, props)
      s.expect(HtmlLocator.role("menubar", { name: "Application" })).toHaveCount(1)
        .expect(menuitem("File")).toHaveAttribute("aria-haspopup", "menu")
        .expect(menuitem("File")).toHaveAttribute("aria-expanded", "false")
        .expect(menuitem("File")).toHaveAttribute("tabindex", "0")
        .expect(menuitem("Edit")).toHaveAttribute("tabindex", "-1")
    }).pipe(Effect.scoped, Effect.runSync))

  it("ArrowRight and ArrowLeft wrap the tab stop; Home and End jump; a letter finds a trigger", () =>
    Effect.gen(function*() {
      const s = yield* HtmlScene.make(Menubar, props)
      s.keydown(menuitem("File"), "ArrowRight")
        .check((c) => assert.deepStrictEqual(focusedKeys(c), [MenubarTriggerRef.at("edit").key]))
        .resolve(Cmd.Focus, { found: true })
        .expect(menuitem("Edit")).toHaveAttribute("tabindex", "0")
        .keydown(menuitem("Edit"), "ArrowLeft")
        .check((c) => assert.deepStrictEqual(focusedKeys(c), [MenubarTriggerRef.at("file").key]))
        .resolve(Cmd.Focus, { found: true })
        .keydown(menuitem("File"), "Home")
        .check((c) => assert.deepStrictEqual(focusedKeys(c), [MenubarTriggerRef.at("file").key]))
        .resolve(Cmd.Focus, { found: true })
        .keydown(menuitem("File"), "End")
        .check((c) => assert.deepStrictEqual(focusedKeys(c), [MenubarTriggerRef.at("help").key]))
        .resolve(Cmd.Focus, { found: true })
        .keydown(menuitem("Help"), "v")
        .check((c) => assert.deepStrictEqual(focusedKeys(c), [MenubarTriggerRef.at("view").key]))
        .resolve(Cmd.Focus, { found: true })
    }).pipe(Effect.scoped, Effect.runSync))

  it("ArrowDown opens on the first enabled item; ArrowUp on the last", () =>
    Effect.gen(function*() {
      const s = yield* HtmlScene.make(Menubar, props)
      s.keydown(menuitem("File"), "ArrowDown")
        .check((c) => assert.deepStrictEqual(focusedKeys(c), [MenubarItemRef.at("file/new").key]))
        .resolve(Cmd.Focus, { found: true })
        .expect(menuitem("File")).toHaveAttribute("aria-expanded", "true")
        .expect(menuitem("New")).toHaveAttribute("tabindex", "-1")
        .keydown(menuitem("New"), "Escape")
        .resolve(Cmd.Focus, { found: true })
        .keydown(menuitem("File"), "ArrowUp")
        .check((c) => assert.deepStrictEqual(focusedKeys(c), [MenubarItemRef.at("file/close").key]))
        .resolve(Cmd.Focus, { found: true })
        .keydown(menuitem("Close"), "Escape")
        .resolve(Cmd.Focus, { found: true })
        .keydown(menuitem("Help"), "ArrowDown")
        .check((c) => assert.deepStrictEqual(focusedKeys(c), [MenubarItemRef.at("help/about").key]))
        .resolve(Cmd.Focus, { found: true })
    }).pipe(Effect.scoped, Effect.runSync))

  it("ArrowRight inside a menu opens the next menu at its first item; ArrowLeft the previous", () =>
    Effect.gen(function*() {
      const s = yield* HtmlScene.make(Menubar, props)
      s.keydown(menuitem("File"), "ArrowDown").resolve(Cmd.Focus, { found: true })
        .keydown(menuitem("New"), "ArrowRight")
        .check((c) => assert.deepStrictEqual(focusedKeys(c), [MenubarItemRef.at("edit/undo").key]))
        .resolve(Cmd.Focus, { found: true })
        .expect(menuitem("Edit")).toHaveAttribute("aria-expanded", "true")
        .expect(menuitem("File")).toHaveAttribute("aria-expanded", "false")
        .keydown(menuitem("Undo"), "ArrowLeft")
        .check((c) => assert.deepStrictEqual(focusedKeys(c), [MenubarItemRef.at("file/new").key]))
        .resolve(Cmd.Focus, { found: true })
    }).pipe(Effect.scoped, Effect.runSync))

  it("Enter picks: emits the menu and value, closes and focuses the trigger", () =>
    Effect.gen(function*() {
      const s = yield* HtmlScene.make(Menubar, props)
      s.keydown(menuitem("File"), "ArrowDown").resolve(Cmd.Focus, { found: true })
        .keydown(menuitem("New"), "Enter")
        .emitted(MenubarEvents.Picked({ menu: "file", value: "new" }))
        .check((c) => assert.deepStrictEqual(focusedKeys(c), [MenubarTriggerRef.at("file").key]))
        .resolve(Cmd.Focus, { found: true })
        .expect(menuitem("File")).toHaveAttribute("aria-expanded", "false")
    }).pipe(Effect.scoped, Effect.runSync))

  it("Escape closes the menu and focuses its trigger", () =>
    Effect.gen(function*() {
      const s = yield* HtmlScene.make(Menubar, props)
      s.click(menuitem("Edit")).resolve(Cmd.Focus, { found: true })
        .keydown(menuitem("Undo"), "Escape")
        .check((c) => assert.deepStrictEqual(focusedKeys(c), [MenubarTriggerRef.at("edit").key]))
        .resolve(Cmd.Focus, { found: true })
        .expect(menuitem("Edit")).toHaveAttribute("aria-expanded", "false")
    }).pipe(Effect.scoped, Effect.runSync))

  it("clicking a trigger toggles its menu; clicking an item picks it", () =>
    Effect.gen(function*() {
      const s = yield* HtmlScene.make(Menubar, props)
      s.click(menuitem("File")).resolve(Cmd.Focus, { found: true })
        .expect(menuitem("File")).toHaveAttribute("aria-expanded", "true")
        .click(menuitem("File"))
        .check((c) => assert.deepStrictEqual(focusedKeys(c), [MenubarTriggerRef.at("file").key]))
        .resolve(Cmd.Focus, { found: true })
        .expect(menuitem("File")).toHaveAttribute("aria-expanded", "false")
        .click(menuitem("Edit")).resolve(Cmd.Focus, { found: true })
        .click(menuitem("Redo"))
        .emitted(MenubarEvents.Picked({ menu: "edit", value: "redo" }))
        .resolve(Cmd.Focus, { found: true })
    }).pipe(Effect.scoped, Effect.runSync))

  it("a disabled item stays focusable and does nothing; a checkbox item emits and stays open", () =>
    Effect.gen(function*() {
      const s = yield* HtmlScene.make(Menubar, props)
      s.click(menuitem("Edit")).resolve(Cmd.Focus, { found: true })
        .click(menuitem("Paste")).expectNone()
        .keydown(menuitem("Paste"), "Enter").expectNone()
        .click(menuitem("Edit")).resolve(Cmd.Focus, { found: true })
        .click(menuitem("View")).resolve(Cmd.Focus, { found: true })
        .click(HtmlLocator.role("menuitemcheckbox", { name: "Show grid" }))
        .emitted(MenubarEvents.Picked({ menu: "view", value: "grid" }))
        .expectNone()
        .expect(menuitem("View")).toHaveAttribute("aria-expanded", "true")
        .expect(HtmlLocator.role("menuitemcheckbox", { name: "Show grid" })).toHaveAttribute("aria-checked", "true")
    }).pipe(Effect.scoped, Effect.runSync))

  it("other keys are left alone", () =>
    Effect.gen(function*() {
      const s = yield* HtmlScene.make(Menubar, props)
      s.keydown(menuitem("File"), "PageDown").expectIgnored()
    }).pipe(Effect.scoped, Effect.runSync))
})
