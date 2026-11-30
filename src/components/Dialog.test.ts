import { UiSchema } from "@effect/ui"
import { Html } from "@effect/ui/html"
import { HtmlLocator, HtmlScene } from "@effect/ui/html/testing"
import { Locator } from "@effect/ui/testing"
import { Effect, Schema } from "effect"
import { assert, describe, it } from "vitest"
import { Dialog } from "./Dialog.ts"

const Message = UiSchema.TaggedEnum({ ClickedOpen: {}, RequestedClose: {}, ClickedSave: {} })

const Harness = Html.component({
  name: "DialogHarness",
  model: Schema.Struct({ open: Schema.Boolean, log: Schema.String, alert: Schema.Boolean }),
  message: Message
}).make({
  init: () => ({ open: false, log: "", alert: false }),
  update: ($, message) =>
    Message.match(message, {
      ClickedOpen: () => $.evolve({ open: true }),
      RequestedClose: () => $.evolve({ open: false, log: "closed" }),
      ClickedSave: () => $.evolve({ open: false, log: "saved" })
    }),
  view: (h, model) =>
    h.div(
      h.button.on("click", Message.ClickedOpen()).children("Open"),
      h.p.attr("role", "status").children(model.log),
      Dialog(h, {
        id: "d",
        open: model.open,
        title: "Rename file",
        description: "Pick a new name.",
        onClose: Message.RequestedClose(),
        children: [h.p.children("Body")],
        footer: [h.button.on("click", Message.ClickedSave()).children("Save")]
      })
    )
})

const dialog = HtmlLocator.role("dialog", { name: "Rename file" })
const state = (s: { get: (l: Locator.Locator) => unknown }) => HtmlLocator.dialogState(s.get(Locator.tag("dialog")))

describe("Dialog", () => {
  it("opens as a modal named by its title and described by its description", () =>
    Effect.gen(function*() {
      const s = yield* HtmlScene.make(Harness, {})
      assert.strictEqual(state(s), "closed")
      s.click(HtmlLocator.role("button", { name: "Open" }))
      assert.strictEqual(state(s), "modal")
      s.expect(dialog).toHaveAttribute("aria-describedby", "d-description")
        .expect(Locator.attr("id", "d-description")).toHaveText("Pick a new name.")
    }).pipe(Effect.scoped, Effect.runSync))

  it("Escape (cancel) and the close button ask to close", () =>
    Effect.gen(function*() {
      const s = yield* HtmlScene.make(Harness, {})
      s.click(HtmlLocator.role("button", { name: "Open" }))
        .fire(Locator.tag("dialog"), "cancel", { cancelable: true })
        .expect(HtmlLocator.role("status")).toHaveText("closed")
      assert.strictEqual(state(s), "closed")
      s.click(HtmlLocator.role("button", { name: "Open" }))
        .click(HtmlLocator.role("button", { name: "Close" }))
        .expect(HtmlLocator.role("status")).toHaveText("closed")
    }).pipe(Effect.scoped, Effect.runSync))

  it("a close after the app closed it sends nothing; a close the browser forces sends onClose", () =>
    Effect.gen(function*() {
      const s = yield* HtmlScene.make(Harness, {})
      s.click(HtmlLocator.role("button", { name: "Open" }))
        .click(HtmlLocator.role("button", { name: "Save" }))
        .expect(HtmlLocator.role("status")).toHaveText("saved")
        .fire(Locator.tag("dialog"), "close", { returnValue: "" }).expectIgnored()
        .click(HtmlLocator.role("button", { name: "Open" }))
        .fire(Locator.tag("dialog"), "close", { returnValue: "" })
        .expect(HtmlLocator.role("status")).toHaveText("closed")
    }).pipe(Effect.scoped, Effect.runSync))
})
