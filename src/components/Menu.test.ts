import { HtmlLocator, HtmlScene } from "@effect/ui/html/testing"
import { HtmlCommand as Cmd } from "@effect/ui/html"
import { Effect } from "effect"
import { assert, describe, it } from "vitest"
import { Menu, MenuEvents, MenuItemRef, MenuTrigger } from "./Menu.ts"

const props = {
  id: "m",
  label: "File",
  items: [
    { value: "new", label: "New" },
    { value: "share", label: "Share", disabled: true },
    { value: "grid", label: "Grid", checked: true }
  ]
}

type Pending = { readonly pending: ReadonlyArray<{ readonly command: { readonly args: unknown } }> }
const focusedKeys = ({ pending }: Pending) => pending.map((p) => (p.command.args as { readonly ref: { readonly key: string } }).ref.key)

describe("Menu", () => {
  it("the trigger advertises a menu; ArrowDown opens it on the first item", () =>
    Effect.gen(function*() {
      const s = yield* HtmlScene.make(Menu, props)
      s.expect(HtmlLocator.role("button", { name: "File" })).toHaveAttribute("aria-haspopup", "menu")
        .keydown(HtmlLocator.role("button", { name: "File" }), "ArrowDown")
        .check((c) => assert.deepStrictEqual(focusedKeys(c), [MenuItemRef.at("new").key]))
        .resolve(Cmd.Focus, { found: true })
        .expect(HtmlLocator.role("menuitem", { name: "New" })).toHaveAttribute("tabindex", "-1")
    }).pipe(Effect.scoped, Effect.runSync))

  it("Enter on an item emits Picked and returns focus to the trigger", () =>
    Effect.gen(function*() {
      const s = yield* HtmlScene.make(Menu, props)
      s.keydown(HtmlLocator.role("button", { name: "File" }), "ArrowDown").resolve(Cmd.Focus, { found: true })
        .keydown(HtmlLocator.role("menuitem", { name: "New" }), "Enter")
        .emitted(MenuEvents.Picked({ value: "new" }))
        .check((c) => assert.deepStrictEqual(focusedKeys(c), [MenuTrigger.key]))
        .resolve(Cmd.Focus, { found: true })
    }).pipe(Effect.scoped, Effect.runSync))

  it("a disabled item does nothing; a checkbox item emits and stays open", () =>
    Effect.gen(function*() {
      const s = yield* HtmlScene.make(Menu, props)
      s.keydown(HtmlLocator.role("button", { name: "File" }), "ArrowDown").resolve(Cmd.Focus, { found: true })
        .click(HtmlLocator.role("menuitem", { name: "Share" })).expectNone()
        .click(HtmlLocator.role("menuitemcheckbox", { name: "Grid" }))
        .emitted(MenuEvents.Picked({ value: "grid" }))
        .expectNone()
        .expect(HtmlLocator.role("menuitemcheckbox", { name: "Grid" })).toHaveAttribute("aria-checked", "true")
    }).pipe(Effect.scoped, Effect.runSync))
})
