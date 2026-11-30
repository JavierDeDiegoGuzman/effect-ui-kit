import { UiSchema } from "@effect/ui"
import { Html } from "@effect/ui/html"
import { HtmlLocator, HtmlScene } from "@effect/ui/html/testing"
import { Locator } from "@effect/ui/testing"
import { Effect, Schema } from "effect"
import { assert, describe, it } from "vitest"
import { Collapsible } from "./Collapsible.ts"

const Message = UiSchema.TaggedEnum({ ToggledAdvanced: { open: Schema.Boolean } })

const Harness = Html.component({
  name: "CollapsibleHarness",
  model: Schema.Struct({ open: Schema.Boolean }),
  message: Message
}).make({
  init: () => ({ open: false }),
  update: ($, message) => Message.match(message, { ToggledAdvanced: ({ open }) => $.evolve({ open }) }),
  view: (h, model) =>
    h.div(
      Collapsible(h, {
        summary: "Advanced settings",
        open: model.open,
        onOpenChange: (open) => Message.ToggledAdvanced({ open }),
        children: [h.p.children("Only change these when support asks you to.")]
      }),
      Collapsible(h, {
        summary: "Gift options",
        open: false,
        disabled: true,
        onOpenChange: (open) => Message.ToggledAdvanced({ open }),
        children: [h.p.children("Add a gift message and wrapping.")]
      }),
      h.p.attr("role", "status").children(model.open ? "open" : "closed")
    )
})

describe("Collapsible", () => {
  it("is a details with a summary, and a toggle sends the new state only when it differs", () =>
    Effect.gen(function*() {
      const s = yield* HtmlScene.make(Harness, {})
      s.expect(HtmlLocator.role("status")).toHaveText("closed")
        .fire(Locator.text("Advanced settings"), "toggle", { open: true })
        .expect(HtmlLocator.role("status")).toHaveText("open")
        .fire(Locator.text("Advanced settings"), "toggle", { open: false })
        .expect(HtmlLocator.role("status")).toHaveText("closed")
        .fire(Locator.text("Advanced settings"), "toggle", { open: false })
        .expectIgnored()
      assert.strictEqual(s.all(Locator.className("ui-collapsible"))[0]!.props?.open, false)
      assert.strictEqual(s.all(Locator.className("ui-collapsible"))[1]!.props?.open, false)
    }).pipe(Effect.scoped, Effect.runSync))

  it("a disabled summary says it is disabled, stays in the tab order and sends nothing", () =>
    Effect.gen(function*() {
      const s = yield* HtmlScene.make(Harness, {})
      s.expect(Locator.attr("aria-disabled", "true")).toHaveCount(1)
        .expect(Locator.attr("tabindex", "-1")).toHaveCount(0)
        .fire(Locator.text("Gift options"), "toggle", { open: true })
        .expectIgnored()
        .expect(HtmlLocator.role("status")).toHaveText("closed")
    }).pipe(Effect.scoped, Effect.runSync))
})
