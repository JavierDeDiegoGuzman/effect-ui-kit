import { UiSchema } from "@effect/ui"
import { Html } from "@effect/ui/html"
import { HtmlLocator, HtmlScene } from "@effect/ui/html/testing"
import { Locator } from "@effect/ui/testing"
import { Effect, Schema } from "effect"
import { describe, it } from "vitest"
import { Popover } from "./Popover.ts"

const Message = UiSchema.TaggedEnum({ ToggledPanel: { open: Schema.Boolean } })

const Harness = Html.component({
  name: "PopoverHarness",
  model: Schema.Struct({ open: Schema.Boolean }),
  message: Message
}).make({
  init: () => ({ open: false }),
  update: ($, message) => $.evolve({ open: message.open }),
  view: (h, model) =>
    h.div(
      Popover(h, { id: "p", open: model.open, onOpenChange: (open) => Message.ToggledPanel({ open }), trigger: "Filters", title: "Filter notes", children: [h.p.children("Body")] }),
      h.p.attr("role", "status").children(model.open ? "open" : "closed")
    )
})

const panel = Locator.attr("id", "p")

describe("Popover", () => {
  it("the trigger targets the panel, which is a dialog named by its title", () =>
    Effect.gen(function*() {
      const s = yield* HtmlScene.make(Harness, {})
      s.expect(HtmlLocator.role("button", { name: "Filters" })).toHaveAttribute("popovertarget", "p")
        .expect(panel).toHaveAttribute("role", "dialog")
        .expect(panel).toHaveAttribute("aria-labelledby", "p-title")
    }).pipe(Effect.scoped, Effect.runSync))

  it("follows the browser: a toggle sends the new state, a repeat of the current one is ignored", () =>
    Effect.gen(function*() {
      const s = yield* HtmlScene.make(Harness, {})
      s.fire(panel, "toggle", { open: true, newState: "open", oldState: "closed" })
        .expect(HtmlLocator.role("status")).toHaveText("open")
        .fire(panel, "toggle", { open: true, newState: "open", oldState: "open" }).expectIgnored()
        .fire(panel, "toggle", { open: false, newState: "closed", oldState: "open" })
        .expect(HtmlLocator.role("status")).toHaveText("closed")
    }).pipe(Effect.scoped, Effect.runSync))
})
