import { UiSchema } from "@effect/ui"
import { Html } from "@effect/ui/html"
import { HtmlLocator, HtmlScene } from "@effect/ui/html/testing"
import { Locator } from "@effect/ui/testing"
import { Effect, Schema } from "effect"
import { describe, it } from "vitest"
import { Checkbox } from "./Checkbox.ts"

const Message = UiSchema.TaggedEnum({
  ToggledTerms: { on: Schema.Boolean },
  ToggledNews: { on: Schema.Boolean }
})

const Harness = Html.component({
  name: "CheckboxHarness",
  model: Schema.Struct({ terms: Schema.Boolean, news: Schema.Boolean }),
  message: Message
}).make({
  init: () => ({ terms: false, news: true }),
  update: ($, message) =>
    Message.match(message, {
      ToggledTerms: ({ on }) => $.evolve({ terms: on }),
      ToggledNews: ({ on }) => $.evolve({ news: on })
    }),
  view: (h, model) =>
    h.div(
      Checkbox(h, {
        id: "terms",
        label: "Accept terms",
        checked: model.terms,
        description: "You agree to the terms and the privacy policy.",
        error: model.terms ? undefined : "You must accept the terms.",
        onChange: (on) => Message.ToggledTerms({ on })
      }),
      Checkbox(h, {
        id: "news",
        label: "Product news",
        checked: model.news,
        name: "newsletter",
        value: "weekly",
        required: true,
        onChange: (on) => Message.ToggledNews({ on })
      }),
      h.p.attr("role", "status").children(`${model.terms}|${model.news}`)
    )
})

describe("Checkbox", () => {
  it("is a checkbox named by its label; clicking it sends the new state", () =>
    Effect.gen(function*() {
      const s = yield* HtmlScene.make(Harness, {})
      s.expect(HtmlLocator.role("checkbox", { name: "Accept terms" })).toBeChecked(false)
        .click(HtmlLocator.role("checkbox", { name: "Accept terms" }))
        .expect(HtmlLocator.role("status")).toHaveText("true|true")
        .expect(HtmlLocator.role("checkbox", { name: "Accept terms" })).toBeChecked()
        .click(HtmlLocator.role("checkbox", { name: "Accept terms" }))
        .expect(HtmlLocator.role("status")).toHaveText("false|true")
        .expect(HtmlLocator.role("checkbox", { name: "Accept terms" })).toBeChecked(false)
    }).pipe(Effect.scoped, Effect.runSync))

  it("an error is read with the description and marks the checkbox invalid", () =>
    Effect.gen(function*() {
      const s = yield* HtmlScene.make(Harness, {})
      s.expect(HtmlLocator.role("checkbox", { name: "Accept terms" })).toHaveAttribute("aria-invalid", "true")
        .expect(HtmlLocator.role("checkbox", { name: "Accept terms" }))
        .toHaveAttribute("aria-describedby", "terms-description terms-error")
        .expect(Locator.attr("id", "terms-description")).toHaveText("You agree to the terms and the privacy policy.")
        .expect(Locator.attr("id", "terms-error")).toHaveText("You must accept the terms.")
        .click(HtmlLocator.role("checkbox", { name: "Accept terms" }))
        .expect(HtmlLocator.role("checkbox", { name: "Accept terms" })).toHaveAttribute("aria-describedby", "terms-description")
    }).pipe(Effect.scoped, Effect.runSync))

  it("is a native checkbox with a name, a value and the required attribute", () =>
    Effect.gen(function*() {
      const s = yield* HtmlScene.make(Harness, {})
      s.expect(HtmlLocator.role("checkbox", { name: "Product news" }))
        .toHaveAttribute("name", "newsletter")
        .expect(HtmlLocator.role("checkbox", { name: "Product news" })).toHaveAttribute("value", "weekly")
        .expect(HtmlLocator.role("checkbox", { name: "Product news" })).toHaveAttribute("required", "")
        .click(HtmlLocator.role("checkbox", { name: "Product news" }))
        .expect(HtmlLocator.role("status")).toHaveText("false|false")
        .expect(HtmlLocator.role("checkbox", { name: "Product news" })).toBeChecked(false)
    }).pipe(Effect.scoped, Effect.runSync))
})
