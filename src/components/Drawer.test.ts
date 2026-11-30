import { UiSchema } from "@effect/ui"
import { Html } from "@effect/ui/html"
import { HtmlLocator, HtmlScene } from "@effect/ui/html/testing"
import { Locator } from "@effect/ui/testing"
import { Effect, Schema } from "effect"
import { assert, describe, it } from "vitest"
import { Drawer } from "./Drawer.ts"

const Message = UiSchema.TaggedEnum({
  ClickedOpen: {},
  ClickedOpenSheet: {},
  RequestedCloseFilters: {},
  RequestedCloseSheet: {},
  ClickedApply: {},
  ClickedKeep: {}
})

const Harness = Html.component({
  name: "DrawerHarness",
  model: Schema.Struct({ filters: Schema.Boolean, sheet: Schema.Boolean, log: Schema.String }),
  message: Message
}).make({
  init: () => ({ filters: false, sheet: false, log: "" }),
  update: ($, message) =>
    Message.match(message, {
      ClickedOpen: () => $.evolve({ filters: true }),
      ClickedOpenSheet: () => $.evolve({ sheet: true }),
      RequestedCloseFilters: () => $.evolve({ filters: false, log: "closed" }),
      RequestedCloseSheet: () => $.evolve({ sheet: false, log: "closed sheet" }),
      ClickedApply: () => $.evolve({ filters: false, log: "applied" }),
      ClickedKeep: () => $.evolve({ log: "kept" })
    }),
  view: (h, model) =>
    h.div(
      h.button.on("click", Message.ClickedOpen()).children("Open"),
      h.button.on("click", Message.ClickedOpenSheet()).children("Open sheet"),
      h.p.attr("role", "status").children(model.log),
      Drawer(h, {
        id: "d",
        open: model.filters,
        side: "right",
        size: "lg",
        title: "Filters",
        description: "Narrow down the results.",
        onClose: Message.RequestedCloseFilters(),
        children: [h.p.children("Body")],
        footer: [
          h.button.on("click", Message.ClickedKeep()).children("Keep"),
          h.button.on("click", Message.ClickedApply()).children("Apply")
        ]
      }),
      Drawer(h, {
        id: "s",
        open: model.sheet,
        side: "bottom",
        title: "Release notes",
        onClose: Message.RequestedCloseSheet(),
        children: [h.p.children("Text")]
      })
    )
})

const filters = HtmlLocator.role("dialog", { name: "Filters" })
const sheet = HtmlLocator.role("dialog", { name: "Release notes" })
const rightDialog = Locator.className("ui-drawer-right")
const bottomDialog = Locator.className("ui-drawer-bottom")
const state = (s: { get: (l: Locator.Locator) => unknown }, dialog: Locator.Locator) =>
  HtmlLocator.dialogState(s.get(dialog))

describe("Drawer", () => {
  it("opens as a modal named by its title, described by its description, at the side and size asked for", () =>
    Effect.gen(function*() {
      const s = yield* HtmlScene.make(Harness, {})
      assert.strictEqual(state(s, rightDialog), "closed")
      s.click(HtmlLocator.role("button", { name: "Open" }))
      assert.strictEqual(state(s, rightDialog), "modal")
      s.expect(filters).toHaveAttribute("aria-describedby", "d-description")
        .expect(filters).toHaveAttribute("class", "ui-drawer ui-drawer-right ui-drawer-size-lg")
        .expect(Locator.attr("id", "d-description")).toHaveText("Narrow down the results.")
    }).pipe(Effect.scoped, Effect.runSync))

  it("a bottom sheet is full width with a decorative grab bar and the default md size", () =>
    Effect.gen(function*() {
      const s = yield* HtmlScene.make(Harness, {})
      s.click(HtmlLocator.role("button", { name: "Open sheet" }))
      assert.strictEqual(state(s, bottomDialog), "modal")
      s.expect(sheet).toHaveAttribute("class", "ui-drawer ui-drawer-bottom ui-drawer-size-md")
        .expect(Locator.className("ui-drawer-grab")).toHaveAttribute("aria-hidden", "true")
      // Only the bottom sheet has one, and it is decoration.
      assert.strictEqual(s.all(Locator.className("ui-drawer-grab")).length, 1)
      assert.strictEqual(s.all(Locator.inside(filters, Locator.className("ui-drawer-grab"))).length, 0)
    }).pipe(Effect.scoped, Effect.runSync))

  it("Escape (cancel) and the close button ask to close", () =>
    Effect.gen(function*() {
      const s = yield* HtmlScene.make(Harness, {})
      s.click(HtmlLocator.role("button", { name: "Open" }))
        .fire(rightDialog, "cancel", { cancelable: true })
        .expect(HtmlLocator.role("status")).toHaveText("closed")
      assert.strictEqual(state(s, rightDialog), "closed")
      s.click(HtmlLocator.role("button", { name: "Open" }))
        .click(HtmlLocator.role("button", { name: "Close" }))
        .expect(HtmlLocator.role("status")).toHaveText("closed")
    }).pipe(Effect.scoped, Effect.runSync))

  it("a close after the app closed it sends nothing; a close the browser forces sends onClose", () =>
    Effect.gen(function*() {
      const s = yield* HtmlScene.make(Harness, {})
      s.click(HtmlLocator.role("button", { name: "Open" }))
        .click(HtmlLocator.role("button", { name: "Apply" }))
        .expect(HtmlLocator.role("status")).toHaveText("applied")
        .fire(rightDialog, "close", { returnValue: "" }).expectIgnored()
        .click(HtmlLocator.role("button", { name: "Open" }))
        .fire(rightDialog, "close", { returnValue: "" })
        .expect(HtmlLocator.role("status")).toHaveText("closed")
    }).pipe(Effect.scoped, Effect.runSync))

  it("a button in the body sends its message and leaves the drawer open", () =>
    Effect.gen(function*() {
      const s = yield* HtmlScene.make(Harness, {})
      s.click(HtmlLocator.role("button", { name: "Open" }))
        .click(HtmlLocator.role("button", { name: "Keep" }))
      // The page behind is inert while it is open, so read the status through a text locator.
      assert.strictEqual(s.all(Locator.text("kept")).length, 1)
      assert.strictEqual(state(s, rightDialog), "modal")
    }).pipe(Effect.scoped, Effect.runSync))
})
