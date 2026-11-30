import { HtmlCommand as Cmd } from "@effect/ui/html"
import { HtmlLocator, HtmlScene } from "@effect/ui/html/testing"
import { Locator } from "@effect/ui/testing"
import { Effect } from "effect"
import { assert, describe, it } from "vitest"
import {
  NavigationMenu,
  NavigationMenuLinkRef,
  NavigationMenuTopLinkRef,
  NavigationMenuTriggerRef
} from "./NavigationMenu.ts"

const props = {
  id: "nav",
  items: [
    { _tag: "Link" as const, value: "home", label: "Home", href: "#home", current: true },
    {
      _tag: "Panel" as const,
      value: "products",
      label: "Products",
      links: [
        { label: "Analytics", href: "#analytics", description: "Traffic and funnels." },
        { label: "Reports", href: "#reports" },
        { label: "Dashboards", href: "#dashboards" }
      ]
    },
    {
      _tag: "Panel" as const,
      value: "resources",
      label: "Resources",
      links: [{ label: "Guides", href: "#guides" }]
    },
    { _tag: "Link" as const, value: "pricing", label: "Pricing", href: "#pricing" }
  ]
}

const trigger = (name: string) => HtmlLocator.role("button", { name })
const home = HtmlLocator.role("link", { name: "Home" })
const pricing = HtmlLocator.role("link", { name: "Pricing" })
const products = trigger("Products")
const resources = trigger("Resources")
const analytics = Locator.attr("href", "#analytics")
const reports = Locator.attr("href", "#reports")
const dashboards = Locator.attr("href", "#dashboards")
const hover = (pointerType: "mouse" | "touch") => ({ pointerType })

type Pending = { readonly pending: ReadonlyArray<{ readonly command: { readonly args: unknown } }> }
const focusedKeys = ({ pending }: Pending) =>
  pending.map((p) => (p.command.args as { readonly ref: { readonly key: string } }).ref.key)

describe("NavigationMenu", () => {
  it("is a named navigation landmark of links and disclosure buttons", () =>
    Effect.gen(function*() {
      const s = yield* HtmlScene.make(NavigationMenu, props)
      s.expect(HtmlLocator.role("navigation", { name: "Main" })).toHaveAttribute("aria-label", "Main")
        .expect(home).toHaveAttribute("href", "#home")
        .expect(home).toHaveAttribute("aria-current", "page")
        .expect(pricing).toHaveAttribute("aria-current", false)
        .expect(products).toHaveAttribute("aria-expanded", "false")
        .expect(products).toHaveAttribute("aria-controls", "nav-panel-products")
        .expect(Locator.attr("id", "nav-panel-products")).toHaveAttribute("popover", "manual")
        .expect(Locator.attr("id", "nav-panel-products")).toHaveText(/Analytics.*Traffic and funnels.*Reports.*Dashboards/)
    }).pipe(Effect.scoped, Effect.runSync))

  it("a click on a trigger opens its panel and another click closes it", () =>
    Effect.gen(function*() {
      const s = yield* HtmlScene.make(NavigationMenu, props)
      s.click(products).expect(products).toHaveAttribute("aria-expanded", "true")
        .expect(resources).toHaveAttribute("aria-expanded", "false")
        .click(resources).expect(resources).toHaveAttribute("aria-expanded", "true")
        .expect(products).toHaveAttribute("aria-expanded", "false")
        .click(resources).expect(resources).toHaveAttribute("aria-expanded", "false")
    }).pipe(Effect.scoped, Effect.runSync))

  it("Escape closes the panel and returns focus to its trigger", () =>
    Effect.gen(function*() {
      const s = yield* HtmlScene.make(NavigationMenu, props)
      s.click(products).expect(products).toHaveAttribute("aria-expanded", "true")
        .keydown(products, "Escape")
        .expect(products).toHaveAttribute("aria-expanded", "false")
        .check((c) => assert.deepStrictEqual(focusedKeys(c), [NavigationMenuTriggerRef.at("products").key]))
        .resolve(Cmd.Focus, { found: true })
    }).pipe(Effect.scoped, Effect.runSync))

  it("ArrowDown opens a panel on its first link, and the arrows and Home/End move between links", () =>
    Effect.gen(function*() {
      const s = yield* HtmlScene.make(NavigationMenu, props)
      s.keydown(products, "ArrowDown")
        .expect(products).toHaveAttribute("aria-expanded", "true")
        .check((c) => assert.deepStrictEqual(focusedKeys(c), [NavigationMenuLinkRef.at("products/0").key]))
        .resolve(Cmd.Focus, { found: true })
        .keydown(analytics, "ArrowDown")
        .check((c) => assert.deepStrictEqual(focusedKeys(c), [NavigationMenuLinkRef.at("products/1").key]))
        .resolve(Cmd.Focus, { found: true })
        .keydown(reports, "ArrowDown")
        .check((c) => assert.deepStrictEqual(focusedKeys(c), [NavigationMenuLinkRef.at("products/2").key]))
        .resolve(Cmd.Focus, { found: true })
        .keydown(dashboards, "ArrowDown").expectNone()
        .keydown(reports, "End")
        .check((c) => assert.deepStrictEqual(focusedKeys(c), [NavigationMenuLinkRef.at("products/2").key]))
        .resolve(Cmd.Focus, { found: true })
        .keydown(analytics, "Home").expectNone()
    }).pipe(Effect.scoped, Effect.runSync))

  it("Escape inside a panel closes it and focuses the trigger", () =>
    Effect.gen(function*() {
      const s = yield* HtmlScene.make(NavigationMenu, props)
      s.keydown(products, "ArrowDown").resolve(Cmd.Focus, { found: true })
        .keydown(analytics, "Escape")
        .expect(products).toHaveAttribute("aria-expanded", "false")
        .check((c) => assert.deepStrictEqual(focusedKeys(c), [NavigationMenuTriggerRef.at("products").key]))
        .resolve(Cmd.Focus, { found: true })
    }).pipe(Effect.scoped, Effect.runSync))

  it("the pointer opens a panel, a click keeps it open, and leaving closes it", () =>
    Effect.gen(function*() {
      const s = yield* HtmlScene.make(NavigationMenu, props)
      s.fire(products, "pointerenter", hover("mouse"))
        .expect(products).toHaveAttribute("aria-expanded", "true")
        .fire(products, "pointerenter", hover("mouse")).expectNone()
        .click(products)
        .expect(products).toHaveAttribute("aria-expanded", "true")
        .click(products)
        .expect(products).toHaveAttribute("aria-expanded", "false")
        .fire(products, "pointerenter", hover("mouse"))
        .expect(products).toHaveAttribute("aria-expanded", "true")
        .fire(products, "pointerleave", hover("mouse"))
        .expect(products).toHaveAttribute("aria-expanded", "false")
    }).pipe(Effect.scoped, Effect.runSync))

  it("a touch doesn't open on enter, so its tap still opens and closes", () =>
    Effect.gen(function*() {
      const s = yield* HtmlScene.make(NavigationMenu, props)
      s.fire(products, "pointerenter", hover("touch")).expectIgnored()
        .click(products).expect(products).toHaveAttribute("aria-expanded", "true")
        .fire(products, "pointerleave", hover("touch")).expectIgnored()
        .click(products).expect(products).toHaveAttribute("aria-expanded", "false")
    }).pipe(Effect.scoped, Effect.runSync))

  it("focus moving inside the item keeps it open, and leaving closes it", () =>
    Effect.gen(function*() {
      const s = yield* HtmlScene.make(NavigationMenu, props)
      s.click(products)
        .fire(products, "focusout", { within: true, disabled: false }).expectIgnored()
        .expect(products).toHaveAttribute("aria-expanded", "true")
        .fire(products, "focusout", { within: false, disabled: false })
        .expect(products).toHaveAttribute("aria-expanded", "false")
        .fire(products, "focusout", { within: false, disabled: false }).expectNone()
    }).pipe(Effect.scoped, Effect.runSync))

  it("ArrowLeft and ArrowRight move between the top-level items and stop at the ends", () =>
    Effect.gen(function*() {
      const s = yield* HtmlScene.make(NavigationMenu, props)
      s.keydown(home, "ArrowRight")
        .check((c) => assert.deepStrictEqual(focusedKeys(c), [NavigationMenuTriggerRef.at("products").key]))
        .resolve(Cmd.Focus, { found: true })
        .keydown(products, "ArrowRight")
        .check((c) => assert.deepStrictEqual(focusedKeys(c), [NavigationMenuTriggerRef.at("resources").key]))
        .resolve(Cmd.Focus, { found: true })
        .keydown(resources, "End")
        .check((c) => assert.deepStrictEqual(focusedKeys(c), [NavigationMenuTopLinkRef.at("pricing").key]))
        .resolve(Cmd.Focus, { found: true })
        .keydown(pricing, "ArrowRight").expectNone()
        .keydown(home, "ArrowLeft").expectNone()
    }).pipe(Effect.scoped, Effect.runSync))
})
