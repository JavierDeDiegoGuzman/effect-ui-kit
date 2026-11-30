import { HtmlCommand } from "@effect/ui/html"
import { HtmlLocator, HtmlScene } from "@effect/ui/html/testing"
import { Effect } from "effect"
import { assert, describe, it } from "vitest"
import { Tabs, TabsEvents, TabsTab } from "./Tabs.ts"

const props = {
  id: "t",
  label: "Settings",
  value: "account",
  tabs: [
    { value: "account", label: "Account" },
    { value: "billing", label: "Billing", disabled: true },
    { value: "password", label: "Password" },
    { value: "team", label: "Team" }
  ]
}

const tab = (name: string) => HtmlLocator.role("tab", { name })

describe("Tabs", () => {
  it("is a named tablist; only the selected tab is selected and in the tab order", () =>
    Effect.gen(function*() {
      const s = yield* HtmlScene.make(Tabs, props)
      s.expect(HtmlLocator.role("tablist", { name: "Settings" })).toHaveCount(1)
        .expect(tab("Account")).toHaveAttribute("aria-selected", "true")
        .expect(tab("Account")).toHaveAttribute("tabindex", "0")
        .expect(tab("Password")).toHaveAttribute("aria-selected", "false")
        .expect(tab("Password")).toHaveAttribute("tabindex", "-1")
        .expect(tab("Account")).toHaveAttribute("aria-controls", "t-panel-account")
    }).pipe(Effect.scoped, Effect.runSync))

  it("clicking a tab picks it", () =>
    Effect.gen(function*() {
      const s = yield* HtmlScene.make(Tabs, props)
      s.click(tab("Team")).emitted(TabsEvents.Picked({ value: "team" }))
    }).pipe(Effect.scoped, Effect.runSync))

  it("ArrowRight skips the disabled tab, picks the next one and moves focus to it", () =>
    Effect.gen(function*() {
      const s = yield* HtmlScene.make(Tabs, props)
      s.keydown(tab("Account"), "ArrowRight")
        .emitted(TabsEvents.Picked({ value: "password" }))
        // Refs hold a function, so they don't compare by value: read the focused ref's key.
        .check(({ pending }) => assert.deepStrictEqual(pending.map((p) => (p.command.args as { readonly ref: { readonly key: string } }).ref.key), [TabsTab.at("password").key]))
        .resolve(HtmlCommand.Focus, { found: true })
    }).pipe(Effect.scoped, Effect.runSync))

  it("ArrowLeft wraps to the last tab, and End jumps to it", () =>
    Effect.gen(function*() {
      const s = yield* HtmlScene.make(Tabs, props)
      s.keydown(tab("Account"), "ArrowLeft").emitted(TabsEvents.Picked({ value: "team" }))
        .resolve(HtmlCommand.Focus, { found: true })
        .keydown(tab("Account"), "End").emitted(TabsEvents.Picked({ value: "team" }))
        .resolve(HtmlCommand.Focus, { found: true })
    }).pipe(Effect.scoped, Effect.runSync))

  it("other keys are left alone", () =>
    Effect.gen(function*() {
      const s = yield* HtmlScene.make(Tabs, props)
      s.keydown(tab("Account"), "a").expectIgnored()
    }).pipe(Effect.scoped, Effect.runSync))
})
