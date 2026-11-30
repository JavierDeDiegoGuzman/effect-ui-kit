import { UiSchema } from "@effect/ui"
import { Html } from "@effect/ui/html"
import { HtmlLocator, HtmlScene } from "@effect/ui/html/testing"
import { Effect, Schema } from "effect"
import { describe, it } from "vitest"
import { Switch } from "./Switch.ts"

const Message = UiSchema.TaggedEnum({ Toggled: { on: Schema.Boolean } })

const Harness = Html.component({
  name: "SwitchHarness",
  model: Schema.Struct({ on: Schema.Boolean, disabled: Schema.Boolean }),
  message: Message
}).make({
  init: () => ({ on: false, disabled: false }),
  update: ($, message) => $.evolve({ on: message.on }),
  view: (h, model) =>
    h.div(
      Switch(h, { label: "Debug", checked: model.on, disabled: model.disabled, onChange: (on) => Message.Toggled({ on }) }),
      h.p.attr("role", "status").children(model.on ? "on" : "off")
    )
})

describe("Switch", () => {
  it("is a switch named by its label, and clicking toggles it", () =>
    Effect.gen(function*() {
      const s = yield* HtmlScene.make(Harness, {})
      s.expect(HtmlLocator.role("status")).toHaveText("off")
        .click(HtmlLocator.role("switch", { name: "Debug" }))
        .expect(HtmlLocator.role("status")).toHaveText("on")
        .click(HtmlLocator.role("switch", { name: "Debug" }))
        .expect(HtmlLocator.role("status")).toHaveText("off")
    }).pipe(Effect.scoped, Effect.runSync))
})
