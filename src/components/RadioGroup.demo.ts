import { UiSchema } from "@effect/ui"
import { Html } from "@effect/ui/html"
import { Schema } from "effect"
import { RadioGroup } from "./RadioGroup.ts"

const Message = UiSchema.TaggedEnum({
  PickedShipping: { value: Schema.String },
  PickedDensity: { value: Schema.String },
  PickedChannel: { value: Schema.String },
  PickedPayment: { value: Schema.String },
  PickedWindow: { value: Schema.String },
  PickedRegion: { value: Schema.String }
})

export const title = "Radio group"

export const Demo = Html.component({
  name: "RadioGroupDemo",
  model: Schema.Struct({
    shipping: Schema.NullOr(Schema.String),
    density: Schema.String,
    channel: Schema.NullOr(Schema.String),
    payment: Schema.String,
    window: Schema.NullOr(Schema.String),
    region: Schema.String
  }),
  message: Message
}).make({
  init: () => ({
    shipping: "standard",
    density: "comfortable",
    channel: null,
    payment: "card",
    window: null,
    region: "europe"
  }),
  update: ($, message) =>
    Message.match(message, {
      PickedShipping: ({ value }) => $.evolve({ shipping: value }),
      PickedDensity: ({ value }) => $.evolve({ density: value }),
      PickedChannel: ({ value }) => $.evolve({ channel: value }),
      PickedPayment: ({ value }) => $.evolve({ payment: value }),
      PickedWindow: ({ value }) => $.evolve({ window: value }),
      PickedRegion: ({ value }) => $.evolve({ region: value })
    }),
  view: (h, model) =>
    h.div.style({ display: "grid", gap: "24px", maxWidth: "420px" }).children(
      RadioGroup(h, {
        name: "demo-shipping",
        legend: "Shipping speed",
        value: model.shipping,
        onChange: (value) => Message.PickedShipping({ value }),
        options: [
          { value: "standard", label: "Standard", description: "Free, 5 to 7 days." },
          { value: "express", label: "Express", description: "9 €, 2 days." },
          { value: "overnight", label: "Overnight", description: "24 €, next day." }
        ]
      }),
      RadioGroup(h, {
        name: "demo-density",
        legend: "Density",
        orientation: "horizontal",
        value: model.density,
        onChange: (value) => Message.PickedDensity({ value }),
        options: [
          { value: "compact", label: "Compact" },
          { value: "comfortable", label: "Comfortable" },
          { value: "spacious", label: "Spacious" }
        ]
      }),
      RadioGroup(h, {
        name: "demo-channel",
        legend: "Notification channel",
        value: model.channel,
        onChange: (value) => Message.PickedChannel({ value }),
        options: [
          { value: "email", label: "Email" },
          { value: "sms", label: "SMS" },
          { value: "both", label: "Both" }
        ]
      }),
      RadioGroup(h, {
        name: "demo-payment",
        legend: "Payment method",
        value: model.payment,
        onChange: (value) => Message.PickedPayment({ value }),
        options: [
          { value: "card", label: "Card" },
          { value: "transfer", label: "Bank transfer", description: "Takes 2 days.", disabled: true },
          { value: "cash", label: "Cash" }
        ]
      }),
      RadioGroup(h, {
        name: "demo-window",
        legend: "Delivery window",
        value: model.window,
        required: true,
        error: model.window === null ? "Choose a delivery window." : undefined,
        onChange: (value) => Message.PickedWindow({ value }),
        options: [
          { value: "morning", label: "Morning" },
          { value: "afternoon", label: "Afternoon" },
          { value: "evening", label: "Evening" }
        ]
      }),
      RadioGroup(h, {
        name: "demo-region",
        legend: "Region",
        value: model.region,
        disabled: true,
        onChange: (value) => Message.PickedRegion({ value }),
        options: [
          { value: "europe", label: "Europe" },
          { value: "americas", label: "Americas" }
        ]
      })
    )
})
