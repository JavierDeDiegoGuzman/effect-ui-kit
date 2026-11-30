import { UiSchema } from "@effect/ui"
import { Html } from "@effect/ui/html"
import { Schema } from "effect"
import { ChoiceList } from "./ChoiceList.ts"

const Message = UiSchema.TaggedEnum({
  PickedPlan: { value: Schema.String },
  ToggledTopic: { value: Schema.String, checked: Schema.Boolean }
})

export const title = "Choice list"

export const Demo = Html.component({
  name: "ChoiceListDemo",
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
    h.div.style({ display: "grid", gap: "24px", maxWidth: "420px" }).children(
      ChoiceList(h, {
        name: "demo-plan",
        legend: "Choose a plan",
        value: [model.plan],
        onChange: (value) => Message.PickedPlan({ value }),
        options: [
          { value: "monthly", label: "Monthly", description: "9,99 € billed every month." },
          { value: "yearly", label: "Yearly", description: "Two months free." },
          { value: "lifetime", label: "Lifetime", description: "Not available yet.", disabled: true }
        ]
      }),
      ChoiceList(h, {
        name: "demo-topics",
        legend: "What should we email you about?",
        multiple: true,
        value: model.topics,
        onChange: (value, checked) => Message.ToggledTopic({ value, checked }),
        options: [
          { value: "news", label: "Product news" },
          { value: "tips", label: "Study tips" },
          { value: "offers", label: "Offers" }
        ]
      }),
      ChoiceList(h, {
        name: "demo-disabled",
        legend: "Disabled group",
        value: ["a"],
        disabled: true,
        onChange: (value) => Message.PickedPlan({ value }),
        options: [{ value: "a", label: "Option A" }, { value: "b", label: "Option B" }]
      })
    )
})
