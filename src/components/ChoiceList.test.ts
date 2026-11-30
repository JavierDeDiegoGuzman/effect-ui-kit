import { UiSchema } from "@effect/ui"
import { Html } from "@effect/ui/html"
import { HtmlLocator, HtmlScene } from "@effect/ui/html/testing"
import { Effect, Schema } from "effect"
import { describe, it } from "vitest"
import { ChoiceList } from "./ChoiceList.ts"

const Message = UiSchema.TaggedEnum({
  PickedPlan: { value: Schema.String },
  ToggledTopic: { value: Schema.String, checked: Schema.Boolean }
})

const Harness = Html.component({
  name: "ChoiceListHarness",
  model: Schema.Struct({ plan: Schema.String, topics: Schema.Array(Schema.String) }),
  message: Message
}).make({
  init: () => ({ plan: "monthly", topics: ["news"] }),
  update: ($, message) =>
    Message.match(message, {
      PickedPlan: ({ value }) => $.evolve({ plan: value }),
      ToggledTopic: ({ value, checked }) =>
        $.evolve({ topics: (ts) => checked ? [...ts, value] : ts.filter((t) => t !== value) })
    }),
  view: (h, model) =>
    h.div(
      ChoiceList(h, {
        name: "plan",
        legend: "Plan",
        required: true,
        value: [model.plan],
        onChange: (value) => Message.PickedPlan({ value }),
        options: [
          { value: "monthly", label: "Monthly", description: "Billed every month" },
          { value: "yearly", label: "Yearly" },
          { value: "lifetime", label: "Lifetime", disabled: true }
        ]
      }),
      ChoiceList(h, {
        name: "topics",
        legend: "Topics",
        multiple: true,
        required: true,
        value: model.topics,
        onChange: (value, checked) => Message.ToggledTopic({ value, checked }),
        options: [{ value: "news", label: "News" }, { value: "tips", label: "Tips" }]
      }),
      h.p.attr("role", "status").children(`${model.plan} | ${model.topics.join(",")}`)
    )
})

describe("ChoiceList", () => {
  it("single choice is a named group of radios; clicking one picks it", () =>
    Effect.gen(function*() {
      const s = yield* HtmlScene.make(Harness, {})
      s.expect(HtmlLocator.role("group", { name: "Plan" })).toHaveCount(1)
        .expect(HtmlLocator.role("radio", { name: "Monthly" })).toBeChecked()
        .click(HtmlLocator.role("radio", { name: "Yearly" }))
        .expect(HtmlLocator.role("status")).toHaveText("yearly | news")
        .expect(HtmlLocator.role("radio", { name: "Yearly" })).toBeChecked()
        .expect(HtmlLocator.role("radio", { name: "Monthly" })).toBeChecked(false)
    }).pipe(Effect.scoped, Effect.runSync))

  it("a disabled option is disabled", () =>
    Effect.gen(function*() {
      const s = yield* HtmlScene.make(Harness, {})
      s.expect(HtmlLocator.role("radio", { name: "Lifetime" })).toBeDisabled()
    }).pipe(Effect.scoped, Effect.runSync))

  it("multiple is a group of checkboxes that toggle on and off", () =>
    Effect.gen(function*() {
      const s = yield* HtmlScene.make(Harness, {})
      s.click(HtmlLocator.role("checkbox", { name: "Tips" }))
        .expect(HtmlLocator.role("status")).toHaveText("monthly | news,tips")
        .click(HtmlLocator.role("checkbox", { name: "News" }))
        .expect(HtmlLocator.role("status")).toHaveText("monthly | tips")
    }).pipe(Effect.scoped, Effect.runSync))

  it("required applies to radios only: checkboxes would each become required", () =>
    Effect.gen(function*() {
      const s = yield* HtmlScene.make(Harness, {})
      s.expect(HtmlLocator.role("radio", { name: "Yearly" })).toHaveAttribute("required", "")
        .expect(HtmlLocator.role("checkbox", { name: "Tips" })).toHaveAttribute("required", false)
    }).pipe(Effect.scoped, Effect.runSync))
})
